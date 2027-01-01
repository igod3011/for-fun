# python3 dev/sound-measure.py <outDir> [png] – loudness and true peak (ffmpeg), clicks, tuning of the lead, onsets at the cues, balance of the bands, spectrograms
import sys, glob, json, re, subprocess, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, resample_poly
d = sys.argv[1]
for f in sorted(glob.glob(d + '/*.wav')):
    sr, x = wavfile.read(f); J = json.load(open(f[:-4] + '.json')); m = x.mean(1); n = len(m)
    e = subprocess.run(['ffmpeg', '-nostats', '-hide_banner', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    I = re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1]; LR = re.findall(r'LRA:\s+(-?[\d.]+)', e)[-1]; tp = re.findall(r'Peak:\s+(-?[\d.]+|-inf)', e)[-1]
    # a click = energy above 14 kHz far above its surroundings and not at a percussive event
    h = sosfiltfilt(butter(4, 14000, 'hp', fs=sr, output='sos'), m); k = sr // 500; E = np.array([np.sqrt(np.mean(h[i:i + k] ** 2)) for i in range(0, n - k, k)]); L = np.array([np.median(E[max(0, i - 20):i + 20]) for i in range(len(E))]); T = [q[2] for q in J['hits']]
    cl = [round(i / 500, 3) for i in range(len(E)) if E[i] > 12 * L[i] + 2e-4 and min(abs(i / 500 - t) for t in T) > 0.02 and not 0 <= i / 500 - 0 < .004]
    # lead tuning: strongest partial near the note, cents
    c = []
    for q in J['notes']:
        a, b = int((q['t'] + .09) * sr), int(min(q['e'] - .05, q['t'] + .6) * sr)
        if b - a < .15 * sr: continue
        s = np.abs(np.fft.rfft(m[a:b] * np.hanning(b - a), 2 ** 19)); f0 = 440 * 2 ** ((q['m'] - 69) / 12); lo, hi = int(f0 * .97 * 2 ** 19 / sr), int(f0 * 1.03 * 2 ** 19 / sr); p = lo + np.argmax(s[lo:hi]); c.append(1200 * np.log2(p * sr / 2 ** 19 / f0))
    # onset measured at each cue: steepest rise of the full-band energy within 90 ms
    k = sr // 1000; en = np.sqrt(np.convolve(m ** 2, np.ones(6 * k) / 6 / k, 'same'))[::k]; lg = np.log(en + 1e-4); fl = np.maximum(0, lg[6:] - lg[:-6]); on = []
    for q in J['cue']:
        i = int(q['t'] * 1000); a = max(0, i - 90); on.append(a + 3 + int(np.argmax(fl[a:i + 90])) - i)
    S = np.abs(np.fft.rfft(m * np.hanning(n))) ** 2; F = np.fft.rfftfreq(n, 1 / sr); tot = S.sum(); B = [10 * np.log10(S[(F >= a) & (F < b)].sum() / tot + 1e-12) for a, b in [(20, 120), (120, 400), (400, 1500), (1500, 5000), (5000, 16000)]]
    print(f.split('/')[-1][:-4].ljust(6), 'LUFS', I, 'LRA', LR, 'TP', tp, 'clicks', len(cl), cl[:4], 'cents %.0f..%.0f' % (min(c or [0]), max(c or [0])), 'onset-cue ms', on, 'bands', ' '.join('%.0f' % b for b in B), 'first/last %.1e %.1e' % (abs(m[0]), abs(m[-1])), 'tail rms dB @-0.5s %.0f -0.1s %.0f' % tuple(20 * np.log10(np.sqrt(np.mean(m[n - int(a * sr):n - int(a * sr) + 2400] ** 2)) + 1e-9) for a in (.5, .1)), 'corr %.2f' % np.corrcoef(x[:, 0], x[:, 1])[0, 1])
    if len(sys.argv) > 2:
        import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
        fig, A = plt.subplots(2, 1, figsize=(16, 9), gridspec_kw={'height_ratios': [1, 4]}, sharex=True); t = np.arange(n) / sr; A[0].plot(t[::20], m[::20], lw=.4); A[1].specgram(m, NFFT=4096, Fs=sr, noverlap=3072, cmap='magma', vmin=-130, vmax=-35); A[1].set_yscale('log'); A[1].set_ylim(50, 16000)
        for q in J['cue']: [a.axvline(q['t'], color='c' if q['loai'] == 'cham' else 'lime', lw=.8) for a in A]
        plt.tight_layout(); plt.savefig(f[:-4] + '.png', dpi=70); plt.close()
