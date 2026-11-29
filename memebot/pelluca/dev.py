"""Pelluca /dev: who created a token and what they did with their other launches. Read-only, chain data only.

  python -m memebot.pelluca.dev <CA>            # prints the report (plain text)
  python -m memebot.pelluca.dev <CA> --debug    # also prints the raw facts

Sources (all free first, Helius only as rpc.py's fallback):
  creator      the token's pump.fun bonding curve (PDA of the mint, exists for graduated and live launches),
               else the PumpSwap pool's coin_creator field
  launches     getProgramAccounts on pump.fun: every bonding curve with that creator (1 byte each)
  graduations  getProgramAccounts on PumpSwap by coin_creator (chain.creator_pools) + current pool SOL
  wallet       getSignaturesForAddress (up to 1000) for its age, getBalance, its holding of this token
  names        one DexScreener call for up to 30 of the creator's other tokens
Only pump.fun launches can be traced: other tokens have no on-chain creator field.
"""
import json
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from html import escape

from .. import rpc
from . import chain, check

DEX_MANY = "https://api.dexscreener.com/latest/dex/tokens/{mints}"
SHOW = 5                  # other graduated launches listed by name
FRESH_H = 24              # a creator wallet younger than this is flagged
MANY_LAUNCHES = 20        # pump.fun launches from one wallet that mark a launch farm
DEV_TTL = 600             # seconds a /dev report is reused


def _safe(fn, default=None):
    try:
        return fn()
    except Exception:
        return default


def dex_names(mints, get=None):
    """{mint: symbol} from one DexScreener call (it accepts up to 30 addresses)."""
    if not mints:
        return {}
    try:
        url = DEX_MANY.format(mints=",".join(mints[:30]))
        if get:
            d = get(url)
        else:
            req = urllib.request.Request(url, headers={"User-Agent": "pelluca/0.1"})
            with urllib.request.urlopen(req, timeout=15) as r:
                d = json.load(r)
    except Exception:
        return {}
    out = {}
    for p in (d or {}).get("pairs") or []:
        b = p.get("baseToken") or {}
        if b.get("address") in mints and b.get("symbol"):
            out.setdefault(b["address"], b["symbol"])
    return out


def find_creator(mint, _call=rpc.call):
    """(creator, source, bonding curve dict or None). source is 'pump.fun' or 'pumpswap' or None."""
    bc = _safe(lambda: chain.bonding_curve(mint, _call=_call))
    if bc and bc.get("creator"):
        return bc["creator"], "pump.fun", bc
    pools = _safe(lambda: chain.pools_for_mint(mint, _call=_call), []) or []
    for p in pools:
        if p.get("coin_creator"):
            return p["coin_creator"], "pumpswap", bc
    return None, None, bc


def gather(mint, _call=rpc.call, names=dex_names, now=None):
    """All facts for /dev. Never raises for an optional part; a part that could not be read is None."""
    now = now or time.time()
    d = {"mint": mint, "checked_at": now}
    creator, source, bc = find_creator(mint, _call=_call)
    d.update(creator=creator, source=source, graduated=(bc or {}).get("complete"))
    if not creator:
        return d
    with ThreadPoolExecutor(max_workers=5) as ex:
        j_launch = ex.submit(_safe, lambda: chain.pump_launches(creator, _call=_call))
        j_grad = ex.submit(_safe, lambda: chain.creator_pools(creator, _call=_call))
        j_act = ex.submit(_safe, lambda: chain.wallet_activity(creator, _call=_call))
        j_bal = ex.submit(_safe, lambda: chain.sol_balance(creator, _call=_call))
        j_hold = ex.submit(_safe, lambda: chain.owner_balance(creator, mint, _call=_call))
        j_sup = ex.submit(_safe, lambda: chain.supply(mint, _call=_call))
        launches, grads = j_launch.result(), j_grad.result()
        act, d["sol"], hold, sup = j_act.result(), j_bal.result(), j_hold.result(), j_sup.result()
    if launches is not None:
        d["launches"] = len(launches)
        d["launches_graduated"] = sum(launches)
        d["launches_capped"] = len(launches) > 1000
    if act:
        d["tx_count"], d["first_tx"] = act
    d["hold_pct"] = hold / sup if hold is not None and sup else None
    if grads is not None:
        others = [g for g in grads if g[1] != mint]
        d["factory"] = len(grads) > 200
        sol = _safe(lambda: chain.token_balances([g[2] for g in others[:200]], _call=_call), {}) or {}
        rows = [{"mint": g[1], "pool": g[0], "sol": sol.get(g[2])} for g in others[:200]]
        nm = names([r["mint"] for r in rows[:30]])
        for r in rows:
            r["name"] = nm.get(r["mint"])
        d["others"] = rows
        d["others_read"] = sum(1 for r in rows if r["sol"] is not None)
        d["others_drained"] = sum(1 for r in rows if r["sol"] is not None and r["sol"] < check.DEAD_SOL)
    return d


def cached_gather(mint, now=time.time, **kw):
    return check._cached(("dev", mint), DEV_TTL, lambda: gather(mint, **kw), now=now)


