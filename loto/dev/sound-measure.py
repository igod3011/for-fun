# python3 dev/sound-measure.py <outDir> [png] – integrated and loudest-400-ms loudness, true peak, clicks, tuning, bands, spectrograms
import sys, glob, json, re, subprocess, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt
d = sys.argv[1]
def cents(m, sr, q, a, b):
    i, j = int((q['t'] + a) * sr), int((q['t'] + b) * sr); N = 2 ** 19; s = np.abs(np.fft.rfft(m[i:j] * np.hanning(j - i), N)); f0 = 440 * 2 ** ((q['m'] - 69) / 12); v = []
    for h in (1, 2, 3): lo, hi = int(f0 * h * .965 * N / sr), int(f0 * h * 1.035 * N / sr); p = lo + np.argmax(s[lo:hi]); v.append((s[p], 1200 * np.log2(p * sr / N / f0 / h)))
    return max(v)[1]
for f in sorted(glob.glob(d + '/*.wav')):
    sr, x = wavfile.read(f); J = json.load(open(f[:-4] + '.json')); m = x.mean(1); n = len(m); k0 = f.split('/')[-1][:-4]
    if k0.startswith('i_'): print(k0, 'cents', ' '.join('%d:%.0f' % (q['m'], cents(m, sr, q, .08, min(.45, q['n'] - .03))) for q in J['notes'])); continue
    e = subprocess.run(['ffmpeg', '-nostats', '-hide_banner', '-i', f, '-af', 'ebur128=peak=true:framelog=verbose', '-v', 'verbose', '-f', 'null', '-'], capture_output=True, text=True).stderr
    I = re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1]; tp = re.findall(r'Peak:\s+(-?[\d.]+|-inf)', e)[-1]; M = max([float(v) for v in re.findall(r'M:\s*(-?[\d.]+)', e)] or [0])
    h = sosfiltfilt(butter(4, 13000, 'hp', fs=sr, output='sos'), m); k = sr // 500; E = np.array([np.sqrt(np.mean(h[i:i + k] ** 2)) for i in range(0, n - k, k)]); L = np.array([np.median(E[max(0, i - 20):i + 20]) for i in range(len(E))]); cl = [round(i / 500, 2) for i in range(len(E)) if E[i] > 14 * L[i] + 3e-4]
    S = np.abs(np.fft.rfft(m * np.hanning(n))) ** 2; F = np.fft.rfftfreq(n, 1 / sr); tot = S.sum(); B = [10 * np.log10(S[(F >= a) & (F < b)].sum() / tot + 1e-12) for a, b in [(20, 120), (120, 400), (400, 1500), (1500, 5000), (5000, 16000)]]
    a = np.where(np.abs(m) > 1e-3)[0]; print(k0.ljust(16), 'LUFS', I, 'Mmax', M, 'TP', tp, 'sounds %.2f..%.2f' % ((a[0] / sr, a[-1] / sr) if len(a) else (0, 0)), 'DC %.0e' % abs(m.mean()), 'hf bursts', len(cl), cl[:6], 'bands', ' '.join('%.0f' % b for b in B), 'corr %.2f' % np.corrcoef(x[:, 0], x[:, 1])[0, 1], 'end %.0e' % abs(m[-1]))
    if J.get('notes'):
        c = [cents(m, sr, {'t': q['t'] + .1, 'm': q['m']}, .07, q['n'] * .9) for q in J['notes'] if q['n'] > .2 and not q['gr']]; print('   lead in the mix, cents: median %.1f, 5..95 %% %.0f..%.0f of %d' % (np.median(c), *np.percentile(c, [5, 95]), len(c)))
        k = sr // 200; en = [20 * np.log10(np.sqrt(np.mean(m[int((q['t'] + .1) * sr):int((q['t'] + 7 + .1) * sr)] ** 2))) for q in J['marks']]; print('   sections rms', ' '.join('%s %.1f' % (q['s'], v) for q, v in zip(J['marks'], en)))
    if len(sys.argv) > 2:
        import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
        fig, A = plt.subplots(2, 1, figsize=(16, 9), gridspec_kw={'height_ratios': [1, 4]}, sharex=True); t = np.arange(n) / sr; s = max(1, n // 200000); A[0].plot(t[::s], m[::s], lw=.4); w = 1024 if n < 12 * sr else 4096; A[1].specgram(m + 1e-9, NFFT=w, Fs=sr, noverlap=w * 3 // 4, cmap='magma', vmin=-140, vmax=-45); A[1].set_yscale('log'); A[1].set_ylim(50, 16000); plt.tight_layout(); plt.savefig(f[:-4] + '.png', dpi=60); plt.close()
