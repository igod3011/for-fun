"""Write data/kieu.js. Run after tao_am.py."""
import json, os
import kieu_doc as K, luat as R
from dung import S, star
L = K.lines()
assert len(L) == 3254
for i, l in enumerate(L): assert len(K.sylls(l)) == (8 if i % 2 else 6), (i + 1, l)
idx = [[star(w) for w in K.sylls(l)] for l in L]
assert min(min(x) for x in idx) >= 0
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "kieu.js"), "w", encoding="utf-8") as f:
    f.write("/* Truyện Kiều, Nguyễn Du. Text: nghien-cuu/kieu_doc.py. idx: star indexes per syllable. */\nwindow.KIEU=" +
            json.dumps({"lines": L, "idx": idx}, ensure_ascii=False, separators=(",", ":")) + ";\n")
print("lines", len(L), "syllables", sum(map(len, idx)), "distinct", len({i for x in idx for i in x}))
