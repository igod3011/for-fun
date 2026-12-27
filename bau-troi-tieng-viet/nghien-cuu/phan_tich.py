"""Every number in the findings. Run after tao_am.py and tao_kieu.py. Writes data/phathien.js (raw numbers) and prints them.
Each finding: value from method 1, check from method 2. Seeds are fixed."""
import json, os
from collections import Counter, defaultdict
import numpy as np
import luat as R, nguon as N, kieu_doc as K
from dung import S, star
rng = np.random.default_rng(20261227)
OUT = {}
core = [s for s in S if s["core"]]; live = [s for s in S if s["st"] == 2]
tab = N.tab_freq(); wf = N.wf_freq()
AM = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "am.js"), encoding="utf-8").read()
KIN = set(json.JSONDecoder().raw_decode(AM[AM.index("window.AM=") + 10:])[0]["kin"])
r2 = lambda x, k=3: round(float(x), k)

# ---- 1. unborn share, and how it moves with the choice of lists
def unborn(skip=(), only=None):
    return r2(np.mean([not ((set(s["n"]) & set(only)) if only else (set(s["n"]) - set(skip))) for s in core]), 4)
OUT["chuaRaDoi"] = dict(tong=len(core), chuaCo=sum(s["st"] == 0 for s in core), hiem=sum(s["st"] == 1 for s in core), dangDung=sum(s["st"] == 2 for s in core),
    tiLe=unborn(), boDanhSachNhieuLoi=unborn(skip=("am7184", "am7884", "wordfreq")), chiTuDienVaKieu=unborn(only=("am6674", "viet22k", "hunspell", "kieu")),
    theoThanh=[[sum(s["t"] == t and s["st"] == k for s in core) for k in range(3)] for t in range(6)])

# ---- null model: P(living) from onset, rime and tone separately (ridge logistic). What it cannot explain is a specific gap.
rws = sorted({s["rw"] for s in core}); ri = {r: i for i, r in enumerate(rws)}
X = np.zeros((len(core), 31 + len(rws)))
for i, s in enumerate(core): X[i, [0, 1 + s["o"], 25 + s["t"], 31 + ri[s["rw"]]]] = 1
y = np.array([s["st"] == 2 for s in core], float)
def fit(X, y):
    b = np.zeros(X.shape[1]); D = np.eye(len(b)); D[0, 0] = 1e-6
    for _ in range(30):
        p = 1 / (1 + np.exp(-X @ b)); d = np.linalg.solve((X * (p * (1 - p))[:, None]).T @ X + D, X.T @ (y - p) - D @ b); b += d
        if abs(d).max() < 1e-7: break
    return b
def auc(p, y): o = p.argsort().argsort() + 1; n = y.sum(); return (o[y == 1].sum() - n * (n + 1) / 2) / n / (len(y) - n)
fold = rng.integers(0, 5, len(y)); cv = np.zeros(len(y))
for k in range(5): cv[fold == k] = 1 / (1 + np.exp(-X[fold == k] @ fit(X[fold != k], y[fold != k])))
q = 1 / (1 + np.exp(-X @ fit(X, y)))
for s, a in zip(core, q): s["q"] = a
cand = sorted((s for s in core if s["st"] == 0 and s["i"] not in KIN), key=lambda s: -s["q"])
OUT["moHinh"] = dict(aucKiemTraCheo=r2(auc(cv, y)), chuaCo_duoi20=sum(s["q"] < .2 for s in core if s["st"] == 0), chuaCo_tren50=sum(s["q"] > .5 for s in core if s["st"] == 0),
    dangLeDaCo=[[s["w"], r2(s["q"], 2), s["i"]] for s in cand[:120]])

# ---- 2. coverage of speech
def cover(v):
    v = np.sort(np.array(v, float))[::-1]; c = np.cumsum(v) / v.sum(); return {str(k): int(np.searchsorted(c, k / 100) + 1) for k in (25, 50, 75, 80, 90, 95, 99)}, [r2(x, 4) for x in c[[0, 9, 24, 49, 99, 199, 499, 999, 1999, 2999]]]
top = sorted(S, key=lambda s: -s["f"])
a, curve = cover([s["f"] for s in S]); b, _ = cover([s["p"] for s in S])
OUT["phuSong"] = dict(tabidots=a, wordfreq=b, duongCong=[[1, 10, 25, 50, 100, 200, 500, 1000, 2000, 3000], curve], dungDau=[s["w"] for s in top[:128]])

