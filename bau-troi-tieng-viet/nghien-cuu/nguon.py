"""Read the sources. Paths: argv or env TROI_TAI (folder with the downloaded lists)."""
import os, re, unicodedata as U
from collections import defaultdict
import luat
TAI = os.environ.get("TROI_TAI", "/tmp/claude-0/s/559729571855/scratchpad/troi/tai") + "/"
WORD = re.compile(r"[^\W\d_]+")
low = lambda s: U.normalize("NFC", s.lower())
def _lines(p):
    with open(p, encoding="utf-8", errors="replace") as f: return [low(x.strip()) for x in f]

def lists():
    """name -> set of raw syllables. Families matter: tudien/am6674/hunspell/viet74k share one ancestor (Ho Ngoc Duc)."""
    v = TAI + "vietnameselanguage_syllable/"; d = TAI + "duyet_vietnamese-wordlist/"
    L = {"am6674": {w for l in _lines(v + "vietnamesesyllable.js") for w in re.findall('"([^"]+)"', l)},
         "am7184": set(_lines(v + "vietnamesesyllable_7184.txt")),
         "am7884": set(_lines(v + "vietnamesesyllable_7884.txt")),
         "viet22k": {w for l in _lines(d + "Viet22K.txt") for w in WORD.findall(l)},
         "viet74k": {w for l in _lines(d + "Viet74K.txt") for w in WORD.findall(l)},
         "hunspell": {l.split("/")[0] for l in _lines("/usr/share/hunspell/vi_VN.dic")}}
    L["tabidots"] = set(tab_freq()); L["wordfreq"] = set(wf_freq())
    return L

def tab_freq():
    """Syllable counts: each word's count goes to each of its syllables (news + film subtitles)."""
    f = defaultdict(int)
    for l in _lines(TAI + "tabidots_vn-freqs/vn_word_frequencies.tsv"):
        c = l.split("\t")
        if len(c) > 2 and c[1].isdigit():
            for w in WORD.findall(c[2]): f[w] += int(c[1])
    return dict(f)

def tab_words():
    return [(c[2], int(c[1])) for c in (l.split("\t") for l in _lines(TAI + "tabidots_vn-freqs/vn_word_frequencies.tsv"))
            if len(c) > 2 and c[1].isdigit()]

def wf_freq():
    import wordfreq
    f = defaultdict(float)
    for w, p in wordfreq.get_frequency_dict("vi").items():
        for s in WORD.findall(low(w)): f[s] += p
    return dict(f)
