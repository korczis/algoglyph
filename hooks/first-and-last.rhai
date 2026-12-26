//! # The first and the last step
//!
//! What a run began with and what it ended on: a starting point for a hook of your own.

fn on_event(event) {
    if !("first" in this) {
        this.first = event;
    }
    this.last = event;
}

fn after(input, output) {
    print(`the request has ${input.keys().len()} field(s), the answer ${output.keys().len()}`);
    this
}
