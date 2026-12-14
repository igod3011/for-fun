"""Pelluca Meme Studio: names, tickers, a short story and character specs for a meme idea. Standard library only,
no paid API: everything is built from word lists and a seeded random generator, so the same idea gives the same
result and a generation costs nothing. The browser (web/studio.js) draws the characters and the caption editor.

  python -m memebot.pelluca.studio "a frog who works night shifts at a 24h ramen shop" --tone absurd

Screening (ToS section 6): ideas that name real people, brands, existing coins or Pelluca itself are refused,
and generated names never reuse a blocked word or a well-known ticker.
"""
import hashlib
import json
import random
import re
import sys

TONES = ("wholesome", "absurd", "dark", "hype")
STYLES = ("sticker", "pixel", "toy", "sketch")
MAX_IDEA = 200

# Real people often used in meme coins. Matched as whole words (surnames alone count when unambiguous).
PEOPLE = {"trump", "donald", "melania", "barron", "biden", "kamala", "harris", "obama", "musk", "elon", "vitalik",
          "buterin", "saylor", "cz", "changpeng", "sbf", "bankman", "zuckerberg", "zuck", "bezos", "putin", "xi",
          "jinping", "zelensky", "modi", "milei", "bukele", "kanye", "ye", "drake", "taylor swift", "swift",
          "beyonce", "rihanna", "mrbeast", "pewdiepie", "ishowspeed", "logan paul", "jake paul", "andrew tate",
          "tate", "snoop", "pope", "king charles", "gensler", "powell", "yellen", "satoshi", "nakamoto", "toly",
          "yakovenko", "mert", "ansem", "murad", "hailey welch", "hawk tuah", "haliey", "caitlyn jenner",
          "iggy azalea", "jason derulo", "vance", "rfk", "kennedy", "netanyahu", "kim jong"}
# Brands, franchises and characters someone else owns.
BRANDS = {"nike", "adidas", "apple", "google", "microsoft", "tesla", "spacex", "x.com", "twitter", "meta",
          "facebook", "instagram", "tiktok", "amazon", "netflix", "disney", "pixar", "marvel", "dc comics", "nintendo",
          "pokemon", "pikachu", "mario", "luigi", "sonic", "sega", "playstation", "xbox", "coca cola", "coke", "pepsi",
          "mcdonalds", "mcdonald's", "starbucks", "red bull", "ferrari", "lamborghini", "porsche", "gucci", "louis vuitton",
          "chanel", "rolex", "supreme", "hello kitty", "sanrio", "mickey", "spongebob", "shrek", "simpsons", "minecraft",
          "fortnite", "roblox", "openai", "chatgpt", "claude", "anthropic", "binance", "coinbase", "phantom",
          "solana", "ethereum", "bitcoin", "pump.fun", "pumpfun", "raydium", "jupiter", "gmgn", "dexscreener",
          "polymarket", "kalshi", "nvidia", "walmart", "barbie", "lego", "star wars", "harry potter", "garfield",
          "snoopy", "peanuts", "looney tunes", "bugs bunny", "pepe", "wojak", "doge", "shiba", "kabosu", "grumpy cat",
          "nyan cat", "pelluca", "pelly"}
# Tickers and names of existing coins that a new meme must not copy.
COINS = {"bonk", "wif", "dogwifhat", "popcat", "mew", "bome", "slerf", "myro", "wen", "samo", "fartcoin", "goat",
         "pnut", "moodeng", "chillguy", "giga", "gigachad", "michi", "mumu", "ponke", "retardio", "spx", "spx6900",
         "mog", "brett", "turbo", "floki", "shib", "pepe", "doge", "trump", "melania", "jup", "ray", "sol", "eth",
         "btc", "usdc", "usdt", "ai16z", "zerebro", "fwog", "billy", "act", "luce", "neiro", "babydoge", "bodoggos",
         "pengu", "moo", "chad", "ansem", "wojak", "kekius", "hawk", "jailstool", "titcoin", "useless", "aura",
         "pump", "bnb", "xrp", "ada", "trx", "ton", "sui", "hype", "virtual"}

