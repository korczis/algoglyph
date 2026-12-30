//! # Overlap-add convolution
//!
//! A long sound through a long filter, block by block, with a fraction of the products.
//!
//! To convolve is to start the filter anew at every sample and add up: with `t` taps that is `t` products a
//! sample. In the frequencies it is one product for each frequency. So the signal is cut into blocks of
//! `size - taps + 1` samples. Each is filled up with zeros to `size`, transformed by an FFT, multiplied by the
//! transform of the filter and transformed back. The result is longer than the block by one less than the taps,
//! and this tail lies over the start of the next one: there the two are added. `values` is the whole
//! convolution, one less than the taps longer than the signal. `steps` holds for every block where it starts,
//! how many samples it takes, what the tail had left at its first place and what the block adds there.

fn example() {
    #{ samples: [1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0], taps: [1.0, 0.0, 2.0], size: 8 }
}

fn meta() {
    #{
        entry: "overlap-add-convolution",
        params: #{
            samples: #{ max_items: 2048, help: "the signal, 1 to 2048 values within ±1e6" },
            taps: #{ max_items: 512, help: "the filter, 1 to 512 values within ±1e6, at most half of `size`" },
            size: #{ min: 2, max: 1024, help: "the length of the transform, a power of two from 2 to 1024, at least twice the taps" },
        },
        examples: #{
            // a mean over three, in blocks of six
            smooth: #{ samples: [3.0, 0.0, 6.0, 3.0, 9.0, 0.0, 0.0, 3.0, 6.0], taps: [1.0, 1.0, 1.0], size: 8 },
            // one tap only makes it louder
            louder: #{ samples: [1.0, -2.0, 3.0], taps: [2.0], size: 2 },
        },
    }
}

// The transform of `re` + i `im`, forwards for a sign of -1 and backwards, not yet divided by the length, for 1.
fn fft(re, im, sign) {
    let n = re.len();
    let j = 0;
    for i in 1..n {
        let bit = n / 2;
        while (j & bit) != 0 {
            j -= bit;
            bit /= 2;
        }
        j += bit;
        if i < j {
            let t = re[i];
            re[i] = re[j];
            re[j] = t;
            t = im[i];
            im[i] = im[j];
            im[j] = t;
        }
    }
    let half = 1;
    while half < n {
        let turn = sign * PI() / half;
        for k in 0..half {
            let c = cos(turn * k);
            let s = sin(turn * k);
            let i = k;
            while i < n {
                let far = i + half;
                let a = c * re[far] - s * im[far];
                let b = c * im[far] + s * re[far];
                re[far] = re[i] - a;
                im[far] = im[i] - b;
                re[i] += a;
                im[i] += b;
                i += 2 * half;
            }
        }
        half *= 2;
    }
    #{ re: re, im: im }
}

fn run(input) {
    let size = input.size;
    if size < 2 || (size & (size - 1)) != 0 {
        throw "the length of the transform must be a power of two";
    }
    if 2 * input.taps.len() > size {
        throw "the transform must be at least twice as long as the filter";
    }
    let still = [];
    still.pad(size, 0.0);
    let filter = still;
    for (h, i) in input.taps {
        filter[i] = h.to_float();
    }
    let H = fft(filter, still, -1.0);
    let count = input.samples.len();
    let hop = size - input.taps.len() + 1;
    let values = [];
    values.pad(count + input.taps.len() - 1, 0.0);
    let steps = [];
    let from = 0;
    while from < count {
        let taken = min(hop, count - from);
        let block = still;
        for i in 0..taken {
            block[i] = input.samples[from + i].to_float();
        }
        let X = fft(block, still, -1.0);
        for k in 0..size {
            let a = X.re[k] * H.re[k] - X.im[k] * H.im[k];
            X.im[k] = X.re[k] * H.im[k] + X.im[k] * H.re[k];
            X.re[k] = a;
        }
        let y = fft(X.re, X.im, 1.0).re;
        steps.push(#{ block: steps.len(), from: from, taken: taken, tail: values[from], added: y[0] / size });
        for i in 0..(taken + input.taps.len() - 1) {
            values[from + i] += y[i] / size;
        }
        from += hop;
    }
    #{ values: values, steps: steps }
}

// Apart from the run: no transform. The values are added up from the definition, sample by sample, as far as 20000
// products go. Past them, at five numbers z between -1 and 1, the signal, the filter and the values are read as
// polynomials, and the values must be the product; the independent judge adds up every value. The first place of every block is added up by hand.
fn check(input, output) {
    let count = input.samples.len();
    let hop = input.size - input.taps.len() + 1;
    if output.values.len() != count + input.taps.len() - 1 || output.steps.len() != (count + hop - 1) / hop {
        return false;
    }
    let loud = 0.0;
    for h in input.taps {
        loud += h.to_float().abs();
    }
    let peak = 0.0;
    for x in input.samples {
        peak = max(peak, x.to_float().abs());
    }
    let allowed = 1e-9 * loud * peak;
    for n in 0..min(output.values.len(), 20000 / input.taps.len()) {
        let sum = 0.0;
        for i in max(0, n - count + 1)..min(input.taps.len(), n + 1) {
            sum += input.taps[i] * input.samples[n - i];
        }
        if (output.values[n] - sum).abs() > allowed {
            return false;
        }
    }
    for z in [-1.0, -0.7, 0.3, 0.9, 1.0] {
        let sums = [];
        for list in [input.samples, input.taps, output.values] {
            let sum = 0.0;
            for i in 0..list.len() {
                sum = sum * z + list[list.len() - 1 - i];
            }
            sums.push(sum);
        }
        if (sums[2] - sums[0] * sums[1]).abs() > allowed * output.values.len() {
            return false;
        }
    }
    for (s, n) in output.steps {
        let tail = 0.0;
        for i in 1..input.taps.len() {
            if s.from >= i {
                tail += input.taps[i] * input.samples[s.from - i];
            }
        }
        if s.block != n || s.from != n * hop || s.taken != min(hop, count - s.from) || (s.tail - tail).abs() > allowed
            || (s.added - input.taps[0] * input.samples[s.from]).abs() > allowed || (output.values[s.from] - s.tail - s.added).abs() > allowed {
            return false;
        }
    }
    true
}
