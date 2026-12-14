import json
import os
import tempfile
import unittest

from memebot.bot.telegram import Telegram
from memebot.pelluca import markets, web
from memebot.pelluca.bot import PellucaBot
from memebot.pelluca.watch import Watches

STRATEGY_RULES = ("This market will resolve to \"Yes\" if MicroStrategy announces that it has sold any Bitcoin "
                  "between May 1 and May 31, 2026, 11:59 PM ET. Otherwise, this market will resolve to \"No\". "
                  "The resolution source will be official information from MicroStrategy or a consensus of credible "
                  "reporting. Clarification (June 1, 2026): announcements made after the end date will not count.")

MARKET = {"question": "MicroStrategy sells Bitcoin by May 31?", "slug": "microstrategy-sells-btc-may-31",
          "conditionId": "0xabc", "description": STRATEGY_RULES, "resolutionSource": "", "endDate": "2026-05-31T23:59:00Z",
          "closed": False, "active": True, "volume": "175200000", "liquidity": "90000",
          "outcomes": "[\"Yes\", \"No\"]", "outcomePrices": "[\"0.81\", \"0.19\"]", "clobTokenIds": "[\"111\", \"222\"]",
          "umaResolutionStatuses": "[\"proposed\"]"}

BOOK = {"bids": [{"price": "0.78", "size": "500"}, {"price": "0.80", "size": "300"}],
        "asks": [{"price": "0.84", "size": "100"}, {"price": "0.82", "size": "200"}, {"price": "0.90", "size": "5000"}]}

HOLDERS = [{"token": "111", "holders": [{"proxyWallet": "0xnew", "amount": 9000, "outcomeIndex": 0},
                                        {"proxyWallet": "0xold", "amount": 3000, "outcomeIndex": 0}]},
           {"token": "222", "holders": [{"proxyWallet": "0xno", "amount": 8000, "outcomeIndex": 1}]}]


def fake_get(url):
    if "/markets?slug=microstrategy" in url:
        return [MARKET]
    if "/markets?slug=" in url:
        return []
    if "/events?slug=us-election" in url:
        return [{"markets": [{"slug": "a", "question": "A?", "volume": "10", "outcomePrices": "[\"0.6\", \"0.4\"]"},
                             {"slug": "c", "question": "C?", "volume": "50"},
                             {"slug": "b", "question": "B?", "volume": "99", "outcomePrices": "[\"0.02\", \"0.98\"]"}]}]
    if "/events?slug=" in url:
        return []
    if "/book?token_id=111" in url:
        return BOOK
    if "/holders?market=0xabc" in url:
        return HOLDERS
    if "/traded?user=0xnew" in url:
        return {"user": "0xnew", "traded": 1}
    if "/traded?user=" in url:
        return {"traded": 250}
    raise AssertionError(url)


class ParseTest(unittest.TestCase):
    def test_refs(self):
        self.assertEqual(markets.parse_ref("https://polymarket.com/event/us-election/who-wins"), ("us-election", "who-wins"))
        self.assertEqual(markets.parse_ref("polymarket.com/event/us-election"), ("us-election", None))
        self.assertEqual(markets.parse_ref("https://polymarket.com/market/abc-def?tid=1"), (None, "abc-def"))
        self.assertEqual(markets.parse_ref("abc-def-2026"), (None, "abc-def-2026"))
        self.assertEqual(markets.parse_ref("Hello World"), (None, None))
        self.assertFalse(markets.is_ref("https://example.com/event/x"))

    def test_cents(self):
        self.assertEqual([markets.cents(p) for p in (0.001, 0.81, 0.999, 0.5)], ["0.1¢", "81¢", "99.9¢", "50¢"])

    def test_book_cost(self):
        bids, asks = markets.parse_book(BOOK)
        self.assertEqual(max(p for p, _ in bids), 0.80)
        avg, filled = markets.book_cost(asks, 100)
        self.assertAlmostEqual(avg, 0.82)
        self.assertAlmostEqual(filled, 1.0)
        avg, filled = markets.book_cost([(0.5, 10)], 100)                  # only $5 for sale
        self.assertAlmostEqual(filled, 0.05)
        self.assertEqual(markets.book_cost([], 100), (None, 0.0))

    def test_rules_flags_catch_strategy_case(self):
        flags = markets.rules_flags(STRATEGY_RULES)
        whys = " ".join(w for _, w, _ in flags)
        self.assertIn("announcement", whys)
        self.assertIn("credible reporting", whys)
        self.assertIn("clarified", whys)
        self.assertTrue(any(lvl == "red" and "deadline" in w for lvl, w, _ in flags))
        self.assertEqual(markets.rules_flags("Resolves Yes if the home team scores more goals."), [])