STOP = set("""a an the of to in on at for with who whom whose that which this these those and or but is are was were be
been being am i me my you your he she it its we they them their his her our as by from into over under about after
before than then so very just only also too not no yes do does did doing have has had having can could will would
shall should may might must up down out off again once here there when where why how all any both each few more most
other some such own same while because if until against between through during above below 24h 24 h one two three
day days every always never really kind sort lot lots thing things guy girl someone something who's that's
works work working trades trade only likes like loves love eats eat lives live goes go makes make gets get takes take
wants want needs need keeps keep thinks think says say tries try sells sell buys buy drinks drink runs run uses use
checks check named called looks look feels feel""".split())
NOUN_HINTS = set()          # filled below from the species/hat/prop/colour tables

# Character species recognised in an idea; anything else becomes a blob creature in the idea's colours.
SPECIES = {"frog": "frog", "toad": "frog", "cat": "cat", "kitten": "cat", "kitty": "cat", "dog": "dog", "puppy": "dog",
           "pup": "dog", "doggo": "dog", "jellyfish": "jelly", "jelly": "jelly", "bear": "bear", "panda": "bear",
           "penguin": "penguin", "duck": "duck", "chick": "duck", "bird": "duck", "fish": "fish", "shark": "fish",
           "ghost": "ghost", "spirit": "ghost", "hamster": "hamster", "mouse": "hamster", "rat": "hamster",
           "bunny": "bunny", "rabbit": "bunny", "octopus": "jelly", "squid": "jelly", "blob": "blob", "slime": "blob",
           "robot": "robot", "bot": "robot", "android": "robot", "monkey": "monkey", "ape": "monkey", "gorilla": "monkey"}
# Props and hats picked from words in the idea.
HATS = {"chef": "chef", "cook": "chef", "ramen": "chef", "kitchen": "chef", "king": "crown", "queen": "crown",
        "rich": "crown", "royal": "crown", "night": "nightcap", "sleep": "nightcap", "sleepy": "nightcap",
        "tired": "nightcap", "wizard": "wizard", "magic": "wizard", "witch": "wizard", "cowboy": "cowboy",
        "western": "cowboy", "party": "party", "birthday": "party", "worker": "hardhat", "builder": "hardhat",
        "construction": "hardhat", "beanie": "beanie", "winter": "beanie", "cold": "beanie", "snow": "beanie"}
PROPS = {"ramen": "bowl", "noodle": "bowl", "noodles": "bowl", "soup": "bowl", "coffee": "cup", "tea": "cup",
         "latte": "cup", "chart": "chart", "trade": "chart", "trades": "chart", "trading": "chart", "trader": "chart",
         "money": "coin", "cash": "coin", "gold": "coin", "pizza": "pizza", "taco": "pizza", "burger": "pizza",
         "book": "book", "study": "book", "reads": "book", "phone": "phone", "scroll": "phone", "game": "phone",
         "balloon": "balloon", "party": "balloon", "moon": "moon", "space": "moon", "rocket": "moon"}
COLOURS = {"green": "#5BD17A", "frog": "#5BD17A", "red": "#F2766B", "fire": "#F2766B", "blue": "#6BA8F2",
           "ocean": "#6BA8F2", "sea": "#6BA8F2", "purple": "#B49BF5", "jelly": "#C4B5FD", "jellyfish": "#C4B5FD",
           "pink": "#F59BC8", "yellow": "#F5D35B", "duck": "#F5D35B", "orange": "#F5A35B", "cat": "#F5A35B",
           "brown": "#B58A63", "dog": "#C9A27A", "bear": "#A47B5B", "white": "#ECEFF4", "ghost": "#ECEFF4",
           "penguin": "#3A4256", "black": "#3A4256", "grey": "#9AA3B5", "gray": "#9AA3B5", "robot": "#9AA3B5",
           "hamster": "#E8B98A", "bunny": "#F1E4DA", "monkey": "#A47B5B", "fish": "#6BA8F2", "ramen": "#F5D35B"}
