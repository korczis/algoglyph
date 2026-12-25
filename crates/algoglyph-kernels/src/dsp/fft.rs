//! The one FFT of this module: planned once for a power-of-two size, then run in place without
//! allocating, in `f32` (the spectrum analyser) or `f64` (the measures).
//!
//! It decimates in frequency, two stages at a time (radix 4, and one radix-2 stage when the size
//! is an odd power of two), so the input is read in order and the output lies in bit-reversed
//! order: [`Fft::bin`] says where a frequency is. [`Fft::forward`] also puts it in order; a caller
//! that only sums powers skips that until it reads them. Every twiddle is computed in `f64`
//! directly, not by recurrence, and stored stage by stage, so each pass reads its own in order.

use core::ops::{Add, Mul, Sub};

/// The arithmetic the FFT needs: `f32` and `f64`.
pub trait Real:
    Copy + Default + Add<Output = Self> + Sub<Output = Self> + Mul<Output = Self>
{
    /// The nearest value of this type.
    fn of(x: f64) -> Self;
}

impl Real for f32 {
    #[inline]
    fn of(x: f64) -> Self {
        x as f32
    }
}

impl Real for f64 {
    #[inline]
    fn of(x: f64) -> Self {
        x
    }
}

/// A forward FFT of one power-of-two size, unscaled: `X[k] = sum x[n] e^(-2 pi i k n / size)`.
#[derive(Clone, Debug)]
pub struct Fft<T> {
    size: usize,
    /// For each radix-4 stage of quarter length `m`, six runs of `m`: the real and imaginary
    /// parts of `W^k`, `W^2k`, `W^3k`. The last stage (`m == 1`) needs none.
    twiddles: Vec<T>,
    /// Where each frequency lies after [`Fft::transform`].
    order: Vec<u32>,
}

impl<T: Real> Fft<T> {
    /// A plan for `size` points; `None` unless `size` is a power of two that fits 32 bits.
    pub fn new(size: usize) -> Option<Self> {
        if !size.is_power_of_two() || size > 1 << 31 {
            return None;
        }
        let mut twiddles = Vec::new();
        let mut len = size;
        while len > 4 {
            let m = len / 4;
            for power in 1..=3 {
                let angle =
                    |k: usize| -core::f64::consts::TAU * (power * k) as f64 / len as f64;
                twiddles.extend((0..m).map(|k| T::of(angle(k).cos())));
                twiddles.extend((0..m).map(|k| T::of(angle(k).sin())));
            }
            len = m;
        }
        let bits = size.trailing_zeros();
        let order = (0..size as u32)
            .map(|k| {
                if bits == 0 {
                    0
                } else {
                    k.reverse_bits() >> (32 - bits)
                }
            })
            .collect();
        Some(Self {
            size,
            twiddles,
            order,
        })
    }

    /// The number of points.
    pub fn size(&self) -> usize {
        self.size
    }

    /// The index at which [`Fft::transform`] leaves frequency `k`.
    #[inline]
    pub fn bin(&self, k: usize) -> usize {
        self.order[k] as usize
    }

    /// Transform `re` and `im` in place, leaving the frequencies in bit-reversed order
    /// ([`Fft::bin`]). Panics unless both have the plan's size.
    pub fn transform(&self, re: &mut [T], im: &mut [T]) {
        assert!(
            re.len() == self.size && im.len() == self.size,
            "need two slices of the plan's {} points",
            self.size
        );
        let (mut len, mut rest) = (self.size, &self.twiddles[..]);
        while len > 4 {
            let m = len / 4;
            let (w, next) = rest.split_at(6 * m);
            for (re, im) in re.chunks_exact_mut(len).zip(im.chunks_exact_mut(len)) {
                radix4(re, im, w);
            }
            (len, rest) = (m, next);
        }
        match len {
            4 => {
                for (re, im) in re.chunks_exact_mut(4).zip(im.chunks_exact_mut(4)) {
                    last4(re, im);
                }
            }
            2 => {
                for v in re.chunks_exact_mut(2).chain(im.chunks_exact_mut(2)) {
                    (v[0], v[1]) = (v[0] + v[1], v[0] - v[1]);
                }
            }
            _ => {}
        }
    }

