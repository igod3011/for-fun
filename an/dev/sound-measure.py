#!/usr/bin/env python3
"""python3 dev/sound-measure.py <dir> [regexp] [png]  - LUFS, dynamics, bands, phone loss, stereo, peaks, clicks, repetition, tonality."""
import sys, os, re, glob, numpy as np
from scipy import signal as sg
from scipy.io import wavfile
def k_weight(x, sr):
    b = [1.53512485958697, -2.69169618940638, 1.19839281085285]; a = [1, -1.69065929318241, 0.73248077421585]
    return sg.lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], sg.lfilter(b, a, x, axis=0), axis=0)
def blocks(y, sr, w, h):
    p = (y ** 2).sum(1); c = np.concatenate([[0], np.cumsum(p)]); i = np.arange(0, len(p) - int(w * sr) + 1, int(h * sr)); return (c[i + int(w * sr)] - c[i]) / int(w * sr)
def db(p): return -0.691 + 10 * np.log10(np.maximum(p, 1e-12))
def lufs(x, sr):
    y = k_weight(x, sr)
    if len(y) < .4 * sr: y = np.vstack([y, np.zeros((int(.4 * sr) - len(y) + 1, 2))])
    b = blocks(y, sr, .4, .1); g = b[db(b) > -70]
    if not len(g): return -99.
    g2 = g[db(g) > db(g.mean()) - 10]; return db(g2.mean())
def repetition(m, sr, lo=2.0):
    """largest normalised autocorrelation of the signal (4 kHz, whitened) at any lag above `lo` seconds, in units of its own noise"""
    f = 4000; x = sg.resample_poly(m, 1, sr // f); F = np.fft.rfft(x, 2 * len(x)); P = np.abs(F) ** 2; w = np.convolve(P, np.ones(4001) / 4001, 'same') + 1e-20; P = P / w; P[:int(60 / (f / 2) * len(P))] = 0
    ac = np.fft.irfft(P)[:len(x) // 2]; ac /= ac[0]; a = int(lo * f); seg = np.abs(ac[a:]); i = seg.argmax(); return seg[i], (i + a) / f, seg[i] / ac[a:].std()
def envrep(m, sr):
    """same for the loudness envelope (50 Hz), lags above 6 s"""
    e = np.sqrt(sg.resample_poly(sg.sosfilt(sg.butter(2, [150, 3000], 'band', fs=sr, output='sos'), m) ** 2, 1, sr // 50).clip(0)); e = sg.detrend(e); F = np.fft.rfft(e, 2 * len(e)); ac = np.fft.irfft(np.abs(F) ** 2)[:len(e) // 2]; n = np.arange(len(e), len(e) - len(ac), -1); ac = ac / n; ac /= ac[0]; i = ac[300:].argmax(); return ac[300 + i], (i + 300) / 50
d = sys.argv[1]; flt = re.compile(sys.argv[2] if len(sys.argv) > 2 else '.'); png = len(sys.argv) > 3
print('%-20s %6s %6s %6s %6s %6s %6s | %5s %5s %5s %5s %5s | %5s %6s %5s' % ('file', 'LUFS', 'med1s', 'max1s', 'min1s', 'peak', 'phone', '<150', '-300', '-1k5', '-4k', '>4k', 'L/Rco', 'clicks', 'tone'))
for f in sorted(glob.glob(d + '/*.wav')):
    n = os.path.basename(f)[:-4]
    if not flt.search(n): continue
    sr, x = wavfile.read(f); x = x.astype(float); L = lufs(x, sr); cue = n.startswith('o_'); y = k_weight(x, sr)
    s = db(blocks(y[0 if cue else 4 * sr:], sr, 1 if len(x) > 2 * sr else .4, .25)); m = x.mean(1)
    ph = np.stack([sg.sosfilt(sg.butter(4, 350, 'high', fs=sr, output='sos'), m)] * 2, 1) / 1; loss = lufs(ph, sr) - lufs(np.stack([m, m], 1), sr)
    fr, P = sg.welch(m[0 if cue else 4 * sr:], sr, nperseg=16384 if len(m) > 40000 else 4096); P /= P.sum(); B = [10 * np.log10(P[(fr >= a) & (fr < b)].sum() + 1e-12) for a, b in [(20, 150), (150, 300), (300, 1500), (1500, 4000), (4000, 24000)]]
    lp = np.log(P + 1e-15); med = sg.medfilt(lp, 61); k = (fr > 150) & (fr < 6000); tone = 4.34 * (lp - med)[k].max(); tf = fr[k][(lp - med)[k].argmax()]
    co = np.corrcoef(x[:, 0], x[:, 1])[0, 1] if x.std() > 0 else 0
    d2 = np.abs(np.diff(x, 2, axis=0)).max(1); loc = sg.medfilt(d2[::1][:sr * 60], 1); env = np.sqrt(np.convolve(d2 ** 2, np.ones(481) / 481, 'same')) + 1e-6; cl = int(((d2 / env) > 14).sum())
    print('%-20s %6.1f %6.1f %6.1f %6.1f %6.1f %6.1f | %5.1f %5.1f %5.1f %5.1f %5.1f | %5.2f %6d %4.1f@%d' % (n, L, np.median(s), s.max(), s.min(), 20 * np.log10(np.abs(x).max() + 1e-9), loss, *B, co, cl, tone, tf), end='')
    if n.startswith('long') : a, t, z = repetition(m, sr); e, et = envrep(m, sr); print('  repeat %.4f @%.2fs (%.1f sigma), envelope %.3f @%.1fs' % (a, t, z, e, et), end='')
    print()
    if png:
        import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
        fig, ax = plt.subplots(2, 1, figsize=(12, 6), gridspec_kw={'height_ratios': [3, 1]}); fq, tt, Z = sg.spectrogram(m, sr, nperseg=4096 if len(m) > 3 * sr else 1024, noverlap=2048 if len(m) > 3 * sr else 900)
        ax[0].pcolormesh(tt, fq, 10 * np.log10(Z + 1e-14), vmin=-115, vmax=-45, cmap='magma', rasterized=True); ax[0].set_yscale('log'); ax[0].set_ylim(40, 10000); ax[0].set_title(n); ax[1].plot(np.arange(len(s)) * .25, s); ax[1].set_ylim(-65, -15); ax[1].grid(); fig.tight_layout(); fig.savefig(d + '/' + n + '.png', dpi=60); plt.close(fig)