PALETTE = ["#C4B5FD", "#5BD17A", "#6BA8F2", "#F59BC8", "#F5D35B", "#F5A35B", "#8FE3D6", "#E8B98A"]
BACKDROPS = ["#151027", "#0F1A24", "#1A1420", "#101C16", "#1C1712", "#121626"]

NOUN_HINTS.update(SPECIES, HATS, PROPS, COLOURS)

TONE_WORDS = {
    "wholesome": {"adj": ["Tiny", "Sunny", "Comfy", "Little", "Sweet", "Soft", "Lucky", "Cozy"],
                  "end": ["Pal", "Buddy", "Friend", "Club", "Bean", "Hug"],
                  "joke": "is always a little late but brings snacks for everyone",
                  "line": "We're all gonna make it, one snack at a time."},
    "absurd": {"adj": ["Quantum", "Sideways", "Unpaid", "Accidental", "Haunted", "Certified", "Overqualified", "Feral"],
               "end": ["Inc", "Dept", "Protocol", "Situation", "Union", "Moment"],
               "joke": "files a formal complaint every time the plan works",
               "line": "Nobody asked. It's happening anyway."},
    "dark": {"adj": ["Cursed", "Broke", "Sleepless", "Final", "Doomed", "Rekt", "Last", "Grim"],
             "end": ["Shift", "Debt", "Era", "Arc", "Hour", "Night"],
             "joke": "has seen the chart and has decided to smile anyway",
             "line": "It only gets worse. Smile."},
    "hype": {"adj": ["Mega", "Turbo", "Ultra", "Hyper", "Giga", "Alpha", "Max", "Super"],
             "end": ["Army", "Mode", "Season", "Gang", "Force", "Rush"],
             "joke": "treats every small win like a championship parade",
             "line": "Send it. Then send it again."},
}


def _norm(s):
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9.'$ ]+", " ", (s or "").lower())).strip()


def _has(text, term):
    return re.search(r"(?<![a-z0-9])\$?" + re.escape(term) + r"(?![a-z0-9])", text) is not None


def screen(idea):
    """Pure: None when the idea may be generated, else a short reason shown to the user."""
    t = _norm(idea)
    if not t:
        return "Type an idea first."
    if len(idea) > MAX_IDEA:
        return f"Keep the idea under {MAX_IDEA} characters."
    for term in sorted(PEOPLE, key=len, reverse=True):
        if _has(t, term):
            return "Meme Studio does not make memes about real people. Describe an original character instead."
    for term in sorted(BRANDS, key=len, reverse=True):
        if _has(t, term):
            return "That names a brand, character or project someone else owns. Describe an original character instead."
    for term in COINS:
        if _has(t, term) and ("$" + term in t or "coin" in t or "token" in t or "ticker" in t):
            return "That copies an existing coin. Describe an original character instead."
    if re.search(r"(?<![a-z0-9])\$[a-z0-9]{2,}", t):
        return "Leave out tickers. Meme Studio suggests new ones."
    return None


def words(idea):
    """Pure: content words of the idea, in order, without duplicates."""
    out = []
    for w in _norm(idea).replace("'s", "").split():
        w = w.strip(".'$")
        if len(w) > 1 and w not in STOP and not w.isdigit() and w not in out:
            out.append(w)
    return out


def _rng(*parts):
    h = hashlib.sha256("|".join(str(p) for p in parts).encode("utf-8")).hexdigest()
    return random.Random(int(h[:16], 16))


def _cap(w):
    return w[:1].upper() + w[1:]


# Generated names are joined from fragments, so check them for slurs and crude words before showing them.
OFFENSIVE = ("nig", "fag", "rape", "nazi", "hitler", "kkk", "slut", "whore", "cunt", "retard", "tard", "porn", "cum",
             "jew", "coon", "spic", "chink", "gook", "kike", "dyke", "tranny", "isis", "pedo", "nonce", "sex", "anal")


