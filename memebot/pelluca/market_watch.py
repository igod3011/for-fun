"""Pelluca Markets /watch: alerts for a prediction market a user holds (Polymarket or Kalshi).

Each pass re-reads every watched market (one fetch per market, shared by all chats that watch it) and compares it with
the snapshot taken at the last pass. Alerts (pure, unit-tested in `changes`):
  - a new clarification was posted, or the rules text / resolution source / end date was edited
  - the UMA resolution status changed (proposed, disputed, resolved)
  - the Yes price moved PRICE_MOVE or more since the last alert baseline
  - new wallets (<= markets.NEW_WALLET_MARKETS markets ever traded) crossed FRESH_SHARE of top-holder shares
  - the market closed (the watch is then removed)
The holder check costs ~11 requests, so it runs every HOLDERS_EVERY seconds; the rest every pass (POLL_S).
State: a small JSON file written atomically (snapshots only, no history).
"""
import hashlib
import json
import os
import time

from . import markets

POLL_S = 120
HOLDERS_EVERY = 1800
PRICE_MOVE = 0.15
FRESH_SHARE = 0.20
MAX_PER_CHAT = 3                   # Free plan; same count as watched tokens (limits.FREE_WATCH)


def _h(text):
    return hashlib.sha1((text or "").strip().encode()).hexdigest()[:16]


def fresh_share(f):
    top, total = f.get("top") or [], f.get("holders_total") or 0
    if not top or not total:
        return None
    return sum(r["amount"] for r in top if r.get("markets_traded") is not None
               and r["markets_traded"] <= markets.NEW_WALLET_MARKETS) / total


def snapshot(f, old=None):
    """Pure: the parts of a market's facts that /watch compares. Keeps old holder data when this pass skipped it."""
    prices = f.get("prices") or []
    s = {"rules": _h(f.get("rules")), "rules_text": (f.get("rules") or "")[:4000], "source": f.get("source") or "",
         "end": str(f.get("end") or "")[:10], "uma": sorted(f.get("uma") or []), "closed": bool(f.get("closed")),
         "clar": [c.get("id") or _h(c.get("text")) for c in f.get("clarifications") or []],
         "yes": prices[0] if prices else None, "fresh": fresh_share(f)}
    if "clarifications" not in f and old:
        s["clar"] = old.get("clar", [])             # the clarification call failed this pass: no change implied
    if s["fresh"] is None and old:
        s["fresh"] = old.get("fresh")
    return s


def new_sentences(old, new):
    """Pure: sentences in `new` that were not in `old` (what an edit added)."""
    split = lambda t: [x.strip() for x in t.replace("\n", ". ").split(". ") if x.strip()]
    seen = set(split(old or ""))
    return [x for x in split(new or "") if x not in seen]


def changes(old, new, f, base_yes):
    """Pure (unit-tested): [(level, text)] alerts between two snapshots. base_yes = Yes price at the last price alert."""
    out = []
    if not old:
        return out
    clar = f.get("clarifications") or []
    added = [c for c in clar if (c.get("id") or _h(c.get("text"))) not in set(old.get("clar") or [])]
    for c in added:
        out.append(("red", f"New clarification posted to the rules: \"{c['text'][:400]}\""))
    if old["rules"] != new["rules"] and new["rules_text"]:
        add = new_sentences(old.get("rules_text"), new["rules_text"])
        out.append(("red", "The rules text was edited." + (f" Added: \"{' '.join(add)[:400]}\"" if add else "")))
    if old["source"] != new["source"] and new["source"]:
        out.append(("amber", f"The resolution source changed to: {new['source'][:200]}"))
    if old["end"] and new["end"] and old["end"] != new["end"]:
        out.append(("amber", f"The end date changed: {old['end']} → {new['end']}"))
    if old["uma"] != new["uma"] and new["uma"]:
        st = " ".join(new["uma"])
        if "disput" in st:
            out.append(("red", "The proposed resolution was DISPUTED on UMA: the outcome goes to a vote."))
        elif "propos" in st:
            out.append(("amber", "A resolution was proposed on UMA. It can be disputed for about 2 hours."))
        elif "resolv" in st:
            out.append(("info", "The market resolved on UMA."))
    if new["yes"] is not None and base_yes is not None and abs(new["yes"] - base_yes) >= PRICE_MOVE:
        out.append(("amber", f"Yes price moved {base_yes * 100:.0f}¢ → {new['yes'] * 100:.0f}¢."))
    if new["fresh"] is not None and new["fresh"] >= FRESH_SHARE and (old.get("fresh") or 0) < FRESH_SHARE:
        out.append(("red", f"New wallets now hold {new['fresh']:.0%} of top-holder shares (was "
                           f"{(old.get('fresh') or 0):.0%}): a pattern seen in insider bets."))
    if new["closed"] and not old["closed"]:
        out.append(("info", "The market is closed. I stopped watching it."))
    return out


class MarketWatches:
    """{"chats": {chat: {ref: {question, added}}}, "snaps": {ref: snapshot + base_yes + holders_at}}."""

    def __init__(self, path="pelluca_market_watch.json", gather=markets.gather):
        self.path, self.gather = path, gather
        self.data = {"chats": {}, "snaps": {}}
        if path and os.path.exists(path):
            try:
                with open(path, encoding="utf-8") as fh:
                    self.data = json.load(fh)
            except ValueError:
                pass

    def save(self):
        if not self.path:                     # in-memory (tests)
            return
        tmp = self.path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(self.data, fh)
        os.replace(tmp, self.path)

    def add(self, chat, ref, f, now):
        w = self.data["chats"].setdefault(str(chat), {})
        if ref not in w and len(w) >= MAX_PER_CHAT:
            return False
        w[ref] = {"question": f.get("question"), "added": now}
        if ref not in self.data["snaps"]:
            s = snapshot(f)
            s.update(base_yes=s["yes"], holders_at=now if f.get("top") else 0)
            self.data["snaps"][ref] = s
        self.save()
        return True

    def remove(self, chat, ref):
        ok = self.data["chats"].get(str(chat), {}).pop(ref, None) is not None
        if ok:
            self._gc()
            self.save()
        return ok

    def of(self, chat):
        return self.data["chats"].get(str(chat), {})

    def refs(self):
        return sorted({r for ws in self.data["chats"].values() for r in ws})

    def _gc(self):
        live = set(self.refs())
        self.data["snaps"] = {r: s for r, s in self.data["snaps"].items() if r in live}

    def step(self, now):
        """One pass over every watched market. Returns [(chat, ref, question, [(level, text)])]."""
        out = []
        for ref in self.refs():
            old = self.data["snaps"].get(ref)
            full = not old or now - old.get("holders_at", 0) >= HOLDERS_EVERY
            try:
                f = self.gather(ref, holders=full, cross=False)
            except Exception as e:
                print("market watch fetch failed:", ref, type(e).__name__, e, flush=True)
                continue
            if not f.get("question"):
                continue
            new = snapshot(f, old)
            base = (old or {}).get("base_yes", new["yes"])
            alerts = changes(old, new, f, base)
            if any("price moved" in t for _, t in alerts):
                base = new["yes"]
            new.update(base_yes=base, holders_at=now if full and f.get("top") else (old or {}).get("holders_at", 0))
            self.data["snaps"][ref] = new
            if alerts:
                for chat, ws in self.data["chats"].items():
                    if ref in ws:
                        out.append((chat, ref, f.get("question"), alerts))
            if new["closed"]:
                for ws in self.data["chats"].values():
                    ws.pop(ref, None)
        self._gc()
        self.save()
        return out
