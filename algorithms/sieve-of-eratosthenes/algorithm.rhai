//! # Sieve of Eratosthenes
//!
//! Every prime up to n: walk the numbers from 2, and for each one not yet crossed out, cross out
//! its multiples from its square on. What is left standing is prime.
//!
//! `crossings` counts every cross-out, a number crossed again by a second prime included; it grows
//! like n·ln ln n. `pi` is the prime-counting function, π(x) at every x from 0 to n.

fn example() {
    #{ n: 100 }
}

fn meta() {
    #{
        entry: "sieve-of-eratosthenes",
        params: #{ n: #{ min: 2, max: 200_000 } },
    }
}

fn run(input) {
    let n = input.n;
    let composite = [];
    composite.pad(n + 1, false);
    let primes = [];
    let crossings = 0;
    let by_prime = [];
    for p in 2..=n {
        if composite[p] {
            continue;
        }
        primes.push(p);
        let crossed = 0;
        let m = p * p;
        while m <= n {
            composite[m] = true;
            crossed += 1;
            m += p;
        }
        if crossed > 0 {
            by_prime.push(#{ prime: p, crossed: crossed });
        }
        crossings += crossed;
    }
    let pi = [];
    let count = 0;
    for x in 0..=n {
        if x >= 2 && !composite[x] {
            count += 1;
        }
        pi.push(count);
    }
    #{ count: primes.len(), crossings: crossings, primes: primes, pi: pi, by_prime: by_prime }
}

// Independent of `run`: every listed number passes trial division, and every number left out
// fails it.
fn check(input, output) {
    let listed = 0;
    for x in 2..=input.n {
        let prime = true;
        let d = 2;
        while d * d <= x {
            if x % d == 0 {
                prime = false;
                break;
            }
            d += 1;
        }
        if prime {
            if listed >= output.primes.len() || output.primes[listed] != x {
                return false;
            }
            listed += 1;
        }
    }
    listed == output.primes.len() && output.count == listed
}
