//! # Josephus problem
//!
//! People stand in a circle and every M-th one leaves until one is left. The people are nodes of a
//! circular linked list kept as an array of next indices: counting follows M − 1 links, and the
//! M-th person leaves by one relink of the person before.
//!
//! `order` lists the people in the order they left, and `survivor` is the one who stays. `links` is
//! what the elimination cost, (N − 1)(M − 1) links in all.

fn example() {
    #{ people: 9, every: 5 }
}

fn meta() {
    #{
        entry: "josephus-circle",
        params: #{
            people: #{ min: 1, max: 200 },
            every: #{ min: 1, max: 200 },
        },
        examples: #{
            // the circle of the legend: 41 people, every third leaves, and number 31 survives
            legend: #{ people: 41, every: 3 },
            // a power of two with M = 2 brings the count back to the first person
            power_of_two: #{ people: 64, every: 2 },
        },
    }
}

fn run(input) {
    let n = input.people;
    let next = [];
    for i in 0..n {
        next.push((i + 1) % n);
    }
    // the count starts at person 1, so the person before is the last one
    let before = n - 1;
    let order = [];
    let links = 0;
    while order.len() < n - 1 {
        for k in 1..input.every {
            before = next[before];
            links += 1;
        }
        let out = next[before];
        next[before] = next[out];
        order.push(out + 1);
    }
    #{ survivor: before + 1, removals: order.len(), links: links, order: order }
}

// Independent of `run`: no circle is walked. The survivor comes from the recurrence on the number
// of people, J(1) = 0 and J(k) = (J(k − 1) + M) mod k. The order is replayed by index arithmetic on
// the people still there, and what is left at the end must be the survivor.
fn check(input, output) {
    let n = input.people;
    let m = input.every;
    if output.removals != n - 1 || output.order.len() != n - 1 || output.links != (n - 1) * (m - 1) {
        return false;
    }
    let place = 0;
    for k in 2..=n {
        place = (place + m) % k;
    }
    if output.survivor != place + 1 {
        return false;
    }
    let left = [];
    for i in 1..=n {
        left.push(i);
    }
    let at = 0;
    for out in output.order {
        at = (at + m - 1) % left.len();
        if left.remove(at) != out {
            return false;
        }
    }
    left[0] == output.survivor
}
