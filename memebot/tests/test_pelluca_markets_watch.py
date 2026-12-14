"""Pelluca Markets M2-M3: clarifications, market /watch alerts, Kalshi check and cross-venue match."""
import os
import tempfile
import unittest

from memebot.bot.telegram import Telegram
from memebot.pelluca import kalshi, market_watch, markets, web
from memebot.pelluca.bot import PellucaBot
from memebot.pelluca.watch import Watches
from memebot.tests.test_pelluca_markets import MARKET, fake_get

CLAR = [{"id": 7, "content": "Announcements made after the end date will not count.", "state": "success",
         "showInFrontend": True, "txTimestamp": "2026-06-01T10:00:00Z"},
        {"id": 8, "content": "draft", "state": "pending"}]

KMARKET = {"ticker": "KXSTRATEGY-26MAY", "event_ticker": "KXSTRATEGY", "title": "Will MicroStrategy sell Bitcoin by May 31?",
           "status": "active", "yes_bid_dollars": "0.6000", "yes_ask_dollars": "0.6400", "last_price_dollars": "0.62",
           "volume_fp": "12000", "close_time": "2026-05-31T23:59:00Z",
           "rules_primary": "If MicroStrategy announces a sale of Bitcoin before May 31, 2026, resolves Yes.",
           "rules_secondary": ""}


def get_with(market, clar=CLAR, kal=None):
    def get(url):
        if "/market-clarifications?market_id=42" in url:
            return clar
        if "kalshi.com" in url:
            if "/markets/KXSTRATEGY-26MAY" in url:
                return {"market": kal or KMARKET}
            if "/events/KXFED" in url:
                return {"event": {"markets": [dict(KMARKET, ticker="KXFED-A", yes_sub_title="Cut", volume_fp="5"),
                                              dict(KMARKET, ticker="KXFED-B", yes_sub_title="Hold", volume_fp="50")]}}
            raise OSError("404")
        if "/markets?slug=microstrategy" in url:
            return [market]
        return fake_get(url)
    return get


class ClarificationTest(unittest.TestCase):
    def test_posted_clarification_is_red(self):
        m = dict(MARKET, id=42)
        f = markets.gather("microstrategy-sells-btc-may-31", get=get_with(m), now=1e9, cross=False)
        self.assertEqual([c["id"] for c in f["clarifications"]], [7])          # pending one ignored
        flags, verdict = markets.assess(f)
        self.assertTrue(any(lvl == "red" and "1 clarification" in t and "2026-06-01" in t for lvl, t in flags))
        self.assertEqual(verdict, "HIGH RULE RISK")
        self.assertEqual(markets.report_json(f)["clarifications"][0]["id"], 7)


