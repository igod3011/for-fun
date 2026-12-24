"""Pelluca Markets on Kalshi: read-only check of one Kalshi market, and a cross-venue match for Polymarket markets.

What it reads (Kalshi public market-data API, keyless, nothing signed):
  /markets/{ticker}                               one market: title, rules_primary/secondary, bid/ask, volume, status
  /events/{ticker}?with_nested_markets=true       an event and its markets (a kalshi.com link names the event)
  /events?status=open&with_nested_markets=true   the open-events index used to find the same question on Kalshi

The cross-venue match is a word-overlap guess, shown as "possible match" with its title so the user can judge it.
"""
import calendar
import math
import re
import threading
import time
import urllib.parse

from . import markets

API = "https://api.elections.kalshi.com/trade-api/v2"
INDEX_TTL = 3600           # rebuild the open-events index hourly
INDEX_PAGES = 40           # 200 events per page
MATCH_MIN = 0.75           # IDF-weighted share of the Polymarket question's key words found in the Kalshi text
SURE = 0.9                 # a match this strong may close up to FAR_DAYS apart
FAR_DAYS = 450
MATCH_WORDS = 3            # and at least this many shared key words
END_DAYS = 90              # close dates must be within this many days when both are known (venues set long-dated
                           # political markets to close weeks apart: election day vs inauguration)
GAP_FLAG = 0.05            # flag a Yes price gap of 5 cents or more

SYNONYM = {"winner": "win", "wins": "win", "won": "win", "united": "us", "states": "us", "president": "presidential",
           "btc": "bitcoin", "eth": "ethereum", "fed": "fed", "federal": "fed", "reserve": "fed"}
STOP = set("""will the a an of in on at by to for be is are was were and or not with from this that than more less
before after during end between through who what which when does do did has have had its it as into over under any
yes no market resolve resolves question 11:59 pm et utc""".split())


def words(text):
    """Pure (unit-tested): the key words of a question, lowercased, without stop words. Numbers are kept."""
    t = (text or "").lower().replace("’", "'").replace("u.s.", "us").replace("u.s", "us")
    out = set()
    for w in re.findall(r"[a-z0-9$%.']+", t):
        w = w.strip(".'")
        if w.endswith("'s"):
            w = w[:-2]
        w = SYNONYM.get(w, w)
        if len(w) >= 2 and w not in STOP:
            out.add(w)
    return out


def parse_ref(text):
    """Pure (unit-tested): a kalshi.com link -> ticker (upper case) or None. The last path part names the market
    or the event."""
    t = (text or "").strip()
    if "kalshi.com" not in t:
        return None
    path = [p for p in urllib.parse.urlparse(t if "://" in t else "https://" + t).path.split("/") if p]
    if len(path) >= 2 and path[0] in ("markets", "events"):
        tick = path[-1].upper()
        return tick if re.fullmatch(r"[A-Z0-9][A-Z0-9._-]{1,80}", tick) else None
    return None


def is_ref(text):
    return parse_ref(text) is not None


def _d(x):
    return markets._num(x)


def _ts(s):
    try:
        return calendar.timegm(time.strptime(str(s)[:19], "%Y-%m-%dT%H:%M:%S"))
    except (TypeError, ValueError):
        return None


def yes_price(m):
    """Pure: Kalshi market -> (yes price, bid, ask) in dollars. Mid of bid/ask when both exist, else last price."""
    bid, ask, last = _d(m.get("yes_bid_dollars")), _d(m.get("yes_ask_dollars")), _d(m.get("last_price_dollars"))
    bid = bid if bid else None
    ask = ask if ask and ask < 1 else None
    if bid is not None and ask is not None:
        return (bid + ask) / 2, bid, ask
    return last, bid, ask


def market_text(ev, m):
    return " ".join(x for x in (ev.get("title"), m.get("yes_sub_title") or m.get("subtitle"), m.get("title")) if x)


_df_cache = {}


def doc_freq(index):
    """{word: number of index rows containing it}, cached per index list (the index is rebuilt, never mutated)."""
    key = (id(index), len(index))
    if key not in _df_cache:
        df = {}
        for w, *_ in index:
            for x in w:
                df[x] = df.get(x, 0) + 1
        _df_cache.clear()
        _df_cache[key] = df
    return _df_cache[key]


def best_match(question, end, index, min_score=MATCH_MIN, min_words=MATCH_WORDS, end_days=END_DAYS):
    """Pure (unit-tested): the Kalshi market in `index` that best matches a Polymarket question.
    index: [(words, end_ts, event, market)]. Returns (score, event, market) or None.
    Score = IDF-weighted share of the question's key words found in the Kalshi text, so rare words (a name like
    "walz") count far more than common ones ("2028", "presidential"). Close dates must be within end_days, or within
    FAR_DAYS when the score is at least SURE (venues close long-dated markets months apart)."""
    q = words(question)
    if len(q) < min_words:
        return None
    df, n = doc_freq(index), len(index) + 1
    idf = {x: math.log(n / (1 + df.get(x, 0))) + 1 for x in q}
    total = sum(idf.values())
    end_ts = _ts(end) if end else None
    best = None
    for w, kend, ev, m in index:
        shared = q & w
        if len(shared) < min_words:
            continue
        score = sum(idf[x] for x in shared) / total
        if score < min_score:
            continue
        if end_ts and kend and end_days is not None:
            window = FAR_DAYS if score >= SURE else end_days
            if abs(end_ts - kend) > window * 86400:
                continue
        score -= 0.005 * len(w - q)                       # prefer the tighter Kalshi title among equal overlaps
        if best is None or score > best[0]:
            best = (score, ev, m)
    return best


