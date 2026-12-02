#!/usr/bin/env python3
"""Mixes the soundtrack for «НЕ МАМА»: voice lines + SFX + synthesized clock/heartbeat/ringing.
Usage: python3 mix.py  -> build/soundtrack.wav (48 kHz stereo, length = END)"""
import subprocess, os, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly

SR = 48000
END = 120.8
ROOT = os.path.dirname(os.path.abspath(__file__))
N = int(END * SR)
mix = np.zeros((N, 2), np.float32)
rng = np.random.default_rng(7)

def load(name):
    p = os.path.join(ROOT, 'audio', name)
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()

def db(x): return 10 ** (x / 20)
def lp(x, f, order=4): return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x, axis=0).astype(np.float32)
def hp(x, f, order=2): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x, axis=0).astype(np.float32)
def norm(x, peak_db=-1.0):
    m = np.abs(x).max()
    return x * (db(peak_db) / m) if m > 0 else x
def pitch(x, factor):  # factor < 1 -> lower & slower
    up, down = int(round(1000 / factor)), 1000
    return resample_poly(x, up, down, axis=0).astype(np.float32)
_ir = None
def reverb(x, wet=0.3, size=1.2):
    n = int(size * SR); t = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)).astype(np.float32) * np.exp(-t * 5.5 / size)[:, None]
    ir[:, 1] = np.roll(ir[:, 1], 97)
    ir = lp(ir, 5000) * 0.05
    y = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x) + n // 2] for c in range(2)], 1)
    xx = np.pad(x, ((0, len(y) - len(x)), (0, 0)))
    return (xx * (1 - wet) + y * wet * 3).astype(np.float32)
def fade(x, fi=0.01, fo=0.05):
    n = len(x); a = np.ones(n, np.float32)
    k = min(n, int(fi * SR)); a[:k] = np.linspace(0, 1, k)
    k = min(n, int(fo * SR)); a[n - k:] = np.minimum(a[n - k:], np.linspace(1, 0, k))
    return x * a[:, None]
def place(x, t0, gain_db=0.0, pan=0.0):
    i0 = int(round(t0 * SR)); g = db(gain_db)
    if i0 < 0: x = x[-i0:]; i0 = 0
    n = min(len(x), N - i0)
    if n <= 0: return
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    mix[i0:i0 + n, 0] += x[:n, 0] * g * l * 1.414
    mix[i0:i0 + n, 1] += x[:n, 1] * g * r * 1.414
def seg(x, a, b): return x[int(a * SR):int(b * SR)]
def env(keys):  # piecewise-linear dB envelope over the whole timeline
    t = np.arange(N) / SR; ks = np.array(keys)
    return db(np.interp(t, ks[:, 0], ks[:, 1])).astype(np.float32)
def loop_to(x, length, xf=1.0):
    out = np.zeros((length, 2), np.float32); n = len(x); k = int(xf * SR); pos = 0
    ramp = np.linspace(0, 1, k, dtype=np.float32)[:, None]
    while pos < length:
        c = x.copy(); c[:k] *= ramp; c[-k:] *= ramp[::-1]
        m = min(n, length - pos); out[pos:pos + m] += c[:m]; pos += n - k
    return out

# ---------------- ambience ----------------
rain_in = norm(load('sfx/rain_in.mp3'), -6)
rain_out = norm(load('sfx/rain_out.mp3'), -6)
bed_rain = loop_to(rain_in, N)
mix += bed_rain * env([[0, -60], [1.5, -4], [9, -4], [12, -10], [16, -14], [24, -20], [72.5, -20], [72.8, -16], [82, -16], [86.4, -10], [89.6, -8], [101, -6], [101.6, -40], [120.8, -60]])[:, None]
kitchen_rain = lp(bed_rain, 2200)
mix += kitchen_rain * env([[0, -80], [20, -80], [26, -18], [72, -18], [82, -22], [86, -80], [120.8, -80]])[:, None]
out_rain = loop_to(rain_out, N)
mix += out_rain * env([[0, -80], [100.9, -80], [101.3, -14], [104.3, -10], [105.2, -6], [107.4, -12], [109, -8], [116.6, -8], [117.6, -40], [120.8, -80]])[:, None]