def assess(d):
    """Pure (unit-tested): ([(level, text)], verdict) about the creator, from facts only."""
    flags = []
    add = lambda lvl, txt: flags.append((lvl, txt))
    if not d.get("creator"):
        add("info", "No pump.fun creator found. Pelluca can trace creators of pump.fun launches only.")
        return flags, "UNKNOWN"
    n, drained, read = len(d.get("others") or []), d.get("others_drained") or 0, d.get("others_read") or 0
    if d.get("factory"):
        add("red", "This wallet created more than 200 graduated tokens: a launch factory.")
    elif read >= 3 and drained / read >= 0.8:
        add("red", f"{drained} of the creator's {read} other graduated tokens are drained now.")
    elif n:
        add("info", f"The creator has {n} other graduated token(s); {drained} drained now.")
    launches = d.get("launches")
    if launches is not None:
        more = "more than 1,000" if d.get("launches_capped") else f"{launches:,}"
        rate = d.get("launches_graduated", 0) / launches if launches else 0
        if launches >= MANY_LAUNCHES:
            add("red", f"This wallet launched {more} tokens on pump.fun; {d.get('launches_graduated', 0)} "
                       f"graduated ({rate:.0%}). Serial launchers often dump each coin early.")
        elif launches >= 5:
            add("amber", f"This wallet launched {launches} tokens on pump.fun ({d.get('launches_graduated', 0)} graduated).")
        elif launches == 1:
            add("info", "This is the wallet's only pump.fun launch.")
    first = d.get("first_tx")
    if first and (d.get("tx_count") or 0) < 1000:
        age_h = (d["checked_at"] - first) / 3600
        if 0 <= age_h < FRESH_H:
            add("amber", f"Fresh wallet: its first transaction was {age_h:.0f} h ago ({d['tx_count']} transactions).")
    hp = d.get("hold_pct")
    if hp is not None and hp > 0.03:
        add("amber", f"The creator still holds {hp:.1%} of this token's supply.")
    elif hp is not None and hp == 0 and d.get("graduated") is not None:
        add("info", "The creator holds none of this token any more (sold or moved).")
    reds = sum(1 for lvl, _ in flags if lvl == "red")
    ambers = sum(1 for lvl, _ in flags if lvl == "amber")
    verdict = "HIGH RISK CREATOR" if reds else "CAUTION" if ambers else "NO RED FLAGS ON THIS CREATOR"
    return flags, verdict


def _age(d):
    first, n = d.get("first_tx"), d.get("tx_count")
    if n is None:
        return None
    if n >= 1000 or not first:
        return f"1,000+ transactions" if n >= 1000 else f"{n} transactions"
    h = (d["checked_at"] - first) / 3600
    when = f"{h:.0f} h ago" if h < 48 else f"{h / 24:.0f} days ago"
    return f"first transaction {when}, {n} transactions"


def render(d, html=True):
    flags, verdict = assess(d)
    esc = escape if html else (lambda s: s)              # plain text (CLI) must not show &#x27; and friends
    b = (lambda s: f"<b>{s}</b>") if html else (lambda s: s)
    c = (lambda s: f"<code>{s}</code>") if html else (lambda s: s)
    icon = {"HIGH RISK CREATOR": "🔴", "CAUTION": "🟠", "NO RED FLAGS ON THIS CREATOR": "🟢"}.get(verdict, "⚪")
    lines = [f"{icon} {b('Creator check: ' + verdict)}", f"Token: {c(esc(d['mint']))}"]
    if d.get("creator"):
        lines.append(f"Creator wallet: {c(esc(d['creator']))}")
        facts = [x for x in (_age(d), f"{d['sol']:.2f} SOL" if d.get("sol") is not None else None,
                             f"holds {d['hold_pct']:.1%} of this token" if d.get("hold_pct") is not None else None) if x]
        if facts:
            lines.append("Wallet: " + ", ".join(facts))
    lines.append("")
    for lvl, txt in flags:
        lines.append({"red": "⛔", "amber": "⚠️", "info": "ℹ️"}[lvl] + " " + esc(txt))
    others = [r for r in d.get("others") or [] if r.get("sol") is not None]
    if others:
        lines += ["", "Other graduated launches (SOL left in the pool now):"]
        for r in others[:SHOW]:
            state = "drained" if r["sol"] < check.DEAD_SOL else "live"
            lines.append(f"• {esc(str(r.get('name') or r['mint'][:6] + '…'))} {r['sol']:.1f} SOL ({state}) "
                         f"{c(esc(r['mint']))}")
        if len(others) > SHOW:
            lines.append(f"… and {len(others) - SHOW} more")
    lines += ["", "Data: Solana RPC, DexScreener. A creator's past does not decide this token's future. "
                  "Not financial advice."]
    return "\n".join(lines)


def main():
    if len(sys.argv) < 2 or not chain.is_address(sys.argv[1]):
        sys.exit("usage: python -m memebot.pelluca.dev <token contract address> [--debug]")
    d = gather(sys.argv[1])
    if "--debug" in sys.argv:
        print(json.dumps(d, default=str, indent=1))
        print("route:", rpc.USAGE)
    print(render(d, html=False))


if __name__ == "__main__":
    main()
