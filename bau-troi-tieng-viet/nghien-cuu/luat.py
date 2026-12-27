"""Phonotactic rules of the Vietnamese syllable (Northern standard, six tones, spelling contrasts tr/ch s/x r/d/gi kept).

A syllable = onset + (glide w) + nucleus + (coda) + tone. Every rule carries its reason.
all_syllables(rime_ok) yields every combination that the rules allow, once per SOUND, with its correct spelling.
"""
import unicodedata as U

TONES = ["ngang", "huyền", "hỏi", "ngã", "sắc", "nặng"]
MARK = {"\u0300": 1, "\u0309": 2, "\u0303": 3, "\u0301": 4, "\u0323": 5}
MARK_OF = {v: k for k, v in MARK.items()}

# phoneme key, usual spelling. /k/ is written c, k or q; /ɣ/ g or gh; /ŋ/ ng or ngh: one onset each, spelling by rule.
ONSETS = [("ʔ", ""), ("ɓ", "b"), ("k", "c"), ("tɕ", "ch"), ("z_d", "d"), ("ɗ", "đ"), ("ɣ", "g"), ("z_gi", "gi"),
          ("h", "h"), ("x", "kh"), ("l", "l"), ("m", "m"), ("n", "n"), ("ŋ", "ng"), ("ɲ", "nh"), ("p", "p"),
          ("f", "ph"), ("z_r", "r"), ("s_s", "s"), ("t", "t"), ("tʰ", "th"), ("tɕ_tr", "tr"), ("v", "v"), ("s_x", "x")]
OI = {w: i for i, (_, w) in enumerate(ONSETS)}

# nucleus key -> (spelling with a coda, spelling without a coda or None when it cannot stand open)
NUCLEI = {"a": ("a", "a"), "ă": ("ă", None), "ə̆": ("â", None),          # short vowels need a coda
          "ɛ": ("e", "e"), "e": ("ê", "ê"), "i": ("i", "i"),
          "ɔ": ("o", "o"), "o": ("ô", "ô"), "ə": ("ơ", "ơ"), "u": ("u", "u"), "ɯ": ("ư", "ư"),
          "iə": ("iê", "ia"), "uə": ("uô", "ua"), "ɯə": ("ươ", "ưa")}      # diphthongs change spelling when open
# coda key -> spelling. j and w are vowel codas (ai, ao).
CODAS = {"": "", "m": "m", "n": "n", "ŋ": "ng", "p": "p", "t": "t", "k": "c", "j": "i", "w": "o"}
STOPS = {"p", "t", "k"}
LABIAL = {"b", "m", "p", "ph", "v"}
FRONT = ("i", "e", "ê", "y")

def base_rimes():
    """Every glide+nucleus+coda allowed by sound, before asking whether the rime is attested."""
    out = []
    rounded = {"u", "o", "ɔ", "uə"}
    front = {"i", "e", "ɛ", "iə"}
    for g in ("", "w"):
        for v, (closed, opened) in NUCLEI.items():
            # Glide w is itself rounded and high-back: it does not combine with rounded nuclei, nor with ư/ươ.
            if g and v in rounded | {"ɯ", "ɯə"}:
                continue
            for c, cs in CODAS.items():
                if c == "" and opened is None:
                    continue
                if c == "j" and v in front:      # a front vowel cannot glide forward again: no *ei *êi *iêi
                    continue
                if c == "w" and v in rounded:    # a rounded vowel cannot glide to w: no *ôu *uu
                    continue
                w = spell(g, v, c)
                if w:
                    out.append((w, g, v, c))
    # /ɛŋ ɛk/ exist twice: long (xẻng, éc) and short-palatal, written anh, ach.
    out += [("anh", "", "ɛ̆", "ŋ"), ("ach", "", "ɛ̆", "k"), ("oanh", "w", "ɛ̆", "ŋ"), ("oach", "w", "ɛ̆", "k")]
    return out

def spell(g, v, c):
    closed, opened = NUCLEI[v]
    if c == "j":
        # y marks the short vowels: ay, ây; the long ones take i: ai, ơi. /ăj/ is written ay.
        body = {"ă": "ay", "ə̆": "ây"}.get(v, closed + "i")
    elif c == "w":
        body = {"ă": "au", "a": "ao", "ɛ": "eo"}.get(v, closed + "u")
    elif c in ("ŋ", "k") and v in ("e", "i"):    # after ê, i the velars are written nh, ch: ênh, inh, êch, ich
        body = closed + ("nh" if c == "ŋ" else "ch")
    elif c == "":
        body = opened
    else:
        body = closed + CODAS[c]
    if not g:
        return body
    if v == "i":
        return "uy" + body[1:]                   # uy, uynh, uych, uyt, uyu
    if v == "iə":
        return "uya" if c == "" else "uyê" + body[2:]
    # w is written o before the open vowels a ă e, and u elsewhere: hoa, hoe; huê, thuở, luân
    return ("o" if v in ("a", "ă", "ɛ") else "u") + body