thunder = norm(load('sfx/thunder.mp3'), -3)
place(thunder, 1.25 - 1.6, -8); place(thunder, 72.75 - 1.6, -6); place(lp(thunder, 1500), 110.2 - 1.4, -3)

drone = norm(load('sfx/drone.mp3'), -3)
place(fade(drone, 3, 2), 40.8, -8); place(fade(drone, 2, 3), 56.0, -10)
place(fade(drone, 0.2, 2), 72.6, -8)
place(fade(drone, 1, 3), 86.0, -12)
place(fade(drone, 2, 4), 107.4, -16)

# ---------------- house sounds ----------------
# clock ticks (synth), audible in the kitchen; louder in the silence; stop at 65 s
def tick(hi):
    n = int(0.05 * SR); t = np.arange(n) / SR
    s = (rng.standard_normal(n) * np.exp(-t * 180) + np.sin(2 * np.pi * (2600 if hi else 2100) * t) * np.exp(-t * 120) * 0.6).astype(np.float32)
    return np.stack([s, s], 1) * 0.5
for s in range(16, 65):
    g = -34 if s < 24 else (-26 if s < 36 else -15)
    place(tick(s % 2 == 0), s + 0.0, g, pan=-0.3)
# stirring ladle until 36.8 (hard stop)
ladle = norm(load('sfx/ladle.mp3'), -3)
st = loop_to(seg(ladle, 1.0, 11.0), int(22 * SR), 0.5)
st *= env([[0, -40], [8, -30], [13, -22], [22, -20]])[:len(st), None]
st = fade(st, 0.5, 0.03)
place(st[:int((36.8 - 14.8) * SR)], 14.8, -4)
bubble = norm(load('sfx/bubble.mp3'), -3)
bb = fade(seg(bubble, 0, 15), 1, 2)
place(bb * env([[0, -12], [5, -6], [9, -4], [12, -10], [15, -20]])[:len(bb), None], 41.5, -12)
bell = norm(load('sfx/bell.mp3'), -1)
place(reverb(bell, 0.25, 1.5), 49.4 - 0.24, -10)
# footsteps & creaks
steps = norm(load('sfx/steps.mp3'), -3)
place(fade(seg(steps, 0.8, 11.2), 0.3, 0.5), 5.6, -18)
place(fade(seg(steps, 3.0, 7.0), 0.2, 0.5), 24.0, -20)
place(fade(seg(steps, 5.0, 9.0), 0.2, 0.5), 41.3, -20)
place(fade(seg(steps, 2.0, 3.5), 0.05, 0.3), 68.4, -16)
creak = norm(load('sfx/creak.mp3'), -2)
for i in range(12):
    c = fade(seg(creak, 0.0, 0.55 if i % 3 else 1.5), 0.005, 0.15)
    c = pitch(c, 0.9 + 0.2 * rng.random())
    place(c, 16.4 + 0.65 * i, -14 - 4 * rng.random(), pan=0.1)
