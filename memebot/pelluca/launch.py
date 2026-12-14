"""Pelluca Launch: create a pump.fun token from pelluca.com/launch, signed by the user's own wallet.

Non-custodial by construction. This module never sees a private key or a seed phrase and never signs anything:
  1. The browser (web/launch.js) makes a fresh mint keypair locally and keeps its secret key in memory only.
  2. POST /api/launch/meta: name, ticker, description, links and image. We screen them (no real people, brands,
     existing coins, Pelluca) and publish the token metadata JSON + image (Pinata IPFS when PINATA_JWT is set,
     otherwise https://pelluca.com/m/<mint>.json served from LAUNCH_DIR).
  3. POST /api/launch/tx: wallet address, mint address, metadata URI, dev buy in SOL. We ask PumpPortal's Local
     Transaction API (https://pumpportal.fun, no key, 0.5% fee on the dev buy only) for the unsigned create
     transaction and hand the bytes back.
  4. The browser signs with the mint keypair, then the user's wallet (Phantom) shows, signs and sends it.
  5. POST /api/launch/done: mint + signature, appended to LAUNCH_LOG so the site can list recent launches.

Standard library only. The token lives on pump.fun's bonding curve; Pelluca does not run any on-chain program.
"""
import json
import os
import re
import threading
import time
import urllib.request
import uuid
from email.parser import BytesParser
from email.policy import default as email_policy

from . import chain, studio

PUMPPORTAL = "https://pumpportal.fun/api/trade-local"
PINATA = "https://uploads.pinata.cloud/v3/files"
LAUNCH_DIR = os.environ.get("PELLUCA_LAUNCH_DIR", "pelluca_launch")
LAUNCH_LOG = "pelluca_launches.jsonl"
SITE = os.environ.get("PELLUCA_SITE", "https://pelluca.com")
MAX_IMAGE = 1_000_000
MAX_BODY = 1_500_000
MAX_DEV_BUY = 10.0
PRIORITY_FEE = 0.0005
SLIPPAGE = 10
IMAGE_TYPES = {b"\x89PNG\r\n\x1a\n": "png", b"\xff\xd8\xff": "jpg", b"GIF87a": "gif", b"GIF89a": "gif"}
UA = "pelluca-launch/1.0"
_lock = threading.Lock()


class LaunchError(Exception):
    """A message safe to show the user."""


def image_ext(data):
    """Pure: file extension from the image's magic bytes, or None."""
    for magic, ext in IMAGE_TYPES.items():
        if data.startswith(magic):
            return ext
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def _screen_text(text):
    t = studio._norm(text)
    for term in sorted(studio.PEOPLE | studio.BRANDS, key=len, reverse=True):
        if studio._has(t, term):
            return term
    return None


def _url(v, hosts=None):
    v = (v or "").strip()
    if not v:
        return ""
    if not re.fullmatch(r"https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(/[^\s\"'<>]*)?", v) or len(v) > 200:
        raise LaunchError("Links must be full https:// addresses.")
    host = v.split("/")[2].lower()
    if hosts and not any(host == h or host.endswith("." + h) for h in hosts):
        raise LaunchError(f"That link should point to {' or '.join(hosts)}.")
    return v


def clean_meta(fields):
    """Pure (unit-tested): validated token metadata from form fields, or LaunchError."""
    name = re.sub(r"\s+", " ", (fields.get("name") or "").strip())
    symbol = (fields.get("symbol") or "").strip().lstrip("$").upper()
    desc = re.sub(r"[ \t]+", " ", (fields.get("description") or "").strip())
    if not 1 <= len(name) <= 32:
        raise LaunchError("Name must be 1 to 32 characters.")
    if not re.fullmatch(r"[A-Z0-9]{2,10}", symbol):
        raise LaunchError("Ticker must be 2 to 10 letters or digits.")
    if len(desc) > 500:
        raise LaunchError("Keep the description under 500 characters.")
    hit = _screen_text(f"{name} {symbol} {desc}")
    if hit:
        raise LaunchError("Names of real people, brands, other projects and Pelluca are not allowed in a launch.")
    if symbol.lower() in studio.COINS or studio._norm(name).replace(" ", "") in studio.COINS:
        raise LaunchError("That name or ticker belongs to an existing coin.")
    ok = studio.words(re.sub(r"([a-z])([A-Z])", r"\1 \2", name) + " " + desc)   # whole words are fine ('night')
    if studio._blocked_name(name, ok) or studio._blocked_name(symbol, ok):
        raise LaunchError("Pick a different name or ticker.")
    return {"name": name, "symbol": symbol, "description": desc,
            "twitter": _url(fields.get("twitter"), ["x.com", "twitter.com"]),
            "telegram": _url(fields.get("telegram"), ["t.me"]),
            "website": _url(fields.get("website"))}


def metadata_json(meta, image_uri):
    """Pure: the token metadata document pump.fun and wallets read from the token's URI."""
    out = {"name": meta["name"], "symbol": meta["symbol"], "description": meta["description"],
           "image": image_uri, "showName": True, "createdOn": SITE + "/launch"}
    for k in ("twitter", "telegram", "website"):
        if meta.get(k):
            out[k] = meta[k]
    return out


def parse_multipart(content_type, body):
    """Pure: {field: str} and the first file's bytes from a multipart/form-data body."""
    if not content_type.startswith("multipart/form-data") or len(body) > MAX_BODY:
        raise LaunchError("Upload failed. Try a smaller image.")
    msg = BytesParser(policy=email_policy).parsebytes(
        b"Content-Type: " + content_type.encode("latin-1") + b"\r\nMIME-Version: 1.0\r\n\r\n" + body)
    fields, image = {}, None
    for part in msg.iter_parts():
        name = part.get_param("name", header="content-disposition")
        data = part.get_payload(decode=True) or b""
        if part.get_filename() is not None or name == "image":
            image = image if image is not None else data
        elif name:
            fields[name] = data[:2000].decode("utf-8", "replace")
    return fields, image


