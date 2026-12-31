#!/usr/bin/env python3
"""python3 dev/sound-measure.py <dir> <regexp> [png] - LUFS, peaks (4x), band balance, attack, decay; optional sheet of spectrograms"""
import sys, re, glob, os, numpy as np
from scipy import signal as sg
from scipy.io import wavfile
def kw(x, sr): return sg.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], sg.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=0), axis=0)
def st(x, sr, w=.4, h=.1): p = np.concatenate([[0], np.cumsum((kw(x, sr) ** 2).sum(1))]); i = np.arange(0, max(1, len(x) - int(w * sr)), int(h * sr)); return -.691 + 10 * np.log10(np.maximum((p[np.minimum(i + int(w * sr), len(x))] - p[i]) / (w * sr), 1e-12))
def integ(x, sr): b = st(x, sr); b = b[b > -70]; e = 10 ** (b / 10); return 10 * np.log10(e[b > 10 * np.log10(e.mean()) - 10].mean()) if len(b) else -99
F = [f for f in sorted(glob.glob(sys.argv[1] + '/*.wav')) if re.search(sys.argv[2], os.path.basename(f))]
if __name__ == '__main__':
    print('%-12s %5s %6s %6s %6s | %5s %5s %5s %5s %5s %5s | %6s %5s' % ('file', 'sec', 'LUFS', 'maxM', 'TP', '<120', '-250', '-800', '-2k5', '-6k', '>6k', 'phone', 'L/R'))
    X = []
    for f in F:
        sr, x = wavfile.read(f); x = x.astype(float); x = np.stack([x, x], 1) if x.ndim == 1 else x; m = x.mean(1)
        tp = np.abs(sg.resample_poly(x, 4, 1, axis=0)).max(); fr, P = sg.welch(m, sr, nperseg=8192 if len(m) > 8192 else len(m)); P /= P.sum() + 1e-20
        B = [10 * np.log10(P[(fr >= a) & (fr < b)].sum() + 1e-9) for a, b in [(20, 120), (120, 250), (250, 800), (800, 2500), (2500, 6000), (6000, 24000)]]
        hp = sg.sosfilt(sg.butter(4, 250, 'high', fs=sr, output='sos'), x, axis=0); M = st(x, sr).max()
        print('%-12s %5.1f %6.1f %6.1f %6.1f | %5.1f %5.1f %5.1f %5.1f %5.1f %5.1f | %6.1f %5.2f' % (os.path.basename(f)[:-4], len(m) / sr, integ(x, sr), M, 20 * np.log10(tp + 1e-9), *B, st(hp, sr).max() - M, np.corrcoef(x.T)[0, 1])); X.append((f, sr, m))
    if len(sys.argv) > 3:
        import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
        long = len(X[0][2]) / X[0][1] > 20; c = 1 if long else 4; r = -(-len(X) // c); fig, ax = plt.subplots(r * 2, c, figsize=(19, (3.4 if long else 3.2) * r), squeeze=False, gridspec_kw={'height_ratios': [1, 3] * r})
        for i, (f, sr, m) in enumerate(X):
            a, b = ax[i // c * 2][i % c], ax[i // c * 2 + 1][i % c]; t = np.arange(len(m)) / sr; a.plot(t[::4], m[::4], lw=.4, c='k'); a.set_title(os.path.basename(f)[:-4], fontsize=9); a.set_xlim(0, t[-1]); a.set_xticks([])
            n = 4096 if long else 1024; q, u, Z = sg.spectrogram(m, sr, nperseg=n, noverlap=n * 3 // 4 if not long else n // 2); b.pcolormesh(u, q[1:], 10 * np.log10(Z[1:] + 1e-14), vmin=-115, vmax=-45, cmap='magma', shading='auto', rasterized=True); b.set_yscale('log'); b.set_ylim(30, 20000)
        plt.tight_layout(pad=.3); plt.savefig(sys.argv[3], dpi=75)
