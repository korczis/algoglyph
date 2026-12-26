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
// fails it. pi steps up at exactly those numbers, and the crossings of a prime p are the multiples
// of p from p² to n, of which there are ⌊n/p⌋ − p + 1.
fn check(input, output) {
    let n = input.n;
    if output.pi.len() != n + 1 || output.pi[0] != 0 || output.pi[1] != 0 {
        return false;
    }
    let listed = 0;
    for x in 2..=n {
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
        if output.pi[x] != listed {
            return false;
        }
    }
    let crossings = 0;
    let rows = 0;
    for p in output.primes {
        if p * p > n {
            break;
        }
        let row = output.by_prime[rows];
        if row.prime != p || row.crossed != n / p - p + 1 {
            return false;
        }
        crossings += row.crossed;
        rows += 1;
    }
    listed == output.primes.len() && output.count == listed
        && rows == output.by_prime.len() && output.crossings == crossings
}