    /// Transform `re` and `im` in place, the frequencies in order.
    pub fn forward(&self, re: &mut [T], im: &mut [T]) {
        self.transform(re, im);
        for (k, &j) in self.order.iter().enumerate() {
            let j = j as usize;
            if k < j {
                re.swap(k, j);
                im.swap(k, j);
            }
        }
    }
}

/// `v` as its four quarters.
#[inline(always)]
fn quarters<T>(v: &mut [T], m: usize) -> [&mut [T]; 4] {
    let (a, rest) = v.split_at_mut(m);
    let (b, rest) = rest.split_at_mut(m);
    let (c, rest) = rest.split_at_mut(m);
    [a, b, c, &mut rest[..m]]
}

/// One radix-4 butterfly pass over a block, its twiddles `w` as [`Fft::twiddles`] lays them out.
/// The slices are cut to one length first, so the loop carries no bounds check and vectorises.
#[inline]
fn radix4<T: Real>(re: &mut [T], im: &mut [T], w: &[T]) {
    let m = re.len() / 4;
    let [ar, br, cr, dr] = quarters(re, m);
    let [ai, bi, ci, di] = quarters(im, m);
    let (w1r, w) = w.split_at(m);
    let (w1i, w) = w.split_at(m);
    let (w2r, w) = w.split_at(m);
    let (w2i, w) = w.split_at(m);
    let (w3r, w3i) = w.split_at(m);
    let w3i = &w3i[..m];
    for k in 0..m {
        let (sr, si) = (ar[k] + cr[k], ai[k] + ci[k]);
        let (er, ei) = (ar[k] - cr[k], ai[k] - ci[k]);
        let (tr, ti) = (br[k] + dr[k], bi[k] + di[k]);
        // -i (b - d)
        let (fr, fi) = (bi[k] - di[k], dr[k] - br[k]);
        ar[k] = sr + tr;
        ai[k] = si + ti;
        // the frequencies 4k+2 come before 4k+1: bit-reversed order
        let (xr, xi) = (sr - tr, si - ti);
        br[k] = xr * w2r[k] - xi * w2i[k];
        bi[k] = xr * w2i[k] + xi * w2r[k];
        let (xr, xi) = (er + fr, ei + fi);
        cr[k] = xr * w1r[k] - xi * w1i[k];
        ci[k] = xr * w1i[k] + xi * w1r[k];
        let (xr, xi) = (er - fr, ei - fi);
        dr[k] = xr * w3r[k] - xi * w3i[k];
        di[k] = xr * w3i[k] + xi * w3r[k];
    }
}

