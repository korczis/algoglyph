"""Writes numpy.txt: spectra by waveglass's numpy implementation, the reference
src/dsp/spectrum.rs is held to. Run with a checkout of https://github.com/korczis/waveglass:

    uv run --no-project --with numpy==2.3.5 python numpy.py <waveglass>/server/dsp.py > numpy.txt

With --bench it times that implementation instead of writing (just dsp-bench).
"""
import hashlib
import importlib.util
import sys
import time
from pathlib import Path

# this file is named after the library: keep its directory off the path numpy is found on
sys.path = [p for p in sys.path if Path(p or ".").resolve() != Path(__file__).resolve().parent]
import numpy as np  # noqa: E402

# name, size, bins, blocks, seed, noise amplitude, tones (cycles per sample, amplitude)
CASES = [
    ("reduced", 4096, 256, 3, 7, 0.004, [(0.1953125, 0.5), (-0.29303, 0.05), (0.0, 0.2)]),
    ("whole", 256, 256, 5, 11, 0.02, [(0.3017, 0.3), (0.3417, 0.2), (-0.41, 0.01)]),
    ("short", 128, 1024, 2, 13, 0.05, [(-0.2, 0.25)]),
]


def load(path):
    spec = importlib.util.spec_from_file_location("waveglass_dsp", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def signal(n, seed, noise, tones):
    """Tones and uniform noise from a 32-bit congruential generator, on a 16-bit grid."""
    s = seed
    iq = np.zeros((n, 2))
    for i in range(n):
        for part in range(2):
            s = (s * 1664525 + 1013904223) % 2**32
            iq[i, part] = noise * ((s >> 8) / 2**24 * 2.0 - 1.0)
    t = np.arange(n)
    for f, amp in tones:
        iq[:, 0] += amp * np.cos(2 * np.pi * f * t)
        iq[:, 1] += amp * np.sin(2 * np.pi * f * t)
    q = np.floor(iq * 32768.0 + 0.5)
    check = int(((q[:, 0] - q[:, 1]) * (t % 97 + 1)).sum())
    return ((q[:, 0] + 1j * q[:, 1]) / 32768.0).astype(np.complex64), check


def write(dsp, path):
    digest = hashlib.sha256(Path(path).read_bytes()).hexdigest()
    print(f"# by numpy.py with numpy {np.__version__} and waveglass server/dsp.py, sha256 {digest}")
    print("# input: size bins blocks seed noise checksum; tone: cycles per sample, amplitude;")
    print("# db: dBFS; peak: bin, frequency at a rate of 1 around 0, dBFS")
    for name, size, bins, blocks, seed, noise, tones in CASES:
        x, check = signal(size * blocks, seed, noise, tones)
        db = dsp.power_spectrum_db(x.reshape(blocks, size), dsp.window(size))
        db = dsp.decimate_bins(db, bins)
        print(f"case {name}")
        print(f"input {size} {bins} {blocks} {seed} {noise} {check}")
        for f, amp in tones:
            print(f"tone {f} {amp}")
        print("db", *(f"{v:.4f}" for v in db))
        print(f"floor {np.median(db):.4f}")
        for p in dsp.find_peaks(db, 0.0, 1.0):
            print(f"peak {p['bin']} {p['hz']!r} {p['db']}")


def bench(dsp):
    rate, n = 8e6, 1 << 20
    x = np.random.default_rng(3).standard_normal((n, 2)).astype(np.float32)
    x = np.ascontiguousarray(x * 0.1).view(np.complex64).reshape(-1)
    for size in (1024, 2048, 4096, 8192, 16384):
        win, best = dsp.window(size), float("inf")
        for _ in range(10):
            start = time.perf_counter()
            # the server's own call: one read of 131072 samples, or here eight, as rows
            db = dsp.decimate_bins(dsp.power_spectrum_db(x.reshape(-1, size), win))
            dsp.find_peaks(db, 0.0, rate)
            best = min(best, time.perf_counter() - start)
        print(f"numpy {np.__version__}, size {size}: {n / best / 1e6:.0f} MS/s, "
              f"{n / best / rate:.1f} times real time at 8 MS/s")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--bench"]
    if len(args) != 1:
        sys.exit(__doc__)
    if "--bench" in sys.argv:
        bench(load(args[0]))
    else:
        write(load(args[0]), args[0])
