"""Recent rugs: tokens that Pelluca checked while their pool was alive and that collapsed afterwards.

Every /check (bot and website) appends one line to an inbox file (record()). The website process runs the
Tracker: it reads new inbox lines, then every POLL_S seconds reads the SOL of every tracked pool in batches of
100 (getMultipleAccounts, free public RPC) and marks a rug when the pool's SOL falls under DEAD_SOL or below
RUG_FRAC of the highest value seen since the first check.

No look-ahead: the verdict shown next to a rug is the one Pelluca gave at the FIRST check, when the pool still
held at least DEAD_SOL. Only tokens someone checked are covered, so this is a sample of what users looked at,
not of the whole market; the page says so.
"""
import json
import os
import threading
import time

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


def entry_from_facts(f, now=None):
    """Pure (unit-tested): the inbox line for one check, or None when the pool is not alive or not readable."""
    if not f or not f.get("pool") or not f.get("sol_acc") or (f.get("pool_sol") or 0) < DEAD_SOL:
        return None
    flags, verdict = check.assess(f)
    return {"mint": f["mint"], "name": (f.get("dex") or {}).get("name"), "pool": f["pool"], "sol_acc": f["sol_acc"],
            "sol": f["pool_sol"], "verdict": verdict, "reds": [t for lvl, t in flags if lvl == "red"][:3],
            "t": now or f.get("checked_at") or time.time()}


_lock = threading.Lock()


def record(f, path=INBOX):
    """Append a check to the inbox (called by the bot and the website after every check). Never raises."""
    e = entry_from_facts(f)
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
                                "peak": e["sol"], "last_sol": e["sol"], "last_t": e["t"], "rug_t": None}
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
                          "peak_sol": w["peak"], "sol_now": w["last_sol"],
                          "minutes_to_rug": round((w["rug_t"] - w["first_t"]) / 60)} for m, w in rugs[:limit]],
                "stats": {"tracked": len(items), "rugs_7d": len(week), "flagged_high_risk_7d": flagged,
                          "window_h": hours, "track_h": TRACK_H}}