def _post(url, data, headers, timeout=20):
    req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, **headers}, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


def _pinata(jwt, filename, data, ctype, post=None):
    boundary = uuid.uuid4().hex
    body = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"network\"\r\n\r\npublic\r\n"
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\n"
            f"Content-Type: {ctype}\r\n\r\n").encode() + data + f"\r\n--{boundary}--\r\n".encode()
    _, raw = (post or _post)(PINATA, body, {"Authorization": "Bearer " + jwt,
                                  "Content-Type": "multipart/form-data; boundary=" + boundary})
    return "https://ipfs.io/ipfs/" + json.loads(raw)["data"]["cid"]


def publish_meta(mint, meta, image, directory=None, jwt=None, post=None):
    """Writes image + metadata and returns the metadata URI. A mint address can be used once."""
    directory = directory or LAUNCH_DIR
    if not chain.is_address(mint):
        raise LaunchError("Bad mint address.")
    ext = image_ext(image or b"")
    if not ext:
        raise LaunchError("Image must be PNG, JPG, GIF or WebP.")
    if len(image) > MAX_IMAGE:
        raise LaunchError("Image must be under 1 MB.")
    jwt = os.environ.get("PINATA_JWT") if jwt is None else jwt
    os.makedirs(directory, exist_ok=True)
    jpath = os.path.join(directory, mint + ".json")
    with _lock:
        if os.path.exists(jpath):
            raise LaunchError("This mint address was already used. Reload the page to get a new one.")
        if jwt:
            try:
                img_uri = _pinata(jwt, f"{mint}.{ext}", image, "image/" + ("jpeg" if ext == "jpg" else ext), post)
                doc = json.dumps(metadata_json(meta, img_uri)).encode()
                uri = _pinata(jwt, f"{mint}.json", doc, "application/json", post)
            except Exception:
                raise LaunchError("The image could not be uploaded to IPFS. Try again in a minute.")
        else:
            with open(os.path.join(directory, f"{mint}.{ext}"), "wb") as fh:
                fh.write(image)
            doc = json.dumps(metadata_json(meta, f"{SITE}/m/{mint}.{ext}")).encode()
            uri = f"{SITE}/m/{mint}.json"
        with open(jpath, "wb") as fh:
            fh.write(doc)
    return uri


def dev_buy(v):
    """Pure: the dev buy in SOL, rounded, within 0..MAX_DEV_BUY."""
    try:
        x = round(float(v), 4)
    except (TypeError, ValueError):
        raise LaunchError("Dev buy must be a number of SOL.")
    if not (0 <= x <= MAX_DEV_BUY) or x != x:
        raise LaunchError(f"Dev buy must be between 0 and {MAX_DEV_BUY:g} SOL.")
    return x


def tx_request(owner, mint, meta, uri, amount):
    """Pure (unit-tested): the PumpPortal Local Transaction API body for a create."""
    if not chain.is_address(owner) or not chain.is_address(mint) or owner == mint:
        raise LaunchError("Bad wallet or mint address.")
    if not re.fullmatch(r"https://[^\s\"'<>]{8,200}", uri or ""):
        raise LaunchError("Bad metadata link.")
    return {"publicKey": owner, "action": "create", "mint": mint,
            "tokenMetadata": {"name": meta["name"], "symbol": meta["symbol"], "uri": uri},
            "denominatedInSol": "true", "amount": dev_buy(amount), "slippage": SLIPPAGE,
            "priorityFee": PRIORITY_FEE, "pool": "pump"}


def build_tx(body, post=None):
    """Asks PumpPortal for the unsigned create transaction. Returns its raw bytes."""
    post = post or _post
    try:
        status, raw = post(PUMPPORTAL, json.dumps(body).encode(), {"Content-Type": "application/json"})
    except Exception:
        raise LaunchError("pump.fun could not build the transaction right now. Try again in a minute.")
    if status != 200 or not raw or raw[:1] in (b"{", b"<"):
        raise LaunchError("pump.fun refused the transaction. Check the name, ticker and your SOL balance.")
    return raw


def record(mint, sig, symbol, log=None):
    if not chain.is_address(mint) or not re.fullmatch(r"[1-9A-HJ-NP-Za-km-z]{64,90}", sig or ""):
        raise LaunchError("Bad signature.")
    with _lock, open(log or LAUNCH_LOG, "a", encoding="utf-8") as fh:
        fh.write(json.dumps({"t": int(time.time()), "mint": mint, "sig": sig,
                             "symbol": re.sub(r"[^A-Z0-9]", "", (symbol or "").upper())[:10]}) + "\n")


def recent(n=20, log=None):
    """Newest launches made through Pelluca (mint, symbol, time)."""
    try:
        with open(log or LAUNCH_LOG, encoding="utf-8") as fh:
            rows = [json.loads(x) for x in fh.readlines()[-n * 3:] if x.strip()]
    except OSError:
        return []
    seen, out = set(), []
    for r in reversed(rows):
        if r.get("mint") not in seen:
            seen.add(r.get("mint"))
            out.append({"mint": r["mint"], "symbol": r.get("symbol"), "t": r.get("t")})
    return out[:n]


def static_file(name, directory=None):
    """Pure: path of a published metadata file for /m/<name>, or None."""
    m = re.fullmatch(r"([1-9A-HJ-NP-Za-km-z]{32,44})\.(json|png|jpg|gif|webp)", name or "")
    if not m:
        return None
    p = os.path.join(directory or LAUNCH_DIR, name)
    return p if os.path.isfile(p) else None