class KalshiTest(unittest.TestCase):
    def test_parse_ref(self):
        self.assertEqual(kalshi.parse_ref("https://kalshi.com/markets/kxfed/fed-decision/kxfed-26dec"), "KXFED-26DEC")
        self.assertIsNone(kalshi.parse_ref("https://polymarket.com/event/x"))
        self.assertTrue(markets.any_ref("kalshi.com/markets/kxfed"))
        self.assertTrue(markets.any_ref("https://polymarket.com/event/x"))

    def test_words_normalize(self):
        self.assertEqual(kalshi.words("2028 U.S. Presidential Election winner?"), {"2028", "us", "presidential", "election", "win"})

    def test_words(self):
        self.assertEqual(kalshi.words("Will the Fed cut rates in December 2026?"), {"fed", "cut", "rates", "december", "2026"})

    def test_gather_market(self):
        f = markets.gather("https://kalshi.com/markets/kxstrategy/x/kxstrategy-26may", get=get_with(MARKET), now=1e9)
        self.assertEqual(f["venue"], "kalshi")
        self.assertAlmostEqual(f["prices"][0], 0.62)
        self.assertEqual((f["best_bid"], f["best_ask"]), (0.60, 0.64))
        flags, _ = markets.assess(f)
        texts = " ".join(t for _, t in flags)
        self.assertIn("announcement", texts)
        self.assertNotIn("No resolution source", texts)
        self.assertIn("Kalshi public API", markets.render(f, html=False))

    def test_gather_event_lists_choices(self):
        f = markets.gather("https://kalshi.com/markets/kxfed/fed/kxfed", get=get_with(MARKET), now=1e9)
        self.assertEqual([c["question"] for c in f["choices"]], ["Hold", "Cut"])
        self.assertIn("/market https://kalshi.com/markets/kxfed-b", markets.render(f, html=False))

    def test_best_match_and_gap(self):
        ev = {"title": "MicroStrategy sells Bitcoin by May 31, 2026?", "series_ticker": "KXSTRATEGY"}
        other = ({"title": "Fed decision December"}, dict(KMARKET, ticker="KXFED", close_time="2026-12-10T00:00:00Z"))
        index = [(kalshi.words(kalshi.market_text(ev, KMARKET)), kalshi._ts(KMARKET["close_time"]), ev, KMARKET),
                 (kalshi.words("Fed decision December"), kalshi._ts("2026-12-10T00:00:00Z"), other[0], other[1])]
        f = {"question": "MicroStrategy sells Bitcoin by May 31?", "end": "2026-05-31T23:59:00Z",
             "outcomes": ["Yes", "No"], "prices": [0.81, 0.19]}
        k = kalshi.cross_venue(f, index=index, get=NOGET)
        self.assertEqual(k["ticker"], "KXSTRATEGY-26MAY")
        self.assertAlmostEqual(k["gap"], 0.19)
        self.assertEqual(k["url"], "https://kalshi.com/markets/kxstrategy")
        f["kalshi"], f["question"] = k, "MicroStrategy sells Bitcoin by May 31?"
        flags, _ = markets.assess(dict(f, rules="", source="x"))
        self.assertTrue(any(lvl == "amber" and "19-cent gap" in t for lvl, t in flags))
        # far-away close date or a different question: no match
        self.assertIsNone(kalshi.cross_venue(dict(f, end="2028-05-31T00:00:00Z"), index=index, get=NOGET))
        self.assertIsNone(kalshi.cross_venue(dict(f, question="Will Arsenal win the league?"), index=index, get=NOGET))
        self.assertIsNone(kalshi.cross_venue(dict(f, outcomes=["Arsenal", "Chelsea"]), index=index, get=NOGET))

    def test_rare_name_beats_common_words(self):
        """VPS 14/12: 'Tim Walz win 2028' matched 'Tim Scott first to declare for 2028 presidential election'."""
        def row(title, sub, tick, close):
            ev, m = {"title": title, "series_ticker": tick.split("-")[0]}, {"ticker": tick, "yes_sub_title": sub,
                                                                             "last_price_dollars": "0.01"}
            return kalshi.words(kalshi.market_text(ev, m)), kalshi._ts(close), ev, m
        index = [row("2028 U.S. Presidential Election winner?", "Tim Walz", "KXPRESPERSON-28-TWAL", "2029-01-20T15:00:00Z"),
                 row("Who will be the first Republican to announce a presidential run?",
                     "Will Tim Scott be first to declare for 2028 United States presidential election", "KXDECL-TSCO",
                     "2028-11-07T00:00:00Z")]
        index += [row(f"2028 U.S. Presidential Election winner?", f"Person {i}", f"KXPRES-{i}", "2029-01-20T15:00:00Z")
                  for i in range(30)]
        hit = kalshi.best_match("Will Tim Walz win the 2028 US Presidential Election?", "2028-11-08T00:00:00Z", index)
        self.assertEqual(hit[2]["ticker"], "KXPRESPERSON-28-TWAL")
        self.assertIsNone(kalshi.best_match("Will Gavin Newsom win the 2028 US Presidential Election?",
                                            "2028-11-08T00:00:00Z", index))

    def test_index_does_not_fetch_unless_enabled(self):
        idx = kalshi.Index(get=lambda u: (_ for _ in ()).throw(AssertionError(u)))
        self.assertEqual(idx.get(), [])
        idx2 = kalshi.Index(get=lambda u: {"events": [{"title": "Fed cut December", "markets": [KMARKET]}], "cursor": ""})
        idx2.refresh()
        self.assertEqual(len(idx2.rows), 1)


NOGET = lambda u: {}


def facts(rules="Resolves Yes if X.", clar=(), uma=(), yes=0.5, closed=False, top=None, end="2026-12-31"):
    f = {"question": "Will X happen?", "slug": "will-x", "rules": rules, "source": "https://x.com", "end": end,
         "uma": list(uma), "closed": closed, "outcomes": ["Yes", "No"], "prices": [yes, 1 - yes],
         "clarifications": [{"id": i, "text": f"clarification {i}"} for i in clar]}
    if top is not None:
        f["top"], f["holders_total"] = top, sum(r["amount"] for r in top)
    return f


OLD_HOLDERS = [{"amount": 100, "markets_traded": 300}, {"amount": 10, "markets_traded": 1}]
NEW_HOLDERS = [{"amount": 100, "markets_traded": 300}, {"amount": 80, "markets_traded": 1}]