# phone
phone = norm(load('sfx/phone.mp3'), -2)
place(phone, 57.43 - 0.33, -10)
# lights die
bulb = norm(load('sfx/bulb.mp3'), -2)
place(fade(bulb, 0.8, 0.05), 72.6 - 5.35, -12)
stinger = norm(load('sfx/stinger.mp3'), -1)
place(stinger, 72.6 - 0.19, -6); place(stinger, 102.1 - 0.19, -5); place(lp(stinger, 900), 117.45, -8)
bones = norm(load('sfx/bones.mp3'), -1)
for t0, g in [(73.4 - 1.16, -5), (76.3 - 1.16, -6), (78.8 - 1.16, -5)]: place(reverb(bones, 0.2, 0.8), t0, g)
# chase
run = norm(load('sfx/run.mp3'), -2)
place(fade(run, 0.05, 0.6), 82.1, -8)
scuttle = norm(load('sfx/scuttle.mp3'), -2)
place(scuttle, 84.1 - 1.4, -6, pan=0.5); place(lp(scuttle, 1800), 91.6, -14); place(lp(scuttle, 1200), 99.6, -16)
slam = norm(load('sfx/slam.mp3'), -1)
place(slam, 89.6 - 1.31, -2)
bang = norm(load('sfx/bang.mp3'), -1)
place(bang, 90.4 - 0.95, -2)
nails = norm(load('sfx/nails.mp3'), -2)
place(nails, 93.5, -9)
window = norm(load('sfx/window.mp3'), -2)
place(window, 101.0, -8)
smash = norm(load('sfx/smash.mp3'), -1)
place(smash, 102.1 - 0.38, -1)
# fall whoosh (synth)
n = int(1.0 * SR); t = np.arange(n) / SR
wn = rng.standard_normal((n, 2)).astype(np.float32)
whoosh = lp(hp(wn, 300), 2500) * (np.sin(np.pi * t / 1.0) ** 2)[:, None] * 0.6
place(whoosh, 104.25, -6)
bush = norm(load('sfx/bush.mp3'), -0.5)
place(bush, 105.16 - 0.81, 0)
# ringing + heartbeat (synth)
n = int(4.2 * SR); t = np.arange(n) / SR
ring = (np.sin(2 * np.pi * 3800 * t) + 0.6 * np.sin(2 * np.pi * 3807 * t)) * np.exp(-t * 0.7)
ring = np.stack([ring, ring * 0.9], 1).astype(np.float32) * 0.3
place(fade(ring, 0.05, 1.5), 105.25, -20)
def thump(f=55, dur=0.18):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t * (1 - t * 1.2)) * np.exp(-t * 22); return np.stack([s, s], 1).astype(np.float32)
for k in range(6):
    tb = 105.4 + k * 0.62
    place(thump(), tb, -4 - k * 1.5); place(thump(48, 0.15), tb + 0.2, -9 - k * 1.5)
# cat, car
meow = norm(load('sfx/meow.mp3'), -1)
place(meow, 112.7 - 0.59, -8, pan=0.6)
hiss = norm(load('sfx/hiss.mp3'), -1)
place(hiss, 113.85 - 0.87, -4, pan=0.5)
car = norm(load('sfx/car.mp3'), -2)
cseg = fade(seg(car, 2.0, 7.4), 1.0, 0.8)
place(cseg, 114.0, -12, pan=-0.3)

# ---------------- voices ----------------
def vo(name, t0, gain, peak=-1, muffle=None, rev=None, pf=None, pan=0.0):
    x = norm(load('raw/' + name + '.mp3'), peak)
    if pf: x = pitch(x, pf)
    if muffle: x = lp(x, muffle)
    if rev: x = reverb(x, *rev)
    place(x, t0, gain, pan)
vo('m1_call', 2.2, -9, muffle=1600, rev=(0.45, 1.6))
lull = norm(load('raw/m0_lullaby.mp3'), -1)
lull = reverb(lp(lull, 3200), 0.35, 1.3)
lull = lull * np.linspace(db(-10), db(-3), len(lull), dtype=np.float32)[:, None]
place(lull, 20.3, -3, pan=-0.1)
vo('m2_ready', 27.6, -3, rev=(0.18, 0.9), pan=-0.1)
vo('s1_where', 32.4, -2, rev=(0.08, 0.6))
vo('s2_murzik', 50.4, -5, rev=(0.06, 0.5))
vo('s3_what', 53.0, -2, rev=(0.08, 0.6))
vo('s4_notmom', 68.8, -6, rev=(0.08, 0.6))
vo('s5_breath', 82.6, -6)
vo('m3_cold', 95.0, -6, muffle=2400, rev=(0.3, 1.0), pf=0.9)

# ---------------- master ----------------
mix = hp(mix, 30)
peak = np.abs(mix).max()
mix = np.tanh(mix / peak * 1.6) / np.tanh(1.6) * db(-1)
os.makedirs(os.path.join(ROOT, 'build'), exist_ok=True)
outp = os.path.join(ROOT, 'build', 'soundtrack.wav')
pcm = (np.clip(mix, -1, 1) * 32767).astype('<i2')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', outp], input=pcm.tobytes(), check=True)
print('wrote', outp, f'{N / SR:.1f}s')