class Index:
    """Open Kalshi events, refreshed in the background. `get()` never blocks: [] until the first build is done."""

    def __init__(self, get=markets._get, clock=time.time):
        self.fetch, self.clock = get, clock
        self.rows, self.built, self.building = [], 0, False
        self.auto = False                     # the bot and the web server turn this on; tests and the CLI do not
        self.lock = threading.Lock()

    def build(self):
        rows, cursor = [], ""
        for _ in range(INDEX_PAGES):
            url = f"{API}/events?status=open&with_nested_markets=true&limit=200" + \
                  (f"&cursor={urllib.parse.quote(cursor)}" if cursor else "")
            page = self.fetch(url)
            for ev in page.get("events") or []:
                for m in ev.get("markets") or []:
                    if m.get("status") not in (None, "active", "open"):
                        continue
                    keep = {k: m.get(k) for k in ("ticker", "event_ticker", "title", "yes_sub_title", "subtitle",
                                                  "yes_bid_dollars", "yes_ask_dollars", "last_price_dollars")}
                    e = {"title": ev.get("title"), "series_ticker": ev.get("series_ticker")}
                    rows.append((words(market_text(e, keep)), _ts(m.get("close_time")), e, keep))
            cursor = page.get("cursor") or ""
            if not cursor:
                break
        return rows

    def refresh(self):
        try:
            rows = self.build()
            with self.lock:
                self.rows, self.built = rows, self.clock()
        except Exception as e:
            print("kalshi index failed:", type(e).__name__, e, flush=True)
            with self.lock:
                self.built = self.clock() - INDEX_TTL + 300       # retry in 5 minutes
        finally:
            self.building = False

    def get(self):
        with self.lock:
            stale = self.clock() - self.built > INDEX_TTL
            if stale and self.auto and not self.building:
                self.building = True
                threading.Thread(target=self.refresh, daemon=True).start()
            return self.rows


INDEX = Index()


def cross_venue(f, index=None, get=markets._get):
    """Kalshi match for Polymarket facts `f` (binary Yes/No only): dict or None. The index is up to an hour old, so
    the matched market's price is re-read live (one call); the index price is the fallback."""
    outs = [str(o).lower() for o in f.get("outcomes") or []]
    if outs[:2] != ["yes", "no"] or not f.get("prices") or f["prices"][0] is None:
        return None
    hit = best_match(f.get("question"), f.get("end"), INDEX.get() if index is None else index)
    if not hit:
        return None
    _, ev, m = hit
    live = (markets._safe(lambda: get(f"{API}/markets/{m.get('ticker')}")) or {}).get("market")
    price, bid, ask = yes_price(live or m)
    if price is None:
        return None
    return {"ticker": m.get("ticker"), "title": market_text(ev, m)[:160], "score": round(hit[0], 2), "yes": price, "bid": bid, "ask": ask,
            "gap": f["prices"][0] - price,
            "url": "https://kalshi.com/markets/" + str(ev.get("series_ticker") or m.get("event_ticker") or "").lower()}


def gather(text, get=markets._get, now=None):
    """Facts for one Kalshi market in the same shape as markets.gather, so markets.assess/render work on it."""
    now = now or time.time()
    tick = parse_ref(text)
    f = {"ref": text, "checked_at": now, "venue": "kalshi"}
    if not tick:
        return f
    m = (markets._safe(lambda: get(f"{API}/markets/{tick}")) or {}).get("market")
    if not m:
        ev = (markets._safe(lambda: get(f"{API}/events/{tick}?with_nested_markets=true")) or {})
        ms = (ev.get("event") or {}).get("markets") or ev.get("markets") or []
        ms = [x for x in ms if x.get("status") in (None, "active", "open")] or ms
        if len(ms) == 1:
            m = ms[0]
        else:
            ms.sort(key=lambda x: _d(x.get("volume_fp")) or 0, reverse=True)
            f["choices"] = [{"slug": "https://kalshi.com/markets/" + str(x.get("ticker")).lower(),
                             "question": x.get("yes_sub_title") or x.get("title"), "volume": _d(x.get("volume_fp"))}
                            for x in ms[:8]]
            return f
    price, bid, ask = yes_price(m)
    status = m.get("status") or ""
    f.update(question=m.get("title") or m.get("yes_sub_title"), slug=m.get("ticker"),
             rules="\n".join(x for x in (m.get("rules_primary"), m.get("rules_secondary")) if x),
             source="Kalshi (CFTC-regulated exchange; rules_primary)", end=m.get("close_time"),
             closed=status in ("closed", "settled", "finalized", "determined"), volume=_d(m.get("volume_fp")),
             outcomes=["Yes", "No"], prices=[price, (1 - price) if price is not None else None],
             best_bid=bid, best_ask=ask, uma=[], updated=m.get("updated_time"))
    return f
