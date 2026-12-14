import json
import os
import tempfile
import unittest

from memebot.pelluca import launch, web

OWNER = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"
MINT = "2cMcMEX3Eqo86tUrVe5dgHp5GZNwqQ6crqm22UeZpump"
PNG = b"\x89PNG\r\n\x1a\n" + b"\0" * 100
META = {"name": "Ramen Frog", "symbol": "ramenfrog", "description": "A frog who works night shifts."}


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def multipart(fields, image=PNG):
    b = "XyZ"
    parts = [f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in fields.items()]
    if image is not None:
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="image"; filename="image"\r\n'
                     f'Content-Type: image/png\r\n\r\n'.encode() + image + b"\r\n")
    return "multipart/form-data; boundary=" + b, b"".join(parts) + f"--{b}--\r\n".encode()


class MetaTest(unittest.TestCase):
    def test_clean(self):
        m = launch.clean_meta(dict(META, twitter="https://x.com/ramenfrog", website=""))
        self.assertEqual((m["symbol"], m["twitter"], m["website"]), ("RAMENFROG", "https://x.com/ramenfrog", ""))

    def test_whole_words_not_slurs(self):
        self.assertEqual(launch.clean_meta(dict(META, name="NightFrog", symbol="NIGHTFROG"))["symbol"], "NIGHTFROG")
        with self.assertRaises(launch.LaunchError):
            launch.clean_meta(dict(META, name="Nigfrog", symbol="NIGFROG"))

    def test_refuses(self):
        bad = [dict(META, name=""), dict(META, symbol="A"), dict(META, symbol="TOO-LONG-TICKER"),
               dict(META, name="Elon Frog"), dict(META, description="official Pelluca token"),
               dict(META, symbol="BONK"), dict(META, name="Dogwifhat"), dict(META, twitter="https://evil.com/x"),
               dict(META, website="javascript:alert(1)"), dict(META, description="x" * 501)]
        for f in bad:
            with self.assertRaises(launch.LaunchError, msg=f):
                launch.clean_meta(f)

    def test_image_ext(self):
        self.assertEqual(launch.image_ext(PNG), "png")
        self.assertEqual(launch.image_ext(b"\xff\xd8\xff\xe0abc"), "jpg")
        self.assertEqual(launch.image_ext(b"RIFF\0\0\0\0WEBPVP8 "), "webp")
        self.assertIsNone(launch.image_ext(b"<svg>"))

    def test_multipart(self):
        ct, body = multipart({"name": "Ramen Frog", "mint": MINT})
        fields, image = launch.parse_multipart(ct, body)
        self.assertEqual(fields["name"], "Ramen Frog")
        self.assertEqual(image, PNG)

    def test_publish_local_once(self):
        with tempfile.TemporaryDirectory() as d:
            uri = launch.publish_meta(MINT, launch.clean_meta(META), PNG, directory=d, jwt="")
            self.assertEqual(uri, launch.SITE + f"/m/{MINT}.json")
            doc = load(os.path.join(d, MINT + ".json"))
            self.assertEqual(doc["image"], launch.SITE + f"/m/{MINT}.png")
            self.assertEqual(launch.static_file(MINT + ".png", d), os.path.join(d, MINT + ".png"))
            self.assertIsNone(launch.static_file("../x.json", d))
            with self.assertRaises(launch.LaunchError):
                launch.publish_meta(MINT, launch.clean_meta(META), PNG, directory=d, jwt="")

    def test_publish_pinata(self):
        calls = []

        def post(url, data, headers):
            calls.append((url, headers["Authorization"]))
            return 200, json.dumps({"data": {"cid": f"cid{len(calls)}"}}).encode()
        with tempfile.TemporaryDirectory() as d:
            uri = launch.publish_meta(MINT, launch.clean_meta(META), PNG, directory=d, jwt="J", post=post)
            self.assertEqual(uri, "https://ipfs.io/ipfs/cid2")
            self.assertEqual(load(os.path.join(d, MINT + ".json"))["image"], "https://ipfs.io/ipfs/cid1")
        self.assertEqual(calls[0], (launch.PINATA, "Bearer J"))

    def test_bad_image(self):
        with tempfile.TemporaryDirectory() as d:
            for img in (b"<svg/>", PNG + b"\0" * launch.MAX_IMAGE):
                with self.assertRaises(launch.LaunchError):
                    launch.publish_meta(MINT, launch.clean_meta(META), img, directory=d, jwt="")


class TxTest(unittest.TestCase):
    def test_request(self):
        r = launch.tx_request(OWNER, MINT, launch.clean_meta(META), "https://pelluca.com/m/x.json", "0.5")
        self.assertEqual((r["action"], r["pool"], r["amount"], r["publicKey"]), ("create", "pump", 0.5, OWNER))
        self.assertEqual(r["tokenMetadata"]["symbol"], "RAMENFROG")
        for owner, mint, amt in ((OWNER, OWNER, 0), ("x", MINT, 0), (OWNER, MINT, -1), (OWNER, MINT, 11), (OWNER, MINT, "nan")):
            with self.assertRaises(launch.LaunchError):
                launch.tx_request(owner, mint, launch.clean_meta(META), "https://pelluca.com/m/x.json", amt)

    def test_build(self):
        self.assertEqual(launch.build_tx({}, post=lambda u, d, h: (200, b"\x02txbytes")), b"\x02txbytes")
        for resp in ((400, b"bad"), (200, b'{"error":1}'), (200, b"")):
            with self.assertRaises(launch.LaunchError):
                launch.build_tx({}, post=lambda u, d, h, r=resp: r)

    def test_record_recent(self):
        with tempfile.TemporaryDirectory() as d:
            log = os.path.join(d, "l.jsonl")
            launch.record(MINT, "5" * 88, "frog", log=log)
            launch.record(MINT, "5" * 88, "frog", log=log)
            self.assertEqual([r["symbol"] for r in launch.recent(log=log)], ["FROG"])
            with self.assertRaises(launch.LaunchError):
                launch.record(MINT, "bad", "x", log=log)


class ApiTest(unittest.TestCase):
    def test_flow(self):
        with tempfile.TemporaryDirectory() as d:
            app = web.App(gather=lambda ca: None)
            app.launch_dir, app.launch_log = d, os.path.join(d, "l.jsonl")
            app.launch_post = lambda u, data, h: (200, b"\x02tx")
            os.environ.pop("PINATA_JWT", None)
            ct, body = multipart(dict(META, mint=MINT))
            s, m = app.api_launch("meta", ct, body, "1.1.1.1")
            self.assertEqual(s, 200, m)
            s, t = app.api_launch("tx", "application/json",
                                  json.dumps(dict(META, owner=OWNER, mint=MINT, uri=m["uri"], amount=0)).encode(), "1.1.1.1")
            self.assertEqual((s, t["tx"]), (200, "AnR4"))
            self.assertEqual(app.api_launch("done", "application/json",
                                            json.dumps({"mint": MINT, "sig": "5" * 88, "symbol": "RAMENFROG"}).encode(), "1.1.1.1")[0], 200)
            self.assertEqual(app.api_launch("tx", "application/json", b"[1]", "1.1.1.1")[0], 400)
            ct, body = multipart(dict(META, name="Trump Frog", mint=MINT))
            self.assertEqual(app.api_launch("meta", ct, body, "1.1.1.1")[0], 400)


if __name__ == "__main__":
    unittest.main()