class GatherTest(unittest.TestCase):
    def test_full(self):
        f = markets.gather("https://polymarket.com/event/x/microstrategy-sells-btc-may-31", get=fake_get, now=1e9)
        self.assertEqual((f["best_bid"], f["best_ask"]), (0.80, 0.82))
        self.assertEqual(f["outcomes"], ["Yes", "No"])
        self.assertEqual(f["top"][0]["markets_traded"], 1)
        flags, verdict = markets.assess(f)
        self.assertEqual(verdict, "HIGH RULE RISK")
        texts = " ".join(t for _, t in flags)
        self.assertIn("proposed on UMA", texts)
        self.assertIn("No resolution source", texts)
        self.assertIn("new wallets", texts)
        text = markets.render(f, html=False)
        self.assertIn("Yes 81¢", text)
        self.assertIn("$100 fills at ~82.0¢", text)
        j = markets.report_json(f)
        self.assertTrue(j["found"])
        json.dumps(j)

    def test_event_with_choices(self):
        f = markets.gather("https://polymarket.com/event/us-election", get=fake_get)
        self.assertEqual([c["slug"] for c in f["choices"]], ["a", "b", "c"])          # leaders (Yes price) first
        self.assertIn("A? (60¢)", markets.render(f, html=False))
        self.assertIn("/market b", markets.render(f, html=False))

    def test_not_found(self):
        f = markets.gather("nothing-here", get=fake_get)
        self.assertIn("not found", markets.render(f, html=False))
        self.assertFalse(markets.report_json(f)["found"])

    def test_clean_market(self):
        m = dict(MARKET, description="Resolves Yes if Team A wins the match.", resolutionSource="https://espn.com",
                 umaResolutionStatuses="[]")
        f = markets.gather("microstrategy-x", get=lambda u: [m] if "/markets?slug=" in u else
                           {"bids": [{"price": "0.5", "size": "99999"}], "asks": [{"price": "0.51", "size": "99999"}]}
                           if "/book" in u else [] if "/holders" in u else {})
        self.assertEqual(markets.assess(f)[1], "NO MAJOR FLAGS FOUND")


class BotWebTest(unittest.TestCase):
    def test_bot_market(self):
        with tempfile.TemporaryDirectory() as d:
            tg = Telegram("t", transport=lambda m, p: {"result": []})
            bot = PellucaBot(tg, Watches(os.path.join(d, "w.json")),
                             market_gather=lambda q: markets.gather(q, get=fake_get, now=1e9))
            self.assertIn("HIGH RULE RISK", bot.handle(1, "/market https://polymarket.com/event/x/microstrategy-sells-btc-may-31"))
            self.assertIn("Send it like this: /market", bot.handle(1, "/market"))
            self.assertTrue(bot.is_lookup("/market https://polymarket.com/event/x"))
            self.assertIn("/market", bot.handle(1, "/help"))

    def test_web_market(self):
        app = web.App(market_gather=lambda q: markets.gather(q, get=fake_get, now=1e9))
        status, obj = app.api_market("https://polymarket.com/event/x/microstrategy-sells-btc-may-31", "1.1.1.1")
        self.assertEqual((status, obj["verdict"]), (200, "HIGH RULE RISK"))
        self.assertEqual(app.api_market("not a link", "1.1.1.1")[0], 400)
        self.assertIn("/markets", web.PAGES)
        self.assertIsNotNone(web.static_path("markets.js"))


if __name__ == "__main__":
    unittest.main()
