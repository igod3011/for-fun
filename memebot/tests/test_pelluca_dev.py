import base64
import json
import os
import tempfile
import unittest

from memebot.bot.telegram import Telegram
from memebot.pelluca import chain, dev, track, web
from memebot.pelluca.bot import PellucaBot
from memebot.pelluca.watch import Watches

MINT = "FueqbowLWcC41r91CTwTKbKGRTEEVZesG8EY9Zzepump"
CREATOR = "CTvqb17ittdjYbrCcpczAQSiwN6hdg32HwbojX5VR7j7"
OTHER = "2cMcMEX3Eqo86tUrVe5dgHp5GZNwqQ6crqm22UeZpump"


def curve_bytes(creator=CREATOR, complete=True, real_sol=85.0):
    raw = bytearray(chain.BC_DISC + b"\0" * 143)
    raw[32:40] = int(real_sol * 1e9).to_bytes(8, "little")
    raw[48] = 1 if complete else 0
    raw[49:81] = chain.b58decode(creator)
    return bytes(raw)


class PdaTest(unittest.TestCase):
    def test_real_pumpswap_pool(self):
        # canonical pool of a real graduated token (cohort.jsonl, 11/2026): pool authority PDA, then pool PDA
        auth = chain.find_pda([b"pool-authority", chain.b58decode(MINT)], chain.PUMPFUN)[0]
        pool = chain.find_pda([b"pool", (0).to_bytes(2, "little"), chain.b58decode(auth), chain.b58decode(MINT),
                               chain.b58decode(chain.WSOL)], chain.PUMPSWAP)[0]
        self.assertEqual(pool, "2eGdnywptYCxRWg1nt1Mg12mJoh8ekvHsULuPDJsLuNN")

    def test_b58_roundtrip(self):
        self.assertEqual(chain.b58(chain.b58decode(MINT)), MINT)
        self.assertEqual(chain.b58(chain.b58decode(chain.NULL)), chain.NULL)

    def test_parse_curve(self):
        c = chain.parse_bonding_curve(curve_bytes())
        self.assertEqual((c["creator"], c["complete"]), (CREATOR, True))
        self.assertAlmostEqual(c["real_sol"], 85.0)
        self.assertIsNone(chain.parse_bonding_curve(b"\0" * 150))          # wrong discriminator
        self.assertIsNone(chain.parse_bonding_curve(chain.BC_DISC + b"\0" * 10))

    def test_pump_launches_filters(self):
        seen = {}

        def call(method, params):
            seen["cfg"] = params[1]
            return [{"account": {"data": [base64.b64encode(b"\1").decode()]}},
                    {"account": {"data": [base64.b64encode(b"\0").decode()]}}]
        self.assertEqual(chain.pump_launches(CREATOR, _call=call), [True, False])
        f = seen["cfg"]["filters"]
        self.assertEqual(f[1]["memcmp"], {"offset": 49, "bytes": CREATOR})
        self.assertEqual(seen["cfg"]["dataSlice"], {"offset": 48, "length": 1})


def dev_facts(**kw):
    d = {"mint": MINT, "checked_at": 1e9, "creator": CREATOR, "source": "pump.fun", "graduated": True,
         "launches": 2, "launches_graduated": 1, "launches_capped": False, "tx_count": 1000, "first_tx": None,
         "sol": 3.2, "hold_pct": 0.0, "factory": False, "others": [], "others_read": 0, "others_drained": 0}
    d.update(kw)
    return d


class DevAssessTest(unittest.TestCase):
    def test_clean(self):
        flags, v = dev.assess(dev_facts())
        self.assertEqual(v, "NO RED FLAGS ON THIS CREATOR")

    def test_serial_rugger(self):
        others = [{"mint": OTHER, "sol": 0.1, "name": "A"}] * 4 + [{"mint": OTHER, "sol": 60.0, "name": "B"}]
        flags, v = dev.assess(dev_facts(others=others, others_read=5, others_drained=4))
        self.assertEqual(v, "HIGH RISK CREATOR")
        self.assertIn("4 of the creator's 5", flags[0][1])

    def test_launch_farm_and_fresh(self):
        flags, v = dev.assess(dev_facts(launches=45, launches_graduated=1, tx_count=80, first_tx=1e9 - 3 * 3600))
        self.assertEqual(v, "HIGH RISK CREATOR")
        texts = " ".join(t for _, t in flags)
        self.assertIn("launched 45 tokens", texts)
        self.assertIn("Fresh wallet", texts)

    def test_amber_only(self):
        flags, v = dev.assess(dev_facts(hold_pct=0.12))
        self.assertEqual(v, "CAUTION")

    def test_no_creator(self):
        self.assertEqual(dev.assess({"mint": MINT, "checked_at": 1e9, "creator": None})[1], "UNKNOWN")
        self.assertIn("pump.fun", dev.render({"mint": MINT, "checked_at": 1e9, "creator": None}, html=False))


