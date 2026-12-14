"""Pelluca Markets: a read-only pre-bet risk check for one Polymarket market, in English.

  python -m memebot.pelluca.markets <polymarket URL or slug>            # prints the report
  python -m memebot.pelluca.markets <polymarket URL or slug> --debug    # also prints the raw facts

What it reads (public, keyless Polymarket APIs; nothing is signed, no wallet):
  gamma-api   /markets?slug=  /events?slug=   question, rules text, resolution source, end date, UMA status,
                                              prices, volume, the outcome token ids
  clob        /book?token_id=                 order book of the YES token: spread and the cost of a $100/$1,000 buy
  data-api    /holders?market=                top holders per outcome
              /traded?user=                   how many markets a top holder ever traded (new-wallet flag)
  gamma-api   /market-clarifications?market_id=   clarifications Polymarket posted after the market opened
  kalshi      (kalshi.py)                     the same question on Kalshi, for a cross-venue price check
A kalshi.com link is checked with kalshi.gather and the same assess/render.

The rules check is a keyword screen, not a legal reading: it points at the words that caused past disputes
("announce", "confirm", "credible reporting", a deadline next to a reporting verb ...). It never says which side
will win and never recommends a bet.
"""
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from html import escape

GAMMA = "https://gamma-api.polymarket.com"
CLOB = "https://clob.polymarket.com"
DATA = "https://data-api.polymarket.com"
SIZES = (100, 1000)       # USD buys priced against the live order book
NEW_WALLET_MARKETS = 3    # a top holder that traded this few markets in total is flagged as a new wallet
TOP_HOLDERS = 10
TTL = 60
GAP_FLAG = 0.05           # cross-venue Yes price gap that gets an amber flag

# Words that made past markets resolve against what most traders expected. Each entry: (pattern, level, why).
RULE_WORDS = [
    (r"\bannounc\w*", "amber", "depend on an announcement: when it is published can matter more than when it happened"),
    (r"\bconfirm\w*", "amber", "need a confirmation: who confirms, and by when, decides the outcome"),
    (r"credible report\w*|consensus of credible", "amber", "resolve on 'credible reporting', which is a judgement call"),
    (r"\bofficial(ly)?\b", "info", "need an official statement or source"),
    (r"sole discretion|at (its|the) discretion|in the event of ambiguity|ambigu\w*", "amber",
     "leave part of the decision to the resolver's discretion"),
    (r"\b(clarification|additional context|update[sd]?:)", "red",
     "were clarified or updated after the market opened: re-read them in full"),
    (r"\b50[- ]50\b|resolve[sd]? to 50", "amber", "can resolve 50-50 (both sides get half)"),
    (r"\bother\b", "info", "have an 'Other' case: check what it covers"),
]
DEADLINE = re.compile(r"\b(by|before|no later than|on or before|until|between|through|end date)\b[^.]{0,40}\b(20\d\d|jan|feb|mar|apr|may|jun|"
                      r"jul|aug|sep|oct|nov|dec)\w*", re.I)
REPORTING = re.compile(r"\b(announc\w*|confirm\w*|report\w*|disclos\w*|publish\w*|file[sd]?|filing)\b", re.I)


