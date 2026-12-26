//! # Count the events
//!
//! How often each kind of event happens in one run. It fits every package, because it reads only
//! the name an event carries.

fn start() {
    #{ total: 0, kinds: #{} }
}

fn on_event(event) {
    this.total += 1;
    let kind = if type_of(event) == "map" && "event" in event { event.event } else { "row" };
    this.kinds[kind] = (this.kinds[kind] ?? 0) + 1;
}
