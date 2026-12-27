import time,numpy as np
from math import gcd
from scipy.io import wavfile
from scipy.signal import resample_poly
def load(f,sr=16000):
    r,x=wavfile.read(f); x=x.astype(np.float32)/(32768 if x.dtype==np.int16 else 1)
    if r!=sr:
        g=gcd(r,sr); x=resample_poly(x,sr//g,r//g).astype(np.float32)
    return x
