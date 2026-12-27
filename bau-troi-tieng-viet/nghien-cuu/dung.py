"""Shared loader for the analysis scripts: stars and lookup."""
import json, os
import luat as R
S = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "am_day_du.json"), encoding="utf-8"))
for i, s in enumerate(S): s["i"] = i; s["on"] = R.ONSETS[s["o"]][1]; s["rw"], s["g"], s["v"], s["c"] = s["r"]; s["r"] = tuple(s["r"])
IX = {(R.write(s["on"], s["r"]), s["t"]): s["i"] for s in S}
def star(w):
    b, t = R.key(w)
    for v in R.variants(b):
        if (v, t) in IX: return IX[(v, t)]
    return -1