# Ordinary words that contain an OFFENSIVE fragment. Only these are excused, and only when the user typed them whole.
SAFE_WORDS = {"night", "nights", "nightly", "nightcap", "nightmare", "nightshift", "knight", "knights", "midnight",
              "tonight", "grape", "grapes", "grapefruit", "drape", "scrape", "scraper", "skyscraper", "trapeze",
              "therapist", "cumin", "cucumber", "cumulus", "document", "accumulate", "circumstance", "jewel", "jewels",
              "jewelry", "raccoon", "cocoon", "tycoon", "spice", "spicy", "hospice", "torpedo", "pedometer", "crisis",
              "analog", "analyst", "canal", "banal", "sussex", "essex", "sextant", "sextet", "tardigrade", "custard",
              "bastard", "retardant", "mustard", "leotard", "stardust"}


def _blocked_name(name, allowed=()):
    """allowed: whole words from the user's own text; only SAFE_WORDS among them excuse a fragment."""
    n = _norm(name).replace(" ", "")
    rest = n
    for w in sorted((a for a in allowed if a in SAFE_WORDS), key=len, reverse=True):
        rest = rest.replace(w, " ")
    if any(o in rest for o in OFFENSIVE):
        return True
    return any(t.replace(" ", "") == n for t in PEOPLE | BRANDS | COINS) or any(
        len(t) > 3 and t.replace(" ", "") in n for t in PEOPLE | BRANDS)


def _ticker(name):
    """'Ramen Frog' -> RAMENFROG; long names use their most distinctive word, never a vowel-less jumble."""
    parts = [re.sub(r"[^A-Z0-9]", "", w.upper()) for w in name.split()]
    t = "".join(parts)
    if len(t) <= 9:
        return t
    fits = [w for w in parts if 3 <= len(w) <= 9]
    return max(fits, key=len) if fits else t[:9]


def _blend(a, b):
    """'ramen' + 'noodle' -> 'Ramoodle': end of a stops at its last vowel, b joins at its first vowel."""
    va = [i for i, c in enumerate(a) if c in "aeiouy"]
    vb = [i for i, c in enumerate(b) if c in "aeiouy"]
    if not va or not vb or len(a) < 3 or len(b) < 3:
        return _cap(a) + _cap(b)
    head = a[:va[-1]] if len(a[:va[-1]]) >= 3 else a[:va[0] + 1]
    out = head + b[vb[0]:]
    return _cap(out) if len(out) >= 5 else _cap(a) + _cap(b)


def names(idea, tone="wholesome", seed=0, n=6):
    """Pure: up to n {"name", "ticker"} suggestions. Same inputs give the same list."""
    tone = tone if tone in TONE_WORDS else "wholesome"
    tw = TONE_WORDS[tone]
    ws = words(idea) or ["meme"]
    r = _rng(_norm(idea), tone, seed, "names")
    main = next((w for w in ws if w in SPECIES), ws[0])
    others = sorted((w for w in ws if w != main), key=lambda w: w not in NOUN_HINTS) or [r.choice(["moon", "pond", "shift", "club"])]
    cands = []
    o1 = others[0]
    o2 = others[1] if len(others) > 1 else r.choice(others)
    cands.append(_blend(o1, main) if len(o1) > 2 else _cap(o1) + _cap(main))
    cands.append(_cap(o1) + " " + _cap(main))
    cands.append(r.choice(tw["adj"]) + " " + _cap(main))
    cands.append(_cap(main) + " " + r.choice(tw["end"]))
    cands.append(_cap(o2) + " " + r.choice(tw["end"]))
    cands.append(_blend(main, o2))
    cands.append(_cap(main[:4]) + r.choice(["ly", "o", "y", "zz", "r", "ie"]))
    cands.append(r.choice(tw["adj"]) + " " + _cap(o1))
    r.shuffle(cands[2:])
    out, seen = [], set()
    for c in cands:
        c = re.sub(r"\s+", " ", c).strip()
        t = _ticker(c)
        if len(t) < 3 or t in seen or _blocked_name(c, ws) or t.lower() in COINS:
            continue
        seen.add(t)
        out.append({"name": c, "ticker": t})
        if len(out) >= n:
            break
    return out