class ChangesTest(unittest.TestCase):
    def alerts(self, old_f, new_f, base=None):
        old = market_watch.snapshot(old_f)
        new = market_watch.snapshot(new_f, old)
        return market_watch.changes(old, new, new_f, old["yes"] if base is None else base)

    def test_no_change(self):
        self.assertEqual(self.alerts(facts(), facts()), [])

    def test_clarification_and_rule_edit(self):
        a = self.alerts(facts(), facts(clar=[1]))
        self.assertEqual(a, [("red", 'New clarification posted to the rules: "clarification 1"')])
        a = self.alerts(facts(), facts(rules="Resolves Yes if X. Announcements after the end date do not count."))
        self.assertEqual(a[0][0], "red")
        self.assertIn("Announcements after the end date do not count", a[0][1])

    def test_uma_price_holders_close(self):
        self.assertIn("proposed", self.alerts(facts(), facts(uma=["proposed"]))[0][1])
        self.assertIn("DISPUTED", self.alerts(facts(uma=["proposed"]), facts(uma=["proposed", "disputed"]))[0][1])
        self.assertEqual(self.alerts(facts(yes=0.5), facts(yes=0.6)), [])
        self.assertIn("50¢ → 70¢", self.alerts(facts(yes=0.5), facts(yes=0.7))[0][1])
        a = self.alerts(facts(top=OLD_HOLDERS), facts(top=NEW_HOLDERS))
        self.assertTrue(a and a[0][0] == "red" and "44%" in a[0][1])
        self.assertIn("closed", self.alerts(facts(), facts(closed=True))[0][1])
        self.assertIn("end date changed", self.alerts(facts(), facts(end="2027-01-31"))[0][1])

    def test_missing_parts_imply_no_change(self):
        f = facts(clar=[1], top=NEW_HOLDERS)
        g = facts()
        del g["clarifications"]                                    # the clarification call failed this pass
        self.assertEqual(self.alerts(f, g), [])


class StepTest(unittest.TestCase):
    def test_step_sends_once_and_rebases_price(self):
        state = {"f": facts(yes=0.5)}
        mw = market_watch.MarketWatches(None, gather=lambda ref, holders=True, cross=True: state["f"])
        self.assertTrue(mw.add(1, "will-x", state["f"], now=0))
        self.assertTrue(mw.add(2, "will-x", state["f"], now=0))
        self.assertEqual(mw.step(now=100), [])
        state["f"] = facts(yes=0.7)
        out = mw.step(now=200)
        self.assertEqual(sorted(c for c, *_ in out), ["1", "2"])
        self.assertEqual(mw.step(now=300), [])                    # same price: the baseline moved, no repeat
        state["f"] = facts(yes=0.7, closed=True)
        self.assertEqual(len(mw.step(now=400)), 2)
        self.assertEqual(mw.refs(), [])

    def test_limit_and_persist(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "mw.json")
            mw = market_watch.MarketWatches(p, gather=None)
            for i in range(market_watch.MAX_PER_CHAT):
                self.assertTrue(mw.add(1, f"m{i}", facts(), now=0))
            self.assertFalse(mw.add(1, "extra", facts(), now=0))
            self.assertEqual(len(market_watch.MarketWatches(p).of(1)), market_watch.MAX_PER_CHAT)
            self.assertTrue(mw.remove(1, "m0"))
            self.assertNotIn("m0", mw.data["snaps"])


class BotWatchTest(unittest.TestCase):
    def test_watch_unwatch_market(self):
        with tempfile.TemporaryDirectory() as d:
            tg = Telegram("t", transport=lambda m, p: {"result": []})
            sent = []
            tg.send_to = lambda chat, text, html=True: sent.append((chat, text))
            m = dict(MARKET, id=42)
            gather = lambda q, **kw: markets.gather(q, get=get_with(m, clar=[]), now=1e9, cross=False)
            mw = market_watch.MarketWatches(os.path.join(d, "mw.json"), gather=gather)
            bot = PellucaBot(tg, Watches(os.path.join(d, "w.json")), market_gather=gather, mwatch=mw)
            link = "https://polymarket.com/event/x/microstrategy-sells-btc-may-31"
            self.assertTrue(bot.is_lookup("/watch " + link))
            r = bot.handle(1, "/watch " + link)
            self.assertIn("Watching this market", r)
            self.assertIn("microstrategy-sells-btc-may-31", bot.handle(1, "/list"))
            self.assertEqual(bot.market_pass(), 0)
            mw.gather = lambda q, **kw: markets.gather(q, get=get_with(m), now=1e9, cross=False)
            self.assertEqual(bot.market_pass(), 1)
            self.assertIn("New clarification", sent[-1][1])
            self.assertIn("/market microstrategy-sells-btc-may-31", sent[-1][1])
            self.assertIn("Stopped watching", bot.handle(1, "/unwatch " + link))
            self.assertIn("not watching anything", bot.handle(1, "/list"))
            self.assertIn("/watch <market link>", bot.handle(1, "/help").replace("&lt;", "<").replace("&gt;", ">"))

    def test_web_accepts_kalshi(self):
        app = web.App(market_gather=lambda q: markets.gather(q, get=get_with(MARKET), now=1e9))
        status, obj = app.api_market("https://kalshi.com/markets/kxstrategy/x/kxstrategy-26may", "1.1.1.1")
        self.assertEqual((status, obj["venue"]), (200, "kalshi"))


if __name__ == "__main__":
    unittest.main()
