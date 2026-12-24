"""Recent rugs: tokens that Pelluca checked while their pool was alive and that collapsed afterwards.

Every /check (bot and website) appends one line to an inbox file (record()). The website process runs the
Tracker: it reads new inbox lines, then every POLL_S seconds reads the SOL of every tracked pool in batches of
100 (getMultipleAccounts, free public RPC) and marks a rug when the pool's SOL falls under DEAD_SOL or below
RUG_FRAC of the highest value seen since the first check.

No look-ahead: the verdict shown next to a rug is the one Pelluca gave at the FIRST check, when the pool still
held at least DEAD_SOL. Two feeds fill the inbox: users' own checks, and the Scanner, which every SCAN_S seconds
checks a few Solana tokens that are being promoted on DexScreener right now (14/12/2026: with few users the board
tracked 0 tokens and stayed empty). It is still a sample of tokens people look at, not of the whole market; the page
says so.
"""
import json
import os
import threading
import time
import urllib.request

from . import chain, check

INBOX = "pelluca_seen.jsonl"
STATE = "pelluca_track.json"
POLL_S = 60
RUG_FRAC = 0.10           # lost 90% of the peak SOL since the first check
DEAD_SOL = check.DEAD_SOL
TRACK_H = 72              # a token that has not rugged within 72 h of its first check is dropped
KEEP_H = 7 * 24           # rugs stay on the board for 7 days
MAX_TRACKED = 3000
INBOX_ROTATE = 5_000_000  # bytes
SCAN_S = 600              # the Scanner looks for promoted tokens every 10 minutes
SCAN_MAX = 12             # full checks per scan (~10 RPC reads each: well inside the free public RPC + Helius)
SCAN_FORGET_H = 6         # a token the scan found not alive (no PumpSwap pool, < DEAD_SOL) is retried after 6 h
DEX_LISTS = ("https://api.dexscreener.com/token-boosts/latest/v1",
             "https://api.dexscreener.com/token-profiles/latest/v1",
             "https://api.dexscreener.com/token-boosts/top/v1")


def entry_from_facts(f, now=None, src="user"):
    """Pure (unit-tested): the inbox line for one check, or None when the pool is not alive or not readable."""
    if not f or not f.get("pool") or not f.get("sol_acc") or (f.get("pool_sol") or 0) < DEAD_SOL:
        return None
    flags, verdict = check.assess(f)
    return {"mint": f["mint"], "name": (f.get("dex") or {}).get("name"), "pool": f["pool"], "sol_acc": f["sol_acc"],
            "sol": f["pool_sol"], "verdict": verdict, "reds": [t for lvl, t in flags if lvl == "red"][:3],
            "t": now or f.get("checked_at") or time.time(), "src": src}


_lock = threading.Lock()


def record(f, path=INBOX, src="user"):
    """Append a check to the inbox (called by the bot and the website after every check). Never raises."""
    e = entry_from_facts(f, src=src)
    if not e:
        return False
    try:
        with _lock, open(path, "a", encoding="utf-8") as fh:
            fh.write(json.dumps(e) + "\n")
        return True
    except OSError:
        return False


def is_rug(sol, peak, dead=DEAD_SOL, frac=RUG_FRAC):
    """Pure: the pool is drained (under `dead` SOL) or lost (1 - frac) of its peak."""
    return sol < dead or (peak > 0 and sol <= frac * peak)