# ---- 3. six-tone families, lonely syllables
fam = defaultdict(dict)
for s in core: fam[(s["o"], s["rw"])][s["t"]] = s
six = [f for f in fam.values() if len(f) == 6]
Y = np.array([[f[t]["st"] == 2 for t in range(6)] for f in six]); Q = np.array([[f[t]["q"] for t in range(6)] for f in six])
sim = np.array([(rng.random(Q.shape) < Q).all(1).sum() for _ in range(5000)]); sim0 = np.array([(rng.random(Q.shape) >= Q).all(1).sum() for _ in range(5000)])
miss = Counter(R.TONES[int(np.argmin(v))] for v in Y if v.sum() == 5)
lone = sorted((next(x for x in f.values() if x["st"] == 2) for f in six if sum(x["st"] == 2 for x in f.values()) == 1 and sum(x["st"] == 0 for x in f.values()) == 5), key=lambda s: s["rank"])
OUT["giaDinh"] = dict(tong=len(six), duSau=[f[0]["w"] for f, v in zip(six, Y) if v.all()], kyVongNgauNhien=r2(sim.mean(), 1), p_duSau=r2((sim >= Y.all(1).sum()).mean(), 4),
    khongAi=int((~Y).all(1).sum()), khongAiKyVong=r2(sim0.mean(), 1), khongAiMax=int(sim0.max()), thieuMot=dict(miss))
OUT["coDon"] = [[s["w"], s["rank"], s["i"]] for s in lone]
rv = defaultdict(list)
for s in S:
    if s["st"]: rv[s["rw"]].append((s["w"], s["st"], s["n"]))
OUT["vanItTu"] = {k: [w for w, st, _ in v if st == 2] for k, v in rv.items() if sum(st == 2 for _, st, _ in v) <= 2}
print("khuya siblings", rv["uya"], "\nuyu", rv["uyu"])

# ---- 4. gaps by sound: observed living against the null model; second method: the plain rate among all other onsets
def gap(name, f, g):
    """f: the cell; g: comparison syllables. Simulated p under the null model, and the ratio of plain rates."""
    c = [s for s in core if f(s)]; o = [s for s in core if g(s)]; k = sum(s["st"] == 2 for s in c); qq = np.array([s["q"] for s in c])
    z = np.array([(rng.random(len(qq)) < qq).sum() for _ in range(5000)])
    return dict(o=len(c), song=k, kyVong=r2(qq.sum(), 1), minMoPhong=int(z.min()), maxMoPhong=int(z.max()), tiLe=r2(k / len(c)), tiLeSoSanh=r2(np.mean([s["st"] == 2 for s in o])), vd=[s["w"] for s in c if s["st"] == 2][:40])
LAB = ("b", "m", "ph", "v")
OUT["khoangTrong"] = dict(
    r_oa=gap("r+w", lambda s: s["on"] == "r" and s["g"], lambda s: s["on"] != "r" and s["on"] != "c" and s["g"]),
    n_oa=gap("n+w", lambda s: s["on"] == "n" and s["g"], lambda s: s["on"] != "n" and s["on"] != "c" and s["g"]),
    moi_moi=gap("lip..lip", lambda s: s["on"] in LAB and s["c"] in ("m", "p"), lambda s: s["on"] not in LAB and s["c"] in ("m", "p") and not s["g"]),
    v_m=gap("v..m", lambda s: s["on"] == "v" and s["c"] in ("m", "p"), lambda s: s["on"] not in LAB and s["c"] in ("m", "p") and not s["g"]))

# ---- 5. onsets and tone register (known: tonogenesis, Haudricourt 1954). Open/sonorant rimes only.
reg = {}
for _, o in R.ONSETS:
    if o == "p": continue
    c = [sum(s["on"] == o and s["t"] == t and s["st"] == 2 and s["c"] not in R.STOPS for s in S) for t in range(6)]
    fr = [sum(s["f"] for s in S if s["on"] == o and s["t"] == t and s["c"] not in R.STOPS) for t in range(6)]
    reg[o or "(không)"] = dict(tu=c, caoTiLe=r2((c[0] + c[2] + c[4]) / sum(c)), caoTheoTanSo=r2((fr[0] + fr[2] + fr[4]) / sum(fr)))
OUT["phuAmVaThanh"] = reg
OUT["khNga"] = [s["w"] for s in S if s["on"] == "kh" and s["t"] == 3 and s["st"] == 2]

# ---- 6. reduplicated pairs: register harmony (known rule) and the opening rime -âp; Viet74K, second list Viet22K
def pairs(fn):
    W = set()
    for l in open(N.TAI + "duyet_vietnamese-wordlist/" + fn, encoding="utf-8"):
        w = N.WORD.findall(N.low(l))
        if len(w) == 2:
            a, b = star(w[0]), star(w[1])
            if a >= 0 and b >= 0 and a != b: W.add((a, b))
    return ([x for x in W if S[x[0]]["o"] == S[x[1]]["o"] and S[x[0]]["r"] != S[x[1]]["r"]], [x for x in W if S[x[0]]["o"] != S[x[1]]["o"]])