def _get(url, timeout=15):
    req = urllib.request.Request(url, headers={"User-Agent": "pelluca/0.1", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


def _safe(fn, default=None):
    try:
        return fn()
    except Exception:
        return default


def _num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def _list(x):
    """Gamma returns some lists as JSON strings ('["Yes","No"]')."""
    if isinstance(x, list):
        return x
    if isinstance(x, str):
        try:
            v = json.loads(x)
            return v if isinstance(v, list) else []
        except ValueError:
            return []
    return []


def parse_ref(text):
    """Pure (unit-tested): a Polymarket URL or slug -> (event_slug, market_slug). Either may be None."""
    t = (text or "").strip()
    if not t:
        return None, None
    if "polymarket.com" in t:
        path = urllib.parse.urlparse(t if "://" in t else "https://" + t).path.strip("/").split("/")
        if len(path) >= 2 and path[0] in ("event", "market"):
            if path[0] == "market":
                return None, path[1]
            return path[1], (path[2] if len(path) >= 3 else None)
        return None, None
    if re.fullmatch(r"[a-z0-9][a-z0-9-]{2,200}", t):
        return None, t
    return None, None


def is_ref(text):
    return parse_ref(text) != (None, None)


def any_ref(text):
    """A Polymarket or a Kalshi market reference."""
    from . import kalshi
    return kalshi.is_ref(text) or is_ref(text)


def clarifications(market_id, get=_get):
    """[{text, at}] posted clarifications for one Gamma market id, oldest first."""
    rows = get(f"{GAMMA}/market-clarifications?market_id={urllib.parse.quote(str(market_id))}&limit=50") or []
    out = [{"id": r.get("id"), "text": (r.get("content") or "").strip(), "at": r.get("txTimestamp") or r.get("createdAt")}
           for r in rows if r.get("state") in (None, "success") and r.get("showInFrontend") is not False
           and (r.get("content") or "").strip()]
    out.sort(key=lambda r: str(r["at"] or ""))
    return out


def _yes(m):
    """First outcome's price of a Gamma market (0 when unknown)."""
    p = _list(m.get("outcomePrices"))
    return (_num(p[0]) or 0) if p else 0


def find_market(text, get=_get):
    """(market dict or None, [sibling markets of the event] ). A slug is tried as a market first, then as an event."""
    ev_slug, mk_slug = parse_ref(text)
    if mk_slug:
        rows = _safe(lambda: get(f"{GAMMA}/markets?slug={urllib.parse.quote(mk_slug)}"), []) or []
        if rows:
            return rows[0], []
        if not ev_slug:
            ev_slug = mk_slug                                   # a bare slug can be an event's slug too
    if ev_slug:
        evs = _safe(lambda: get(f"{GAMMA}/events?slug={urllib.parse.quote(ev_slug)}"), []) or []
        ms = (evs[0].get("markets") or []) if evs else []
        ms = [m for m in ms if not m.get("closed")] or ms
        if len(ms) == 1:
            return ms[0], []
        ms.sort(key=lambda m: (_yes(m), _num(m.get("volume")) or 0), reverse=True)   # leaders first
        return None, ms
    return None, []


def book_cost(asks, usd):
    """Pure (unit-tested): walk the asks (cheapest first) to spend `usd`. Returns (average price, filled share
    of the order). Asks: [(price, size in shares)]."""
    left, shares, spent = usd, 0.0, 0.0
    for price, size in sorted(asks):
        if price <= 0 or left <= 0:
            continue
        take = min(size, left / price)
        shares += take
        spent += take * price
        left -= take * price
    if shares == 0:
        return None, 0.0
    return spent / shares, spent / usd


def parse_book(b):
    """Pure: CLOB book JSON -> (bids, asks) as [(price, size)] floats."""
    side = lambda key: [(p, s) for p, s in ((_num(x.get("price")), _num(x.get("size"))) for x in (b or {}).get(key) or [])
                        if p is not None and s is not None]
    return side("bids"), side("asks")


def rules_flags(text):
    """Pure (unit-tested): [(level, why, matched words)] for the rules text."""
    out, t = [], text or ""
    for pat, lvl, why in RULE_WORDS:
        hits = sorted({m.group(0).lower() for m in re.finditer(pat, t, re.I)})
        if hits:
            out.append((lvl, why, hits[:3]))
    if DEADLINE.search(t) and REPORTING.search(t):
        out.append(("red", "have a deadline AND depend on reporting/announcing: an event that happens before the "
                           "deadline but is reported after it may not count (the 2026 Strategy BTC sale case)",
                    [DEADLINE.search(t).group(0)[:40]]))
    return out


def gather(text, get=_get, now=None, holders=True, cross=True):
    """All facts for one market. Never raises for an optional part. holders=False skips the 11 holder calls
    (used by the /watch poll between full passes); cross=False skips the Kalshi match."""
    from . import kalshi
    now = now or time.time()
    if kalshi.is_ref(text):
        return kalshi.gather(text, get=get, now=now)
    m, siblings = find_market(text, get=get)
    f = {"ref": text, "checked_at": now}
    if not m:
        f["choices"] = [{"slug": s.get("slug"), "question": s.get("question"), "volume": _num(s.get("volume")),
                         "yes": _yes(s)}
                        for s in siblings[:8]]
        return f
    tokens, outcomes, prices = _list(m.get("clobTokenIds")), _list(m.get("outcomes")), _list(m.get("outcomePrices"))
    f.update(question=m.get("question"), slug=m.get("slug"), condition=m.get("conditionId"),
             rules=m.get("description") or "", source=(m.get("resolutionSource") or "").strip(),
             end=m.get("endDate") or m.get("endDateIso"), closed=bool(m.get("closed")), active=m.get("active"),
             volume=_num(m.get("volume")), liquidity=_num(m.get("liquidity")),
             uma=[s.lower() for s in _list(m.get("umaResolutionStatuses"))] or
                 ([m["umaResolutionStatus"].lower()] if m.get("umaResolutionStatus") else []),
             outcomes=outcomes, prices=[_num(p) for p in prices], updated=m.get("updatedAt"), created=m.get("createdAt"),
             venue="polymarket", market_id=m.get("id"))
    with ThreadPoolExecutor(max_workers=3) as ex:
        j_book = ex.submit(_safe, lambda: get(f"{CLOB}/book?token_id={tokens[0]}")) if tokens else None
        j_hold = ex.submit(_safe, lambda: get(f"{DATA}/holders?market={f['condition']}&limit=20")) \
            if f["condition"] and holders else None
        j_clar = ex.submit(_safe, lambda: clarifications(f["market_id"], get=get)) if f["market_id"] else None
        book = j_book.result() if j_book else None
        holders = j_hold.result() if j_hold else None
        clar = j_clar.result() if j_clar else None
    if clar is not None:
        f["clarifications"] = clar
    if cross:
        f["kalshi"] = _safe(lambda: kalshi.cross_venue(f, get=get))
    if book:
        bids, asks = parse_book(book)
        f["best_bid"] = max((p for p, _ in bids), default=None)
        f["best_ask"] = min((p for p, _ in asks), default=None)
        f["buy"] = {str(u): book_cost(asks, u) for u in SIZES}
    rows = []
    for grp in holders or []:
        for h in grp.get("holders") or []:
            rows.append({"wallet": h.get("proxyWallet"), "amount": _num(h.get("amount")) or 0,
                         "outcome": h.get("outcomeIndex"), "name": h.get("name") or h.get("pseudonym")})
    if rows:
        rows.sort(key=lambda r: r["amount"], reverse=True)
        top = rows[:TOP_HOLDERS]
        with ThreadPoolExecutor(max_workers=5) as ex:
            counts = list(ex.map(lambda r: _safe(lambda: _num(get(f"{DATA}/traded?user={r['wallet']}").get("traded"))),
                                 top))
        for r, c in zip(top, counts):
            r["markets_traded"] = c
        f["top"] = top
        f["holders_total"] = sum(r["amount"] for r in rows)
    return f


_cache = {}


def cached_gather(text, now=time.time, **kw):
    hit = _cache.get(text)
    if hit and hit[0] > now():
        return hit[1]
    f = gather(text, **kw)
    if f.get("question"):
        if len(_cache) > 2000:
            _cache.clear()
        _cache[text] = (now() + TTL, f)
    return f


def assess(f):
    """Pure (unit-tested): ([(level, text)], verdict)."""
    flags = []
    add = lambda lvl, txt: flags.append((lvl, txt))
    if not f.get("question"):
        return [("info", "Market not found. Paste a polymarket.com market link.")], "UNKNOWN"
    if f.get("closed"):
        add("info", "This market is closed.")
    st = f.get("uma") or []
    if any("disput" in s for s in st):
        add("red", "The resolution was disputed on UMA: the outcome is being voted on.")
    elif any("propos" in s for s in st):
        add("amber", "A resolution has been proposed on UMA and can still be disputed.")
    clar = f.get("clarifications") or []
    if clar:
        last = clar[-1]
        add("red", f"Polymarket posted {len(clar)} clarification{'s' if len(clar) > 1 else ''} to the rules"
                   f"{' (latest ' + str(last['at'])[:10] + ')' if last.get('at') else ''}: "
                   f"\"{last['text'][:240]}{'…' if len(last['text']) > 240 else ''}\"")
    for lvl, why, hits in rules_flags(f.get("rules")):
        add(lvl, f"The rules {why} ({', '.join(hits)}).")
    if f.get("venue") == "kalshi":
        pass
    elif not f.get("source"):
        add("amber", "No resolution source is named in the market's metadata.")
    bb, ba = f.get("best_bid"), f.get("best_ask")
    if bb is not None and ba is not None:
        spread = ba - bb
        if spread >= 0.05:
            add("amber", f"Wide spread: {spread * 100:.0f} cents between the best bid and ask.")
    buy = (f.get("buy") or {}).get("1000")
    if buy and buy[0] is not None and ba:
        if buy[1] < 0.99:
            add("amber", f"The order book holds only ~${1000 * buy[1]:,.0f} of the first outcome for sale: a $1,000 buy "
                         "cannot fill.")
        elif buy[0] - ba >= 0.02:
            add("amber", f"A $1,000 buy moves the average price {100 * (buy[0] - ba):.1f} cents above the best ask.")
    top, total = f.get("top") or [], f.get("holders_total") or 0
    if top and total:
        share = top[0]["amount"] / total
        if share >= 0.3:
            add("amber", f"One wallet holds {share:.0%} of the shares among the top holders.")
        fresh = [r for r in top if r.get("markets_traded") is not None and r["markets_traded"] <= NEW_WALLET_MARKETS]
        if fresh:
            big = sum(r["amount"] for r in fresh) / total
            lvl = "red" if big >= 0.2 else "amber"
            add(lvl, f"{len(fresh)} of the top {len(top)} holders are new wallets (≤{NEW_WALLET_MARKETS} markets ever "
                     f"traded) holding {big:.0%} of top-holder shares: a pattern seen in insider bets.")
    k = f.get("kalshi")
    if k and k.get("gap") is not None:
        gap = k["gap"]
        txt = (f"Possible same question on Kalshi ({k['ticker']}: \"{k['title']}\"): Yes {k['yes'] * 100:.0f}¢ there vs "
               f"{f['prices'][0] * 100:.0f}¢ here")
        if abs(gap) >= GAP_FLAG:
            add("amber", txt + f", a {abs(gap) * 100:.0f}-cent gap. Compare both rule texts: a gap often means the "
                               "rules differ.")
        else:
            add("info", txt + ".")
    reds = sum(1 for lvl, _ in flags if lvl == "red")
    ambers = sum(1 for lvl, _ in flags if lvl == "amber")
    verdict = "HIGH RULE RISK" if reds else "READ THE RULES" if ambers >= 2 else "NO MAJOR FLAGS FOUND"
    return flags, verdict


def cents(p):
    """Pure: 0.001 -> '0.1¢', 0.81 -> '81¢', 0.999 -> '99.9¢' (long shots keep a decimal instead of showing 0¢/100¢)."""
    c = p * 100
    return f"{c:.1f}¢" if c < 1 or c > 99 else f"{c:.0f}¢"


def render(f, html=True):
    esc = escape if html else (lambda s: s)
    b = (lambda s: f"<b>{s}</b>") if html else (lambda s: s)
    if not f.get("question"):
        ch = f.get("choices") or []
        if not ch:
            return "Market not found. Send /market with a polymarket.com or kalshi.com market link."
        lines = [b("This event has several markets. Pick one:")]
        for c in ch:
            yes = f" ({cents(c['yes'])})" if c.get("yes") else ""
            lines.append(f"• {esc(str(c['question']))}{yes}\n  /market {esc(str(c['slug']))}")
        return "\n".join(lines)
    flags, verdict = assess(f)
    icon = {"HIGH RULE RISK": "🔴", "READ THE RULES": "🟠", "NO MAJOR FLAGS FOUND": "🟢"}.get(verdict, "⚪")
    lines = [f"{icon} {b(esc(f['question']) + ': ' + verdict)}"]
    prices = [f"{o} {cents(p)}" for o, p in zip(f.get("outcomes") or [], f.get("prices") or []) if p is not None]
    meta = [x for x in (" · ".join(prices) or None, f"volume ${f['volume']:,.0f}" if f.get("volume") else None,
                        f"ends {str(f['end'])[:10]}" if f.get("end") else None) if x]
    if meta:
        lines.append(esc(" | ".join(meta)))
    if f.get("source"):
        lines.append("Resolution source: " + esc(f["source"][:200]))
    buy = (f.get("buy") or {})
    if buy.get("100") and buy["100"][0] is not None:
        out = f"Buying {esc(str((f.get('outcomes') or ['the first outcome'])[0]))}: $100 fills at ~{buy['100'][0] * 100:.1f}¢"
        if buy.get("1000") and buy["1000"][0] is not None:
            out += f", $1,000 at ~{buy['1000'][0] * 100:.1f}¢" + ("" if buy["1000"][1] >= 0.99 else
                                                                 f" (only {buy['1000'][1]:.0%} fills)")
        lines.append(out)
    lines.append("")
    for lvl, txt in flags:
        lines.append({"red": "⛔", "amber": "⚠️", "info": "ℹ️"}[lvl] + " " + esc(txt))
    if not flags:
        lines.append("No rule wording, order book or holder pattern flagged.")
    venue = "Kalshi" if f.get("venue") == "kalshi" else "Polymarket"
    lines += ["", f"Rules screen = keyword check, not a legal reading. Data: {venue} public API. "
                  "Not financial advice."]
    return "\n".join(lines)


def report_json(f):
    """What the website shows."""
    if not f.get("question"):
        return {"found": False, "choices": f.get("choices") or []}
    flags, verdict = assess(f)
    return {"found": True, "question": f["question"], "slug": f.get("slug"), "verdict": verdict,
            "outcomes": f.get("outcomes"), "prices": f.get("prices"), "volume": f.get("volume"), "end": f.get("end"),
            "source": f.get("source"), "best_bid": f.get("best_bid"), "best_ask": f.get("best_ask"),
            "buy": f.get("buy"), "flags": [{"level": lvl, "text": t} for lvl, t in flags],
            "venue": f.get("venue") or "polymarket", "kalshi": f.get("kalshi"),
            "clarifications": f.get("clarifications") or [],
            "checked_at": f.get("checked_at")}


def main():
    if len(sys.argv) < 2 or not any_ref(sys.argv[1]):
        sys.exit("usage: python -m memebot.pelluca.markets <polymarket or kalshi URL, or polymarket slug> [--debug]")
    if "--kalshi-index" in sys.argv:                    # build the Kalshi index now so the match is shown
        from . import kalshi
        kalshi.INDEX.refresh()
        print("kalshi index:", len(kalshi.INDEX.rows), "markets")
        f0 = gather(sys.argv[1], cross=False)
        loose = kalshi.best_match(f0.get("question"), f0.get("end"), kalshi.INDEX.rows, min_score=0.3, min_words=2,
                                  end_days=None)
        print("closest kalshi market (any score, any date):",
              f"{loose[0]:.2f} {loose[2].get('ticker')} {kalshi.market_text(loose[1], loose[2])!r}" if loose else None)
    f = gather(sys.argv[1])
    if "--debug" in sys.argv:
        print(json.dumps({k: v for k, v in f.items() if k != "rules"}, default=str, indent=1))
        print("rules:", (f.get("rules") or "")[:1500])
    print(render(f, html=False))


if __name__ == "__main__":
    main()
