"""Procedural audio for Apex Horizon 170: engine loops per engine type (pitch-shifted in game by rpm),
tyre squeal, wind, rain, thunder, gravel, blow-off, beeps. All synthesised here, so no licence issues."""
import numpy as np, wave, os
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'audio')
rng = np.random.default_rng(7)

def save(name, x, loop=True):
    x = np.asarray(x, dtype=np.float64)
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.9
    d = (x * 32767).astype(np.int16)
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(d.tobytes())

def seamless(x, fade=0.08):
    n = int(fade * SR)
    head = x[:n].copy(); tail = x[-n:].copy()
    r = np.linspace(0, 1, n)
    x = x[:-n].copy()
    x[:n] = head * r + tail * (1 - r)
    return x

def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x); s = 0.0
    for i in range(len(x)):
        s = (1 - a) * x[i] + a * s; y[i] = s
    return y

def lp_fast(x, fc, passes=2):
    # FFT brickwall-ish low pass with soft rolloff
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (f / fc) ** (2 * passes))
    return np.fft.irfft(X, len(x))

def bp_fast(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= (1 / (1 + (lo / np.maximum(f, 1)) ** 4)) * (1 / (1 + (f / hi) ** 4))
    return np.fft.irfft(X, len(x))

T = 1.0
t = np.arange(int(SR * T)) / SR

def engine(order_hz, harmonics, half_orders=0.0, rough=0.15, noise_band=(200, 3000), whine=None, load=1.0, sub=0.0):
    """order_hz: crank rotation frequency (integer Hz); harmonics: dict multiple->amp of crank order."""
    x = np.zeros_like(t)
    for m, a in harmonics.items():
        f = order_hz * m
        ph = rng.uniform(0, 2 * np.pi)
        # small random phase wobble that still loops (integer-Hz modulator)
        x += a * np.sin(2 * np.pi * f * t + ph + rough * np.sin(2 * np.pi * 3 * t + ph))
    if half_orders:
        for m in (0.5, 1.5, 2.5, 3.5):
            f = order_hz * m
            x += half_orders * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) / m
    # combustion noise modulated by firing pulses
    fire = harmonics and max(harmonics, key=harmonics.get) or 4
    pulse = (0.5 + 0.5 * np.sin(2 * np.pi * order_hz * fire * t)) ** 3
    nz = bp_fast(rng.standard_normal(len(t)), *noise_band)
    x += rough * load * 2.5 * nz * pulse / (np.std(nz) + 1e-9) * 0.25
    if sub:
        x += sub * np.sin(2 * np.pi * order_hz * 0.5 * t)
    if whine:
        for f, a in whine:
            x += a * np.sin(2 * np.pi * f * t)
    x = np.tanh(x * (1.2 + load))  # saturation for growl
    return x

ref_rpm = 3000
crank = ref_rpm // 60  # 50 Hz
engines = {
    # name: (harmonics of crank order, half-order amp, roughness, noise band, whine, sub)
    'v8_cross':  ({1: .25, 2: .45, 4: 1.0, 8: .4, 12: .15, 16: .08}, 0.35, 0.2, (150, 2500), None, 0.2),
    'v8_flat':   ({2: .3, 4: 1.0, 8: .55, 12: .3, 16: .15}, 0.05, 0.12, (300, 4500), None, 0.0),
    'v10':       ({2.5: .4, 5: 1.0, 10: .5, 15: .25, 20: .1}, 0.1, 0.12, (300, 5000), None, 0.0),
    'i6_turbo':  ({1.5: .3, 3: 1.0, 6: .5, 9: .25, 12: .1}, 0.05, 0.14, (250, 4000), [(2900, .05), (5800, .015)], 0.0),
    'flat4_turbo': ({1: .45, 2: 1.0, 4: .45, 6: .2, 8: .1}, 0.55, 0.28, (150, 3500), [(3400, .04)], 0.25),
    'i4_turbo':  ({2: 1.0, 4: .45, 6: .25, 8: .12}, 0.15, 0.22, (200, 3800), [(3100, .05)], 0.1),
    'v6_formula': ({1.5: .25, 3: 1.0, 6: .6, 9: .35, 12: .2, 18: .1}, 0.05, 0.1, (500, 7000), [(4100, .06), (1370, .05)], 0.0),
    'hyper_hybrid': ({2: .3, 4: 1.0, 8: .5, 12: .25}, 0.04, 0.1, (300, 5000), [(1600, .12), (3200, .05)], 0.0),
}
for name, (h, ho, ro, nb, wh, sub) in engines.items():
    for load, tag in ((1.0, 'on'), (0.25, 'off')):
        hh = {m: a * (1.0 if load > .5 else (0.6 if m <= 4 else 0.35)) for m, a in h.items()}
        # make all frequencies integer Hz so the 1 s loop is seamless
        hh2 = {}
        for m, a in hh.items():
            f = round(crank * m)
            hh2[f / crank] = a
        x = engine(crank, hh2, ho, ro * (1.0 if load > .5 else 0.6), nb, wh, load, sub)
        save(f'eng_{name}_{tag}', x)