low = lambda i: S[i]["t"] in (1, 3, 5)
def hyper(k, K_, n, M):   # upper-tail Fisher
    from math import lgamma, exp
    C = lambda a, b: lgamma(a + 1) - lgamma(b + 1) - lgamma(a - b + 1)
    return sum(exp(C(K_, i) + C(M - K_, n - i) - C(M, n)) for i in range(k, min(K_, n) + 1))
OUT["lay"] = {}
for fn in ("Viet74K.txt", "Viet22K.txt"):
    lay, oth = pairs(fn); A = np.array([low(a) for a, _ in lay]); B = np.array([low(b) for _, b in lay])
    c1 = Counter(S[a]["rw"] for a, _ in lay); c2 = Counter(S[a]["rw"] for a, _ in oth); M = len(lay) + len(oth); res = []
    for k in c1:
        if c1[k] + c2[k] >= 20: res.append((hyper(c1[k], c1[k] + c2[k], len(lay), M), k, c1[k], c2[k], (c1[k] / len(lay)) / max(c2[k] / len(oth), 1e-9)))
    res.sort(); m = len(res); keep = [i for i, x in enumerate(res, 1) if x[0] <= .01 * i / m]; keep = res[:max(keep, default=0)]
    OUT["lay"][fn[:-4]] = dict(cungPhuAm=len(lay), khacPhuAm=len(oth), cungBac=r2((A == B).mean()), cungBacKhacPhuAm=r2(np.mean([low(a) == low(b) for a, b in oth])),
        xaoTronMax=r2(max((A == rng.permutation(B)).mean() for _ in range(5000))), van=[dict(van=x[1], lay=x[2], khac=x[3], lan=r2(x[4], 1), p=float("%.1e" % x[0])) for x in keep[:12]], soVanThu=m,
        viDuAp=sorted({S[a]["w"] + " " + S[b]["w"] for a, b in lay if S[a]["rw"] == "âp"}))

# ---- 7. merged sounds of everyday Hanoi speech
M_ = {"tr": "ch", "x": "s", "r": "d", "gi": "d"}
def hn(s): return M_.get(s["on"], s["on"]), {"ưu": "iu", "ươu": "iêu"}.get(s["rw"], s["rw"]), s["t"]
g = defaultdict(list)
for s in live: g[hn(s)].append(s["w"])
OUT["haNoi"] = dict(viet=len(live), noi=len(g), dongNhat=sorted((v for v in g.values() if len(v) >= 4), key=len, reverse=True)[:12], chiPhuAm=len({(M_.get(s["on"], s["on"]), s["rw"], s["t"]) for s in live}))

# ---- 8. Kiều
L = K.lines(); I = [[star(w) for w in K.sylls(l)] for l in L]; TT = [[S[i]["t"] for i in x] for x in I]
c = Counter(i for x in I for i in x); n = sum(c.values()); cum = np.cumsum(sorted(c.values(), reverse=True)) / n
pf = np.array([s["f"] for s in S], float); pf /= pf.sum(); pw = np.array([s["p"] for s in S], float); pw /= pw.sum()
same = lambda p: r2(np.mean([len(np.unique(rng.choice(len(S), n, p=p))) for _ in range(100)]), 0)
raw = [Counter(R.key(w) for l in K.load(f) for w in K.W.findall(l)) for f in ("hunspell-vi.txt", "duyet.txt")]
absent = [S[i]["w"] for i in np.argsort(-pf)[:400] if i not in c]
OUT["kieuVon"] = dict(cau=len(L), luot=n, khacNhau=len(c), phuNua=int(np.searchsorted(cum, .5) + 1), phu80=int(np.searchsorted(cum, .8) + 1), motLan=sum(v == 1 for v in c.values()),
    vanBanNayCungDoDai=[same(pf), same(pw)], hayGap=[[S[i]["w"], v] for i, v in c.most_common(30)], nayHayDungMaKieuKhongCo=absent,
    kiemTraBanGoc={w: [r[R.key(w)] for r in raw] for w in ("nếu", "bị", "đúng", "hiểu", "chúng", "yêu", "buồn", "khóc", "cười", "lòng", "tình", "tiền", "vàng")})
bad = {}
for i, t in enumerate(TT, 1):
    for p, w in ({2: 1, 4: 0, 6: 1} if len(t) == 6 else {2: 1, 4: 0, 6: 1, 8: 1}).items():
        if (t[p - 1] < 2) != bool(w): bad.setdefault(i, []).append(p)
