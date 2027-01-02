---
id: timestamp-state-machine-replication
title: State-machine replication by logical timestamps
taxonomy: systems/replication
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - state-machine-replication
  - logical-clocks
  - total-order
  - distributed-systems
---

Has every process execute the same commands in the same logical-timestamp order, each only once nothing earlier can still arrive, so all copies pass through the same states.

Reference to start from: Lamport (1978), Time, Clocks, and the Ordering of Events in a Distributed System, Communications of the ACM 21(7). <https://doi.org/10.1145/359545.359563>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
