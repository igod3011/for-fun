"""Acoustic checks of voice.js with Praat (parselmouth). usage: python do.py <workdir>
Prints: F0 of the six tones, durations, voice breaks, formants vs. targets, loudness spread, clipping, clicks, speed."""
import sys, os, json, subprocess, numpy as np, parselmouth as pm
from scipy.io import wavfile
from scipy.signal import lfilter
HERE = os.path.dirname(os.path.abspath(__file__)); W = sys.argv[1]
def ve(lines, d, *a):
    d = os.path.join(W, d)
    r = subprocess.run(['node', os.path.join(HERE, 'ket.js'), d, *a], input='\n'.join(lines) + '\n', text=True, capture_output=True, check=True)
    return d, json.load(open(d + '/moc.json'))['moc'], r.stdout.strip()
TEN = 'ngang huyền hỏi ngã sắc nặng'.split()
BO = ['ma mà mả mã má mạ', 'la là lả lã lá lạ', 'vân vần vẩn vẫn vấn vận', 'biên biền biển biễn biến biện', 'dông dồng dổng dỗng dống dộng', 'lai lài lải lãi lái lại']
A = [w for b in BO for w in b.split()]; d, M, _ = ve(A, 'do_t')
print('## F0 (nửa cung so với giọng gốc 172 Hz; Praat đo lại từ âm thanh) tại 5/25/50/75/95% vần')
for t in range(6):
    R = []; D = []; B = []; I = []
    for b in range(len(BO)):
        i = b * 6 + t; m = M[i][0]; s = pm.Sound(f'{d}/{i}.wav'); p = s.to_pitch_ac(time_step=.005, pitch_floor=55, pitch_ceiling=420)
        R.append([12 * np.log2(p.get_value_at_time(m['tr'] + (m['b'] - m['tr']) * x) / 172) for x in (.05, .25, .5, .75, .95)]); D.append((m['b'] - m['tr']) * 1000)
        pp = pm.praat.call(s, 'To PointProcess (periodic, cc)', 55, 420); rep = pm.praat.call([s, p, pp], 'Voice report', m['a'], m['b'], 55, 420, 1.3, 1.6, .03, .45)
        B.append(int(rep.split('Number of voice breaks: ')[1].split()[0])); v = rep.split('Mean harmonics-to-noise ratio: ')[1].split()[0]; I.append(float(v) if v[0] in '-0123456789' else np.nan)
    print(f'{TEN[t]:6s}', ' '.join('  -- ' if np.isnan(x).all() else f'{np.nanmedian(x):+5.1f}' for x in np.array(R).T), f'| dài vần {np.mean(D):.0f} ms | ngắt giọng {np.mean(B):.1f} | HNR {np.nanmean(I):.0f} dB')
V = dict(zip('i ê e a ơ ư u ô o'.split(), 'i e ɛ aː ɤ ɯ u o ɔ'.split())); d, M, _ = ve([k for k in V], 'do_v')
tab = json.loads(subprocess.run(['node', '-e', f'const T=require("{HERE}/../../voice.js");console.log(JSON.stringify([T.bang.NA,T.NUM.f1,T.NUM.f2,T.GIONG.dem.k]))'], capture_output=True, text=True).stdout)
print('\n## Nguyên âm: F1/F2/F3 đo (Burg) so với đích'); err = []
for i, (k, v) in enumerate(V.items()):
    s = pm.Sound(f'{d}/{i}.wav'); m = M[i][0]; f = s.to_formant_burg(maximum_formant=5400, window_length=.03); t = (m['tr'] + m['b']) / 2
    a = [np.median([f.get_value_at_time(j, t + q) for q in np.linspace(-.04, .04, 9)]) for j in (1, 2, 3)]; g = [tab[0][v][0] * tab[1] * tab[3], tab[0][v][1] * tab[2] * tab[3], tab[0][v][2] * tab[3]]
    err.append([abs(x / y - 1) * 100 for x, y in zip(a, g)]); print(f'{k:2s} {a[0]:5.0f} {a[1]:5.0f} {a[2]:5.0f}   đích {g[0]:5.0f} {g[1]:5.0f} {g[2]:5.0f}')
print('sai số trung vị %:', np.median(err, 0).round(1))
R = 'a ă â e ê i o ô ơ u ư'.split(); ON = 'b đ m n nh ng ph v x s d r l t th ch tr c kh g h'.split(); C = ' n m ng i'.split(' ')
L = [o + r for o in ON for r in 'a ô u ươi ân ang ong inh oa ap ich'.split() if not (o in ('c', 'ng', 'g') and r in ('inh', 'ich', 'oa'))]
T5 = lambda w: w[:-2] + w[-2:].translate(str.maketrans('ai', 'áí')) if w[-1] in 'phtc' and w[-2:] in ('ap', 'ch') else w
L = [w.replace('ich', 'ích').replace('ap', 'áp') for w in L]; d, M, spd = ve(L, 'do_k')
def lufs(x, r):  # K-weighted level, rough (48k coefs re-derived as simple hp+shelf), gated 20 ms blocks
    y = lfilter([1, -1], [1, -np.exp(-2 * np.pi * 60 / r)], x); y = y + .6 * lfilter([1, -1], [1, -np.exp(-2 * np.pi * 1500 / r)], y); n = r // 50
    e = np.array([np.mean(y[i:i + n] ** 2) for i in range(0, len(y) - n, n)]); e = e[e > e.max() * .03]; return 10 * np.log10(e.mean())
Q = []; pk = []; dau = []; dc = []
for i in range(len(L)):
    r, x = wavfile.read(f'{d}/{i}.wav'); x = x / 32768; Q.append(lufs(x, r)); pk.append(abs(x).max()); dau.append(max(abs(x[0]), abs(x[-1]))); dc.append(abs(x.mean()))
Q = np.array(Q); print(f'\n## {len(L)} âm tiết: độ to lệch chuẩn {Q.std():.2f} dB, khoảng 5-95% {np.percentile(Q,95)-np.percentile(Q,5):.1f} dB; đỉnh cao nhất {max(pk):.3f}; mẫu đầu/cuối lớn nhất {max(dau):.4f}; DC {max(dc):.4f}')
o = Q.argsort(); print('nhỏ nhất:', [L[i] for i in o[:6]], 'to nhất:', [L[i] for i in o[-6:]]); print('tốc độ:', spd)