# Rimes met only in loanwords. Living, but not part of the native kit: kept where attested, never multiplied.
LOAN_RIMES = [("oong", "", "ɔː", "ŋ"), ("ooc", "", "ɔː", "k")]
QUOC = ("uốc".replace("ố", "ô"), "w", "o", "k")  # quốc: spelled apart from cuốc, only after q

# Rimes whose only dictionary words are borrowings or regional variants of another word: attested only, not multiplied.
MARGINAL = {"uyn": "tuyn, luyn: French", "uâc": "quấc: variant of quốc", "uơi": "quới: Southern variant of quý",
            "ưn": "chưn: Southern variant of chân", "ưm": "hừm: interjection"}

def core(on, rime):
    """True when the native kit freely allows onset+rime (tone aside)."""
    w, g, v, c = rime
    if on == "p":                     # initial p- is loan-only in the Northern standard: pin, pa-tê, Sa Pa
        return False
    if rime in LOAN_RIMES or rime == QUOC or w in MARGINAL:
        return False
    if g and on in LABIAL:            # lips cannot round twice: no native *boa *moan *phoe *voan
        return False
    if g and on == "gi":              # gi- never takes the glide (d- does: doạ, duy)
        return False
    if on == "gi" and (w in ("ia", "iu") or (v == "e" and c in ("m", "n", "p", "t", "w"))):
        return False                  # spelling cannot tell gi+ia from gi+a (gia), gi+iu from gi+u, gi+ên from gi+iên
    return True

def write(on, rime):
    """Correct spelling of onset + rime, toneless."""
    w, g, v, c = rime
    if on == "c":
        if g:                         # /kw/ = qu; the glide letter becomes u: qua, quen, quy
            return "q" + "u" + w[1:]
        return ("k" if w[0] in FRONT else "c") + w
    if on in ("g", "ng") and w[0] in FRONT:
        return on + "h" + w
    if on == "gi" and w[0] == "i":    # gi + i.. shares the letter i: gì, giếng
        return "g" + w
    if on == "" and w.startswith("iê"):
        return "y" + w[1:]            # yên, yêu, yết
    return on + w

VOW = "aăâeêioôơuưy"
def put_tone(s, t):
    """Tone mark placement, traditional style (hòa, thúy), as most published text and keyboards write it."""
    if t == 0:
        return s
    start = 2 if s.startswith("qu") or (s.startswith("gi") and len(s) > 2 and s[2] in VOW) else 0
    idx = [i for i in range(start, len(s)) if s[i] in VOW]
    marked = [i for i in idx if s[i] in "ăâêôơư"]
    if marked:
        p = marked[-1]                # ươ -> on ơ; iê, uô, yê -> on the hatted letter
    elif len(idx) == 1:
        p = idx[0]
    elif idx[-1] < len(s) - 1:
        p = idx[-1]                   # closed by a consonant: second vowel (hoàn, xoòng)
    else:
        p = idx[-2]                   # open: hòa, thúy, của; three vowels: middle one (ngoài, khuỷu)
    return U.normalize("NFC", s[:p + 1] + MARK_OF[t] + s[p + 1:])

def tones(rime):
    # A stop coda cuts the voice short: only sắc and nặng survive.
    return (4, 5) if rime[3] in STOPS else range(6)

def key(s):
    """(toneless spelling, tone) of any typed syllable, whatever the mark position or Unicode form."""
    t = 0; b = ""
    for ch in U.normalize("NFD", s.strip().lower()):
        if ch in MARK: t = MARK[ch]
        else: b += ch
    return U.normalize("NFC", b), t

def variants(b):
    """Spellings of the same sound, best first."""
    yield b
    if b.endswith("k") and len(b) > 1: yield b[:-1] + "c"                         # Đắk Lắk = đắc lắc
    if b.endswith("y") and b[:-1] and b[-2] not in "aâu": yield b[:-1] + "i"      # lý = lí
    if b == "y": yield "i"
    if b.startswith("y") and len(b) > 1: yield "i" + b[1:]
    if b.startswith("iê"): yield "y" + b[1:]
    if b.startswith("qui"): yield "quy" + b[3:]                                   # quí = quý, quít = quýt
    for a, c in (("k", "c"), ("c", "k"), ("gh", "g"), ("g", "gh"), ("ngh", "ng"), ("ng", "ngh")):
        if b.startswith(a) and not b.startswith("kh") and not b.startswith("ch") and not b.startswith("gi"):
            yield c + b[len(a):]