/// The last radix-4 pass: four points, every twiddle 1.
#[inline(always)]
fn last4<T: Real>(re: &mut [T], im: &mut [T]) {
    let ([ar, br, cr, dr], [ai, bi, ci, di]) =
        ([re[0], re[1], re[2], re[3]], [im[0], im[1], im[2], im[3]]);
    let (sr, si, er, ei) = (ar + cr, ai + ci, ar - cr, ai - ci);
    let (tr, ti) = (br + dr, bi + di);
    let (fr, fi) = (bi - di, dr - br);
    (re[0], re[1], re[2], re[3]) = (sr + tr, sr - tr, er + fr, er - fr);
    (im[0], im[1], im[2], im[3]) = (si + ti, si - ti, ei + fi, ei - fi);
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The transform by its definition, in `f64`: the reference.
    fn dft(x: &[(f64, f64)]) -> Vec<(f64, f64)> {
        let n = x.len();
        (0..n)
            .map(|k| {
                x.iter()
                    .enumerate()
                    .fold((0.0, 0.0), |(re, im), (i, &(a, b))| {
                        let w = -core::f64::consts::TAU * (k * i % n) as f64 / n as f64;
                        let (s, c) = w.sin_cos();
                        (re + a * c - b * s, im + a * s + b * c)
                    })
            })
            .collect()
    }

    fn signal(n: usize) -> Vec<(f64, f64)> {
        let mut s = 0x9E37_79B9u32;
        let mut next = || {
            s ^= s << 13;
            s ^= s >> 17;
            s ^= s << 5;
            f64::from(s) / f64::from(u32::MAX) - 0.5
        };
        (0..n).map(|_| (next(), next())).collect()
    }

    fn worst<T: Real + Into<f64>>(n: usize) -> f64 {
        let x = signal(n);
        let plan = Fft::<T>::new(n).unwrap();
        assert_eq!(plan.size(), n);
        let mut re: Vec<T> = x.iter().map(|v| T::of(v.0)).collect();
        let mut im: Vec<T> = x.iter().map(|v| T::of(v.1)).collect();
        let (mut sr, mut si) = (re.clone(), im.clone());
        plan.forward(&mut re, &mut im);
        plan.transform(&mut sr, &mut si);
        dft(&x)
            .iter()
            .enumerate()
            .map(|(k, &(a, b))| {
                let j = plan.bin(k);
                let same = sr[j].into() == re[k].into() && si[j].into() == im[k].into();
                assert!(same, "bin({k}) says where transform leaves it");
                (re[k].into() - a).hypot(im[k].into() - b)
            })
            .fold(0.0, f64::max)
    }

    #[test]
    fn every_size_agrees_with_the_transform_by_its_definition() {
        for bits in 0..=11 {
            let n = 1usize << bits;
            let e = worst::<f64>(n);
            assert!(e < 1e-11, "f64, {n} points: {e:e}");
            let e = worst::<f32>(n);
            assert!(e < 2e-5, "f32, {n} points: {e:e}");
        }
    }

    #[test]
    fn only_a_power_of_two_is_planned() {
        for n in [0, 3, 1000, 1 << 32] {
            assert!(Fft::<f32>::new(n).is_none(), "{n}");
        }
    }

    #[test]
    #[should_panic(expected = "need two slices")]
    fn a_slice_of_another_length_is_refused() {
        Fft::<f32>::new(8)
            .unwrap()
            .transform(&mut [0.0; 8], &mut [0.0; 4]);
    }

    /// A textbook radix-2 FFT, its twiddles by recurrence: what the plan is timed against.
    fn textbook(re: &mut [f32], im: &mut [f32]) {
        let n = re.len();
        let bits = n.trailing_zeros();
        for i in 0..n {
            let j = i.reverse_bits() >> (usize::BITS - bits);
            if i < j {
                re.swap(i, j);
                im.swap(i, j);
            }
        }
        let mut len = 2;
        while len <= n {
            let (wi, wr) = (-core::f32::consts::TAU / len as f32).sin_cos();
            for start in (0..n).step_by(len) {
                let (mut cr, mut ci) = (1.0, 0.0);
                for a in start..start + len / 2 {
                    let b = a + len / 2;
                    let (tr, ti) = (re[b] * cr - im[b] * ci, re[b] * ci + im[b] * cr);
                    (re[b], im[b]) = (re[a] - tr, im[a] - ti);
                    re[a] += tr;
                    im[a] += ti;
                    (cr, ci) = (cr * wr - ci * wi, cr * wi + ci * wr);
                }
            }
            len *= 2;
        }
    }

    #[test]
    #[ignore = "a measurement, not a check: just dsp-bench"]
    fn throughput() {
        for n in [1024, 4096, 16_384] {
            let plan = Fft::<f32>::new(n).unwrap();
            let x: Vec<f32> = signal(n).iter().map(|v| v.0 as f32).collect();
            let best = |f: &dyn Fn(&mut [f32], &mut [f32])| {
                (0..500).fold(f64::INFINITY, |best, _| {
                    let (mut re, mut im) = (x.clone(), x.clone());
                    let start = std::time::Instant::now();
                    f(&mut re, &mut im);
                    std::hint::black_box((re, im));
                    best.min(start.elapsed().as_secs_f64() * 1e6)
                })
            };
            let (ours, book) = (best(&|a, b| plan.transform(a, b)), best(&textbook));
            println!(
                "fft {n}: {ours:.1} us, textbook radix-2 {book:.1} us, {:.1} times",
                book / ours
            );
        }
    }
}