class DevGatherTest(unittest.TestCase):
    def test_gather_end_to_end(self):
        pool_row = base64.b64encode(chain.b58decode(OTHER) + b"\0" * 96 + chain.b58decode(CREATOR)).decode()

        def call(method, params):
            if method == "getAccountInfo":
                return {"value": {"data": [base64.b64encode(curve_bytes()).decode(), "base64"]}}
            if method == "getProgramAccounts" and params[0] == chain.PUMPFUN:
                return [{"account": {"data": [base64.b64encode(b"\0").decode()]}}] * 30
            if method == "getProgramAccounts":
                return [{"pubkey": "POOL2", "account": {"data": [pool_row]}}]
            if method == "getSignaturesForAddress":
                return [{"blockTime": 1e9 - 7200}] * 12
            if method == "getBalance":
                return {"value": 2_500_000_000}
            if method == "getTokenAccountsByOwner":
                return {"value": []}
            if method == "getTokenSupply":
                return {"value": {"uiAmount": 1e9, "amount": "1"}}
            if method == "getMultipleAccounts":
                return {"value": [{"data": {"parsed": {"info": {"tokenAmount": {"uiAmount": 0.4}}}}}]}
            raise AssertionError(method)
        d = dev.gather(MINT, _call=call, names=lambda ms: {OTHER: "LEO"}, now=1e9)
        self.assertEqual((d["creator"], d["launches"], d["tx_count"], d["sol"]), (CREATOR, 30, 12, 2.5))
        self.assertEqual(d["others"][0]["name"], "LEO")
        self.assertEqual(d["others_drained"], 1)
        text = dev.render(d, html=False)
        self.assertIn("HIGH RISK CREATOR", text)
        self.assertIn("LEO 0.4 SOL (drained)", text)
        self.assertIn("first transaction 2 h ago", text)

    def test_plain_text_not_escaped(self):
        text = dev.render(dev_facts(launches=1), html=False)
        self.assertIn("wallet's only pump.fun launch", text)
        self.assertIn("wallet&#x27;s", dev.render(dev_facts(launches=1), html=True))


def check_facts(**kw):
    f = {"mint": MINT, "checked_at": 1000.0, "pool": "P", "sol_acc": "S1", "pool_sol": 80.0, "pool_tok": 2e8,
         "virt": 42.0, "lp_live": 0.6, "mint_auth": None, "freeze_auth": None, "top10": 0.3, "top1": 0.05,
         "dev_pct": 0.0, "history": {"n": 0, "drained": 0, "factory": False}, "dex": {"name": "LEO"}}
    f.update(kw)
    return f