# electric motor: harmonics of motor electrical frequency + inverter whine
x = np.zeros_like(t)
for f, a in ((300, 1.0), (600, .35), (900, .2), (1500, .12), (2400, .06), (7000, .03)):
    x += a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6))
x += 0.05 * bp_fast(rng.standard_normal(len(t)), 800, 3000) / 0.1
save('eng_electric_on', np.tanh(x)); save('eng_electric_off', np.tanh(x * 0.6))

def noise_loop(dur, lo, hi, mod=None):
    n = int(SR * dur)
    x = bp_fast(rng.standard_normal(n + int(0.08 * SR)), lo, hi)
    if mod is not None:
        x *= mod(np.arange(len(x)) / SR)
    return seamless(x)

save('tyre_squeal', seamless(sum(np.sin(2 * np.pi * f * np.arange(int(SR * 2.08)) / SR + 3 * np.sin(2 * np.pi * r * np.arange(int(SR * 2.08)) / SR)) * a
                              for f, r, a in ((820, 7, 1), (1230, 11, .5), (1650, 5, .3))) * (1 + 0.6 * bp_fast(rng.standard_normal(int(SR * 2.08)), 1, 40) * 6)
                         + 0.6 * bp_fast(rng.standard_normal(int(SR * 2.08)), 600, 3000) / 0.05 * 0.02))
save('wind', noise_loop(3.0, 60, 900, lambda s: 0.7 + 0.3 * np.sin(2 * np.pi * 0.33 * s)))
save('road_rumble', noise_loop(2.0, 30, 260))
save('gravel', noise_loop(2.0, 1500, 7000, lambda s: (rng.random(len(s)) > 0.97) * 2.0 + 0.2))
save('snow_crunch', noise_loop(2.0, 400, 2500, lambda s: 0.5 + 0.5 * (np.sin(2 * np.pi * 9 * s) > 0.6)))
rain = noise_loop(4.0, 900, 12000)
drops = np.zeros(len(rain))
for _ in range(900):
    p = rng.integers(0, len(rain) - 400); drops[p:p + 400] += np.exp(-np.arange(400) / 40) * np.sin(np.arange(400) * rng.uniform(0.3, 1.2)) * rng.uniform(0.3, 1)
save('rain', rain / np.std(rain) * 0.3 + drops * 0.4)
rr = noise_loop(3.0, 150, 2500)
save('rain_roof', rr / np.std(rr) * 0.3 + 0.4 * drops[:len(rr)])
# thunder: long low rumble with cracks
n = int(SR * 7)
th = lp_fast(rng.standard_normal(n), 120) * np.exp(-np.arange(n) / (SR * 1.8))
crack = bp_fast(rng.standard_normal(n), 300, 5000) * np.exp(-np.arange(n) / (SR * 0.25))
th = th / np.std(th[:SR]) + crack / np.std(crack[:SR // 4]) * 0.5
th *= np.minimum(1, np.arange(n) / (0.03 * SR))
save('thunder', th, loop=False)
# blow-off valve flutter
n = int(SR * 0.7)
s = np.arange(n) / SR
bov = bp_fast(rng.standard_normal(n), 800, 6000) * np.exp(-s / 0.18) * (0.6 + 0.4 * np.sin(2 * np.pi * 26 * s))
save('blowoff', bov, loop=False)
# backfire pop
n = int(SR * 0.25); s = np.arange(n) / SR
save('backfire', lp_fast(rng.standard_normal(n), 900) * np.exp(-s / 0.03), loop=False)
# impact / scrape
n = int(SR * 0.6); s = np.arange(n) / SR
save('impact', (lp_fast(rng.standard_normal(n), 400) * 2 + bp_fast(rng.standard_normal(n), 1500, 6000)) * np.exp(-s / 0.09), loop=False)
save('scrape', noise_loop(1.5, 1500, 9000, lambda s: 0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 13 * s))))
# UI and countdown beeps
for name, f, d in (('beep_lo', 660, 0.18), ('beep_hi', 1320, 0.45), ('ui_click', 1800, 0.04), ('ui_move', 1100, 0.03)):
    n = int(SR * d); s = np.arange(n) / SR
    save(name, np.sin(2 * np.pi * f * s) * np.minimum(1, (d - s) / 0.02) * np.minimum(1, s / 0.004), loop=False)
print('audio done', sorted(os.listdir(OUT)))
