"""Load and collate the two editions of Truyện Kiều. Rules applied, in order:
 numbers and stray punctuation stripped; one physical line holding a whole 6+8 couplet is split;
 a stanza printed twice in a row is kept once; readings differing between editions are settled in CHON;
 obvious misprints, each listed with its reason, are corrected in SUA."""
import difflib, os, re, unicodedata as U
import luat as R
from nguon import TAI
W = re.compile(r"[^\W\d_]+")

def load(name):
    out = []
    for l in U.normalize("NFC", open(TAI + "kieu/" + name, encoding="utf-8-sig").read()).splitlines():
        t = re.match(r"^\s*(\d+)?\s*[.,:;]*\s*(.*)$", l)[2].strip()
        if t: out += re.split(r"[.,]+\s+(?=[A-ZĐ])", t) if len(W.findall(t)) == 14 else [t]
    keys = [tuple(R.key(w) for w in W.findall(t)) for t in out]
    i = 4
    while i + 4 <= len(out):                  # stanza printed twice
        if keys[i:i + 4] == keys[i - 4:i]: del out[i:i + 4], keys[i:i + 4]
        else: i += 1
    return out

# line number -> reading chosen where the editions differ (first word list = hunspell-vi, second = duyet)
CHON = {}
# line number -> (wrong, right, reason)
SUA = {}
try:
    from kieu_sua import CHON, SUA
except ImportError: pass

def tidy(t):
    t = re.sub(r"[^\w\s,.!?:;]", "", t)            # quotes, stray hyphens and backslashes
    t = re.sub(r"\s+", " ", t).replace("“", "").replace("”", "").replace('"', "")
    t = re.sub(r"\s+([,.!?:;])", r"\1", t).strip(" ,.;:") if not re.search(r"[!?]$", t.strip()) else re.sub(r"\s+([,.!?:;])", r"\1", t).strip()
    t = re.sub(r"([,.:;!?])\1+", r"\1", t)
    return t[:1].upper() + t[1:]

def lines():
    B = load("duyet.txt"); A = load("hunspell-vi.txt")
    assert len(B) == 3254
    res = []
    for i, t in enumerate(B, 1):
        t = CHON.get(i, t)
        for bad, good, _ in SUA.get(i, ()):
            assert bad in t, (i, bad, t); t = t.replace(bad, good)
        t = tidy(t)
        if not re.search(r"[!?]$", t): t += "," if i % 2 else "."
        res.append(t)
    return res
def sylls(line): return [w.lower() for w in W.findall(line)]
def syllables(): return {w for l in lines() for w in sylls(l)}
