"""Suara reels "Tanya Cepat" -> mix.wav (48 kHz stereo, tepat DUR detik). Suara Ridwan paling depan; ketukan kapur pelan di setiap
pergantian adegan. Tanpa musik latar (pilihan pemilik untuk semua video SABIHA).
Jalankan dari akar pustaka film:  KERJA_DIR=<kerja> $LIB/.venv/bin/python cetakan-cepat/audio.py"""
import sys, os, json
HERE = os.environ['KERJA_DIR']; TPL = os.path.dirname(os.path.abspath(__file__)); LIB = os.environ.get('LIB') or os.path.expanduser('~/lemo-opuscar')
FOLEY = os.path.join(os.path.dirname(TPL), 'cetakan', 'foley', 'lib')
sys.path.insert(0, LIB)
import numpy as np, soundfile as sf, soxr
from core.audio.sfx import SR, add, hp, lp

EV = json.load(open(os.path.join(HERE, 'events.json'), encoding='utf-8'))
DUR = EV['dur']; ev = EV['ev']; N = int(round(DUR * SR))
voice, fx = np.zeros((N, 2), np.float32), np.zeros((N, 2), np.float32)

for e in (e for e in ev if e['type'] == 'vo'):
    p = os.path.join(HERE, 'vo', e['id'] + '.wav')
    if not os.path.exists(p): continue
    x, sr = sf.read(p, dtype='float32')
    if x.ndim > 1: x = x.mean(1)
    x = hp(soxr.resample(x, sr, SR), 90).astype(np.float32)
    x = x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * .085
    add(voice, x, e['t'], 1.0, 0)

IDX = json.load(open(os.path.join(FOLEY, 'index.json')))
taps = [g for g in IDX if g['kind'] == 'tap']
rng = np.random.default_rng(3)
for e in (e for e in ev if e['type'] == 'tap'):
    g = taps[rng.integers(len(taps))]
    x, sr = sf.read(os.path.join(FOLEY, g['file']), dtype='float32')
    if x.ndim > 1: x = x.mean(1)
    if sr != SR: x = soxr.resample(x, sr, SR)
    x = lp(x / (np.abs(x).max() + 1e-9), 5000).astype(np.float32)
    add(fx, x * .22, max(0, e['t'] - .01), 1.0, 0)

mix = voice + fx
pk = np.abs(mix).max() + 1e-9
if pk > .8: mix = mix / pk * .8
sf.write(os.path.join(HERE, os.environ.get('MIXOUT', 'mix.wav')), mix, SR, subtype='PCM_16')
print(f'mix {DUR:.2f}s, {sum(1 for e in ev if e["type"] == "vo")} kalimat, {sum(1 for e in ev if e["type"] == "tap")} ketukan')