class TrackTest(unittest.TestCase):
    def test_entry(self):
        e = track.entry_from_facts(check_facts())
        self.assertEqual((e["verdict"], e["sol_acc"]), ("HIGH RISK", "S1"))
        self.assertIn("LP tokens", e["reds"][0])
        self.assertIsNone(track.entry_from_facts(check_facts(pool_sol=2.0)))       # already dead: not a "before"
        self.assertIsNone(track.entry_from_facts(check_facts(pool_sol=None)))
        self.assertIsNone(track.entry_from_facts(check_facts(pool=None)))

    def test_is_rug(self):
        self.assertTrue(track.is_rug(4.0, 80))
        self.assertTrue(track.is_rug(8.0, 85))
        self.assertFalse(track.is_rug(60.0, 85))

    def test_flow(self):
        with tempfile.TemporaryDirectory() as d:
            inbox, state = os.path.join(d, "seen.jsonl"), os.path.join(d, "track.json")
            self.assertTrue(track.record(check_facts(), path=inbox))
            track.record(check_facts(lp_live=0.0, pool_sol=90.0), path=inbox)      # later check: ignored
            track.record(check_facts(mint=OTHER, sol_acc="S2", lp_live=0.0), path=inbox)
            with open(inbox, "a") as fh:
                fh.write('{"partial": ')                                           # still being written
            t = [1000.0]
            tr = track.Tracker(state, inbox, balances=lambda accs: {"S1": 95.0, "S2": 70.0}, clock=lambda: t[0])
            self.assertEqual(tr.pass_once(), [])
            self.assertEqual(tr.data[MINT]["verdict"], "HIGH RISK")
            self.assertEqual(tr.data[MINT]["peak"], 95.0)
            t[0] = 1600.0
            tr.balances = lambda accs: {"S1": 3.0, "S2": 69.0}
            self.assertEqual(tr.pass_once(), [MINT])
            b = tr.board(now=1700.0)
            self.assertEqual(len(b["rugs"]), 1)
            r = b["rugs"][0]
            self.assertEqual((r["verdict_at_check"], r["minutes_to_rug"], r["peak_sol"]), ("HIGH RISK", 10, 95.0))
            self.assertEqual(b["stats"], {"tracked": 2, "rugs_7d": 1, "flagged_high_risk_7d": 1, "window_h": 48,
                                          "track_h": track.TRACK_H})
            again = track.Tracker(state, inbox, balances=lambda accs: {}, clock=lambda: 1700.0)   # reload
            self.assertEqual(again.ingest(), 0)
            self.assertEqual(again.board(now=1700.0)["rugs"][0]["mint"], MINT)
            again.prune(1000.0 + 80 * 3600)                                        # OTHER expired, rug kept
            self.assertEqual(list(again.data), [MINT])
            again.prune(1600.0 + 8 * 24 * 3600)
            self.assertEqual(again.data, {})

    def test_solana_mints(self):
        lists = [[{"chainId": "solana", "tokenAddress": MINT}, {"chainId": "base", "tokenAddress": "0xabc"},
                  {"chainId": "solana", "tokenAddress": "not an address"}],
                 None, {"error": 1},
                 [{"chainId": "solana", "tokenAddress": OTHER}, {"chainId": "solana", "tokenAddress": MINT}]]
        self.assertEqual(track.solana_mints(lists), [MINT, OTHER])

    def test_scanner(self):
        with tempfile.TemporaryDirectory() as d:
            inbox, state = os.path.join(d, "seen.jsonl"), os.path.join(d, "track.json")
            tr = track.Tracker(state, inbox, balances=lambda accs: {"S1": 80.0}, clock=lambda: 1000.0)
            facts = {MINT: check_facts(), OTHER: check_facts(mint=OTHER, pool=None)}   # OTHER: no live pool
            gathered = []

            def gather(m):
                gathered.append(m)
                return facts[m]
            sc = track.Scanner(tr, gather=gather, get=lambda url: [{"chainId": "solana", "tokenAddress": MINT},
                                                                   {"chainId": "solana", "tokenAddress": OTHER}],
                               record=lambda f, src: track.record(f, path=inbox, src=src),
                               clock=lambda: 1000.0, sleep=lambda s: None)
            self.assertEqual(sc.scan_once(), 1)
            tr.pass_once()
            self.assertEqual(tr.data[MINT]["src"], "scan")
            self.assertEqual(tr.board(now=1000.0)["stats"]["tracked"], 1)
            self.assertEqual(sc.scan_once(), 0)                 # MINT tracked, OTHER retried only after 6 h
            self.assertEqual(gathered, [MINT, OTHER])


class BotDevTest(unittest.TestCase):
    def test_dev_and_record(self):
        with tempfile.TemporaryDirectory() as d:
            seen = []
            tg = Telegram("t", transport=lambda m, p: {"result": []})
            bot = PellucaBot(tg, Watches(os.path.join(d, "w.json")), gather=lambda m: check_facts(),
                             dev_gather=lambda m: dev_facts(), record=seen.append)
            self.assertIn("Creator check", bot.handle(1, f"/dev {MINT}"))
            self.assertIn("Send it like this: /dev", bot.handle(1, "/dev"))
            self.assertTrue(bot.is_lookup(f"/dev {MINT}"))
            bot.handle(1, f"/check {MINT}")
            self.assertEqual(len(seen), 1)
            self.assertIn("/dev", bot.handle(1, "/help"))


class WebRugsTest(unittest.TestCase):
    def test_api_rugs_and_record(self):
        with tempfile.TemporaryDirectory() as d:
            tr = track.Tracker(os.path.join(d, "t.json"), os.path.join(d, "i.jsonl"), balances=lambda a: {},
                               clock=lambda: 1000.0)
            seen = []
            app = web.App(gather=lambda ca: check_facts(), tracker=tr, record=seen.append)
            status, obj = app.api_rugs()
            self.assertEqual((status, obj["rugs"]), (200, []))
            self.assertEqual(app.api_check(MINT, "1.2.3.4")[0], 200)
            self.assertEqual(len(seen), 1)
            self.assertEqual(web.App().api_rugs()[0], 503)

    def test_rugs_page_exists(self):
        self.assertIn("/rugs", web.PAGES)
        with open(os.path.join(web.WEB, "rugs.html"), encoding="utf-8") as fh:
            html = fh.read()
        self.assertIn("/static/rugs.js", html)
        self.assertIsNotNone(web.static_path("rugs.js"))


if __name__ == "__main__":
    unittest.main()