def story(idea, tone="wholesome", name="It"):
    """Pure: who the character is, one running joke, one line people can repeat."""
    tone = tone if tone in TONE_WORDS else "wholesome"
    tw = TONE_WORDS[tone]
    idea_s = re.sub(r"\s+", " ", (idea or "").strip()).rstrip(".")
    if idea_s[:2].lower() == "a ":
        idea_s = idea_s[2:]
    elif idea_s[:3].lower() == "an ":
        idea_s = idea_s[3:]
    return {"who": f"{name} is {('an' if idea_s[:1].lower() in 'aeiou' else 'a')} {idea_s}.",
            "joke": f"The running joke: {name} {tw['joke']}.",
            "line": tw["line"]}


def character(idea, style="sticker", seed=0, tone="wholesome"):
    """Pure: what the browser draws for one image. Only plain values; no markup."""
    ws = words(idea)
    r = _rng(_norm(idea), style, seed, "char")
    species = next((SPECIES[w] for w in ws if w in SPECIES), None) or r.choice(["blob", "ghost", "jelly", "blob"])
    colour = next((COLOURS[w] for w in ws if w in COLOURS), None)
    if not colour or seed:                                 # first image keeps the idea's colour, others vary
        colour = colour if (colour and seed % 2 == 0) else r.choice(PALETTE)
    hat = next((HATS[w] for w in ws if w in HATS), None)
    prop = next((PROPS[w] for w in ws if w in PROPS), None)
    if seed % 2 and not hat:
        hat = r.choice([None, "beanie", "party", "crown", "cowboy"])
    if seed >= 2 and not prop:
        prop = r.choice([None, "coin", "cup", "chart", "balloon"])
    mood = {"wholesome": "happy", "absurd": "derp", "dark": "tired", "hype": "wild"}.get(tone, "happy")
    if tone != "dark" and hat == "nightcap":
        mood = "tired"
    return {"species": species, "colour": colour, "backdrop": r.choice(BACKDROPS), "hat": hat, "prop": prop,
            "mood": mood, "style": style if style in STYLES else "sticker", "tilt": round(r.uniform(-8, 8), 1),
            "seed": seed}


def generate(idea, tone="wholesome", style="sticker", seed=0):
    """Pure: the full Meme Studio answer, or {"error": ...} when the idea is refused."""
    why = screen(idea)
    if why:
        return {"error": why}
    tone = tone if tone in TONES else "wholesome"
    style = style if style in STYLES else "sticker"
    ns = names(idea, tone, seed)
    lead = ns[0]["name"] if ns else "It"
    return {"idea": idea.strip(), "tone": tone, "style": style, "names": ns, "story": story(idea, tone, lead),
            "images": [character(idea, style, seed * 4 + i, tone) for i in range(4)],
            "captions": captions(idea, tone, lead)}


def captions(idea, tone, name):
    """Pure: top/bottom text pairs for the caption editor."""
    ws = words(idea)
    thing = ws[-1] if ws else "chart"
    pairs = {"wholesome": [(f"{name} checked the pool", "before swimming in"), ("me after one green candle", "this is enough")],
             "absurd": [(f"nobody: {name}:", f"unionising the {thing}"), ("the plan: simple", f"{name}: {thing}")],
             "dark": [(f"{name} at 3am", f"still thinking about the {thing}"), ("it's fine", "everything is fine")],
             "hype": [(f"{name} season", "is not a drill"), ("they said it couldn't", f"{name} didn't listen")]}
    return [{"top": a, "bottom": b} for a, b in pairs.get(tone, pairs["wholesome"])]


def main(argv):
    import argparse
    p = argparse.ArgumentParser(description="Meme Studio from the command line")
    p.add_argument("idea")
    p.add_argument("--tone", default="wholesome", choices=TONES)
    p.add_argument("--style", default="sticker", choices=STYLES)
    p.add_argument("--seed", type=int, default=0)
    a = p.parse_args(argv)
    print(json.dumps(generate(a.idea, a.tone, a.style, a.seed), indent=2))


if __name__ == "__main__":
    main(sys.argv[1:])
