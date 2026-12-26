---
id: ticket-lock-semaphore
title: Ticket lock and counting semaphore
taxonomy: systems/flow-control
status: live
engine: systems
sources:
  - id: practice-systems
tags:
  - locks
  - semaphores
  - fairness
motivation: Coordinating many workers and machines without a shared clock depends on it.
complexity: O(1) per acquire; a waiter spins once per poll
interaction: 'The Heavy-work slots slider sets how many workers may do heavy work at once. The Spin poll interval slider sets how often a waiting worker looks at the counter: a longer one makes fewer reads, but the lock is taken later after it is free.'
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Build a ticket lock from two shared counters, a ticket drawn by fetch-and-increment and a serving counter polled until it shows that ticket, so that workers are served strictly in the order they drew tickets.
    - Contrast it with a test-and-set lock, where whoever polls first after a release wins.
    - Run a counting semaphore whose release hands the slot straight to the head of the queue, or returns it when nobody waits, so that slots in use never exceed the count.
claims:
  - id: slots-never-exceed-the-count
    statement: >-
      Slots in use never exceed the semaphore's count: with 2 slots, the most slot holds that
      overlap at one instant, recounted from every hold's grant and release in the result line
      (its first number), is at most 2.
    readout: Result
    expect: { range: [0, 2] }
    setup:
      params: { slots: 2 }
  - id: served-in-ticket-order
    statement: >-
      Workers are served strictly in the order they drew tickets: counted from the lock's grant
      log, the grants whose ticket is not the one after the previous grant's number exactly 0.
    readout: Lock grants out of ticket order
    expect: { value: 0, tolerance: 0 }
  - id: served-in-ticket-order-slow-poll
    statement: >-
      Polling the serving counter less often, every 30 ms instead of 6, delays each grant but
      cannot reorder them: the worker holding the next ticket is the only one whose poll can
      match, so the grants out of ticket order are exactly 0.
    readout: Lock grants out of ticket order
    expect: { value: 0, tolerance: 0 }
    setup:
      params: { poll: 30 }
  - id: served-in-ticket-order-mid-poll
    statement: >-
      At a 15 ms poll interval the grants still follow the tickets: the grants whose ticket is
      not the one after the previous grant's number exactly 0.
    readout: Lock grants out of ticket order
    expect: { value: 0, tolerance: 0 }
    setup:
      params: { poll: 15 }
  - id: slots-never-exceed-the-count-slow-poll
    statement: >-
      The poll interval paces only the lock, never the semaphore: at a 30 ms poll with 2 slots,
      the most slot holds that overlap at one instant, recounted from every hold's grant and
      release in the result line (its first number), is at most 2.
    readout: Result
    expect: { range: [0, 2] }
    setup:
      params: { slots: 2, poll: 30 }
  - id: one-slot-is-mutual-exclusion-slow-poll
    statement: >-
      With a single slot and a 30 ms poll, the semaphore is a mutex: the most slot holds that
      overlap at one instant, recounted in the result line (its first number), is at most 1.
    readout: Result
    expect: { range: [0, 1] }
    setup:
      params: { slots: 1, poll: 30 }
---

First come first served for one holder, and a fixed number of slots for heavy work.

A ticket lock is two shared counters. A worker draws a ticket by fetch-and-increment of the first and spins, polling the second at the interval the control sets, until it shows its ticket; releasing increments the second. Workers are therefore served strictly in the order they drew tickets, unlike a test-and-set lock, where whoever polls first after a release wins.

The counting semaphore keeps a number of free slots and a queue of waiters. Acquiring takes a slot if one is free and joins the queue otherwise; releasing hands the slot straight to the head of the queue, or returns it when nobody waits. The chart shows both queues and the slots in use; the harness checks that the lock goes out in ticket order with no overlap, that slots in use never exceed the count, and that slot waiters are served first come, first served.
