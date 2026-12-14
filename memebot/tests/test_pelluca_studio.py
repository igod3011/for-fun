import unittest

from memebot.pelluca import studio, web

IDEA = "a frog who works night shifts at a 24h ramen shop"


class ScreenTest(unittest.TestCase):
    def test_allows_original_ideas(self):
        for idea in (IDEA, "a sleepy ghost who drinks coffee", "purple robot that loves pizza", "a cat that only trades on Mondays"):
            self.assertIsNone(studio.screen(idea), idea)

    def test_blocks_people_brands_coins_and_pelluca(self):
        for idea in ("elon musk as a dog", "Trump frog", "a pikachu in a suit", "nike shoes cat", "$BONK but blue",
                     "new wif coin", "pelly the jellyfish", "a frog called $FROGGY", "taylor swift cat"):
            self.assertIsNotNone(studio.screen(idea), idea)

    def test_whole_words_only(self):
        self.assertIsNone(studio.screen("a swiftly running dog"))       # 'swift' inside a word is fine
        self.assertIsNone(studio.screen("a cat with a hat"))            # 'act' inside 'cat' is not a coin

    def test_empty_and_long(self):
        self.assertIsNotNone(studio.screen(""))
        self.assertIsNotNone(studio.screen("x" * 201))


class GenerateTest(unittest.TestCase):
    def test_deterministic(self):
        self.assertEqual(studio.generate(IDEA, "absurd", "pixel", 1), studio.generate(IDEA, "absurd", "pixel", 1))
        self.assertNotEqual(studio.generate(IDEA, "absurd", "pixel", 1)["images"],
                            studio.generate(IDEA, "absurd", "pixel", 2)["images"])

    def test_shape(self):
        d = studio.generate(IDEA, "hype", "toy")
        self.assertGreaterEqual(len(d["names"]), 4)
        self.assertEqual(len(d["images"]), 4)
        self.assertTrue(all(c["species"] == "frog" and c["hat"] == "nightcap" and c["prop"] == "bowl" for c in d["images"]))
        self.assertTrue(d["story"]["who"].endswith("ramen shop."))
        self.assertTrue(d["captions"])
        for n in d["names"]:
            self.assertRegex(n["ticker"], r"^[A-Z0-9]{3,10}$")

    def test_names_never_reuse_blocked_words_or_slurs(self):
        for tone in studio.TONES:
            for seed in range(5):
                for idea in (IDEA, "a night owl", "a spicy chicken nugget", "a retro gamer cat"):
                    for n in studio.names(idea, tone, seed):
                        self.assertFalse(studio._blocked_name(n["name"], studio.words(idea)), n)
                        self.assertNotIn(n["ticker"].lower(), studio.COINS)
        self.assertTrue(studio._blocked_name("Nigog"))
        self.assertFalse(studio._blocked_name("NightFrog", ["night", "frog"]))

    def test_bad_inputs_fall_back(self):
        d = studio.generate("a blue fish", "nope", "nope")
        self.assertEqual((d["tone"], d["style"]), ("wholesome", "sticker"))
        self.assertIn("error", studio.generate("musk rocket"))

    def test_ticker(self):
        self.assertEqual(studio._ticker("Ramen Frog"), "RAMENFROG")
        self.assertEqual(studio._ticker("Overqualified Frog"), "FROG")


class ApiTest(unittest.TestCase):
    def test_api_studio(self):
        app = web.App(gather=lambda ca: None)
        s, d = app.api_studio({"idea": [IDEA], "tone": ["dark"], "seed": ["x"]}, "1.2.3.4")
        self.assertEqual(s, 200)
        self.assertEqual(d["tone"], "dark")
        s, d = app.api_studio({"idea": ["elon cat"]}, "1.2.3.4")
        self.assertEqual(s, 400)
        for _ in range(web.STUDIO_PER_HOUR):
            app.api_studio({"idea": [IDEA]}, "5.5.5.5")
        self.assertEqual(app.api_studio({"idea": [IDEA]}, "5.5.5.5")[0], 429)


if __name__ == "__main__":
    unittest.main()