class Tracker:
    """{mint: {name, pool, sol_acc, first_t, first_sol, verdict, reds, peak, last_sol, last_t, rug_t}}"""

    def __init__(self, path=STATE, inbox=INBOX, balances=chain.token_balances, clock=time.time):
        self.path, self.inbox, self.balances, self.clock = path, inbox, balances, clock
        self.data, self.offset = {}, 0
        if os.path.exists(path):
            try:
                with open(path, encoding="utf-8") as fh:
                    saved = json.load(fh)
                self.data, self.offset = saved.get("tokens", {}), saved.get("offset", 0)
            except (ValueError, AttributeError):
                self.data, self.offset = {}, 0
        self.lock = threading.Lock()

    def save(self):
        tmp = self.path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump({"tokens": self.data, "offset": self.offset}, fh)
        os.replace(tmp, self.path)

    def add(self, e):
        """First sighting wins: later checks of the same token never change its recorded verdict."""
        if e["mint"] in self.data:
            return False
        self.data[e["mint"]] = {"name": e.get("name"), "pool": e["pool"], "sol_acc": e["sol_acc"], "first_t": e["t"],
                                "first_sol": e["sol"], "verdict": e["verdict"], "reds": e.get("reds") or [],
                                "peak": e["sol"], "last_sol": e["sol"], "last_t": e["t"], "rug_t": None,
                                "src": e.get("src") or "user"}
        return True

    def ingest(self):
        """Read inbox lines written since the last call."""
        if not os.path.exists(self.inbox):
            return 0
        size = os.path.getsize(self.inbox)
        if size < self.offset:                      # rotated by someone else
            self.offset = 0
        n = 0
        with open(self.inbox, encoding="utf-8") as fh:
            fh.seek(self.offset)
            for line in fh:
                if not line.endswith("\n"):         # a line still being written: read it next time
                    break
                self.offset += len(line.encode("utf-8"))
                try:
                    n += self.add(json.loads(line))
                except (ValueError, KeyError, TypeError):
                    continue
        if self.offset > INBOX_ROTATE:
            try:
                os.replace(self.inbox, self.inbox + ".old")
                self.offset = 0
            except OSError:
                pass
        return n

    def step(self, balances, now):
        """Feed pool SOL readings {sol_acc: sol}; marks rugs and prunes. Returns the mints that rugged now."""
        out = []
        for mint, w in self.data.items():
            if w["rug_t"] is not None or w["sol_acc"] not in balances:
                continue
            sol = balances[w["sol_acc"]]
            w["last_sol"], w["last_t"] = sol, now
            w["peak"] = max(w["peak"], sol)
            if is_rug(sol, w["peak"]):
                w["rug_t"] = now
                out.append(mint)
        self.prune(now)
        return out

    def prune(self, now):
        keep = {}
        for mint, w in self.data.items():
            if w["rug_t"] is not None and now - w["rug_t"] <= KEEP_H * 3600:
                keep[mint] = w
            elif w["rug_t"] is None and now - w["first_t"] <= TRACK_H * 3600:
                keep[mint] = w
        if len(keep) > MAX_TRACKED:
            keep = dict(sorted(keep.items(), key=lambda kv: kv[1]["first_t"])[-MAX_TRACKED:])
        self.data = keep

    def live_accounts(self):
        return sorted({w["sol_acc"] for w in self.data.values() if w["rug_t"] is None})

    def pass_once(self):
        with self.lock:
            self.ingest()
            accs = self.live_accounts()
        bal = self.balances(accs) if accs else {}
        with self.lock:
            rugged = self.step(bal, self.clock())
            self.save()
        return rugged

    def run_forever(self):
        while True:
            try:
                self.pass_once()
            except Exception as e:                  # network trouble: try again next pass
                print("tracker pass failed:", type(e).__name__, flush=True)
            time.sleep(POLL_S)

    def board(self, now=None, hours=48, limit=50):
        """Pure view (unit-tested): what /api/rugs returns."""
        now = now or self.clock()
        with self.lock:
            items = list(self.data.items())
        rugs = [(m, w) for m, w in items if w["rug_t"] is not None and now - w["rug_t"] <= hours * 3600]
        rugs.sort(key=lambda kv: kv[1]["rug_t"], reverse=True)
        week = [w for _, w in items if w["rug_t"] is not None]
        flagged = sum(1 for w in week if w["verdict"] == "HIGH RISK")
        return {"rugs": [{"mint": m, "name": w["name"], "verdict_at_check": w["verdict"], "reasons": w["reds"],
                          "checked_at": w["first_t"], "rugged_at": w["rug_t"], "sol_at_check": w["first_sol"],
                          "peak_sol": w["peak"], "sol_now": w["last_sol"], "source": w.get("src") or "user",
                          "minutes_to_rug": round((w["rug_t"] - w["first_t"]) / 60)} for m, w in rugs[:limit]],
                "stats": {"tracked": len(items), "rugs_7d": len(week), "flagged_high_risk_7d": flagged,
                          "window_h": hours, "track_h": TRACK_H}}


def solana_mints(answers):
    """Pure (unit-tested): Solana token addresses from DexScreener token-list answers, first seen first, no repeats."""
    out, seen = [], set()
    for a in answers:
        for item in a if isinstance(a, list) else []:
            if not isinstance(item, dict) or item.get("chainId") != "solana":
                continue
            m = item.get("tokenAddress")
            if isinstance(m, str) and chain.is_address(m) and m not in seen:
                seen.add(m)
                out.append(m)
    return out


def _get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": "pelluca/0.1"})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.load(r)


class Scanner:
    """Feeds the inbox with tokens promoted on DexScreener, checked by the same gather() users get."""

    def __init__(self, tracker, gather=check.cached_gather, get=_get_json, record=record, clock=time.time,
                 sleep=time.sleep):
        self.tracker, self.gather, self.get, self.record, self.clock, self.sleep = \
            tracker, gather, get, record, clock, sleep
        self.tried = {}                             # mint -> when the scan last checked it and it was not alive

    def candidates(self):
        answers = []
        for url in DEX_LISTS:
            try:
                answers.append(self.get(url))
            except Exception:
                answers.append(None)
        now = self.clock()
        self.tried = {m: t for m, t in self.tried.items() if now - t < SCAN_FORGET_H * 3600}
        with self.tracker.lock:
            known = set(self.tracker.data)
        return [m for m in solana_mints(answers) if m not in known and m not in self.tried]

    def scan_once(self):
        """Checks up to SCAN_MAX new tokens; returns how many went to the inbox."""
        n = 0
        for m in self.candidates()[:SCAN_MAX]:
            try:
                f = self.gather(m)
            except Exception:
                f = None
            if f and self.record(f, src="scan"):
                n += 1
            else:
                self.tried[m] = self.clock()
            self.sleep(2)                           # be gentle with the free public RPC
        return n

    def run_forever(self):
        while True:
            try:
                print("rug scan: added", self.scan_once(), flush=True)
            except Exception as e:
                print("rug scan failed:", type(e).__name__, flush=True)
            time.sleep(SCAN_S)