eq = [i for i, t in enumerate(TT, 1) if len(t) == 8 and t[5] == t[7]]
free = [(t[p] >= 2) for t in TT for p in ((0, 2, 4) if len(t) == 6 else (0, 2, 4, 6))]
f = [sum(s["f"] for s in S if s["t"] == t) for t in range(6)]; al = Counter(t for x in TT for t in x)
OUT["lucBat"] = dict(phaLuat=[[i, L[i - 1], p] for i, p in sorted(bad.items())], phaLuatCau8=sum(len(TT[i - 1]) == 8 for i in bad), cau8_chu6_chu8_cungThanh=eq,
    tracTheoViTri={str(m): [r2(np.mean([t[p] >= 2 for t in TT if len(t) == m])) for p in range(m)] for m in (6, 8)},
    tiLeThanhKieu=[r2(al[t] / n, 4) for t in range(6)], tiLeThanhNay=[r2(v / sum(f), 4) for v in f], tracViTriTuDo=r2(np.mean(free), 4), tracNay=r2(sum(f[2:]) / sum(f), 4), tracNayWordfreq=r2(sum(s["p"] for s in S if s["t"] >= 2) / sum(s["p"] for s in S), 4))
rh = [(I[i][5], I[i + 1][5]) for i in range(0, 3254, 2)] + [(I[i + 1][7], I[i + 2][5]) for i in range(0, 3252, 2)]
sr = lambda a, b: (S[a]["v"], S[a]["c"]) == (S[b]["v"], S[b]["c"])
fr = Counter(a for a, _ in rh); OUT["gieoVan"] = dict(tong=len(rh), khopHan=sum(sr(a, b) for a, b in rh), vanTrac=sum(S[a]["t"] > 1 or S[b]["t"] > 1 for a, b in rh), hayDung=Counter(S[a]["rw"] for a, _ in rh).most_common(12))
OUT["sauThanh"] = [[i, L[i - 1]] for i, t in enumerate(TT, 1) if len(t) == 6 and len(set(t)) == 6]
OUT["sauThanhCau8"] = sum(len(t) == 8 and len(set(t)) == 6 for t in TT)
OUT["bangNhat"] = [[i, L[i - 1]] for i, t in enumerate(TT, 1) if len(t) == 8 and sum(x < 2 for x in t) == 7]
OUT["tracNhat"] = [[i, L[i - 1]] for i, t in enumerate(TT, 1) if len(t) == 6 and sum(x < 2 for x in t) == 1]
# does the poem sharpen where the story turns? share of trắc at free positions, 100-line windows
per = np.array([np.mean([t[p] >= 2 for p in ((0, 2, 4) if len(t) == 6 else (0, 2, 4, 6))]) for t in TT])
roll = lambda z: np.convolve(z, np.ones(100) / 100, "valid"); rg = lambda z: np.ptp(roll(z))
OUT["cotTruyen"] = dict(bienDo=r2(rg(per)), p_xaoTron=r2(np.mean([rg(rng.permutation(per)) >= rg(per) for _ in range(5000)])), tuongQuanCauLienKe=r2(np.corrcoef(per[:-1], per[1:])[0, 1]), duong=[r2(x) for x in roll(per)[::25]])
OUT["duNao"] = {}
def move(t, H): return sum(abs(H[b][0] - H[a][1]) for a, b in zip(t, t[1:])) + sum(abs(H[a][1] - H[a][0]) for a in t)
for nm, H in dict(chao=[(3.3, 3.1), (2.2, 1.6), (2.6, 2.4), (3, 4.5), (3.4, 5), (2, 1)], chao2=[(3, 3), (2, 1), (3, 1), (3, 5), (3, 5), (3, 1)]).items():
    m = {i: move(t, H) / len(t) for i, t in enumerate(TT, 1)}; o = sorted(m, key=lambda i: -m[i]); OUT["duNao"][nm] = dict(nhieu=[[i, L[i - 1], r2(m[i], 2)] for i in o[:5]], it=[[i, L[i - 1], r2(m[i], 2)] for i in o[-5:]],
        hang2522=[1 + sum(m[j] < m[2522] for j in m if len(TT[j - 1]) == 8), 1627], hang2667=[1 + sum(m[j] > m[2667] for j in m), 3254])
OUT["roa"] = [[s["w"], s["n"]] for s in S if s["on"] in ("r", "n") and s["g"] and s["st"]]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "phathien.js"), "w", encoding="utf-8") as fo:
    fo.write("/* Generated by nghien-cuu/phan_tich.py; meaning of each block: nghien-cuu/PHAT-HIEN.md */\nwindow.PHATHIEN=" + json.dumps(OUT, ensure_ascii=False, separators=(",", ":"), default=lambda x: x.item()) + ";\n")
if __name__ == "__main__":
    for k, v in OUT.items(): print("##", k, json.dumps(v, ensure_ascii=False, default=lambda x: x.item())[:2300])
