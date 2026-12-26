---
id: maze-runner
title: Maze Runner, a 3D race for up to three
taxonomy: graphs/search
status: live
engine: custom
capability: algoglyph.maze.generate
tags:
  - 3D
  - game
  - mazes
  - spanning tree
  - random walk
  - multiplayer
complexity: O(cells) carve for binary tree and sidewinder; expected cover time for Aldous-Broder, mean hitting time for Wilson
interaction: Press a movement key or tap to start. W A S D, the arrows and I J K L drive three players on one keyboard; a gamepad each works too; on a phone drag a finger on your own view. Q, / and U (or the ? button) show the way for four seconds.
motivation: The maze generators of a small Rust command-line tool, ported into the shared kernel and made into a game, so that the difference between a biased and a uniform spanning tree can be walked rather than only read.
related:
  - maze-flood
  - breadth-first-search
  - dijkstra
sources:
  - id: maze-rs
    purpose: implementation
  - id: wilson-1996
    purpose: algorithm-reference
  - id: broder-1989
    purpose: algorithm-reference
  - id: aldous-1990
    purpose: algorithm-reference
  - id: buck-mazes-2015
    ref: "Chapters 2–4: Binary Tree, Sidewinder, Aldous-Broder and Wilson's"
    purpose: further-reading
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Walk the four generators and feel their bias, the binary tree's open top row and right column, sidewinder's open top row, against the uniform trees of Aldous-Broder and Wilson.
    - Read every maze as a spanning tree of the grid, one passage fewer than cells, one route between any two cells.
    - Compare your own route with the shortest one, and with a rival who keeps its right hand on the wall.
  prerequisites:
    - breadth-first-search
  misconceptions:
    - Two generators can both give perfect mazes and still give very different ones; uniform means every spanning tree is equally likely, not that the maze looks random.
    - Keeping a hand on the wall always finds the exit of a perfect maze, but rarely by the shortest route.
experiments:
  - id: binary-tree
    title: The binary tree's free corridors
    params: { algorithm: binary }
    observe: The top row and the right column are open corridors. How long is the shortest route now, compared with the width plus the height?
  - id: three-players
    title: Three players, one keyboard
    params: { players: '3', size: 10 }
    observe: The fourth quarter of the screen is the map of what the three of you have explored together.
  - id: smart-rival
    title: A rival who knows the way
    params: { rival: solver, rivalSpeed: 2 }
    observe: The rival walks the shortest route at two cells a second. Can you beat it without a hint?
claims:
  - id: passages-span-the-cells
    statement: >-
      Every generator carves a spanning tree of the grid, and a tree on V vertices has V − 1 edges:
      Wilson's default maze of 14 by 11 cells has 153 passages, with no tolerance.
    readout: passages
    expect: { against: cells, offset: -1, tolerance: 0 }
    source: wilson-1996
  - id: passages-span-the-cells-with-aldous-broder
    statement: Aldous-Broder's random walk keeps the first entry into each cell, so again passages = cells − 1.
    readout: passages
    expect: { against: cells, offset: -1, tolerance: 0 }
    setup:
      params: { algorithm: aldous-broder }
    source: broder-1989
  - id: passages-span-the-cells-at-the-largest-size
    statement: At 40 cells across the grid is 40 by 30, 1,200 cells, and still exactly one passage fewer.
    readout: passages
    expect: { against: cells, offset: -1, tolerance: 0 }
    setup:
      params: { algorithm: sidewinder, size: 40 }
  - id: binary-tree-route-is-straight
    statement: >-
      The binary tree opens every cell either up or right, so from any cell the route to the
      top-right goes only up and right, and the route between the opposite corners of the 14-by-11
      grid has exactly 14 + 11 − 2 = 23 steps.
    readout: shortest route
    expect: { value: 23 }
    setup:
      params: { algorithm: binary }
    source: buck-mazes-2015
  - id: route-within-its-bounds
    statement: >-
      Any route between opposite corners takes at least the Manhattan distance, 13 + 10 = 23 steps,
      and a tree on 154 cells has no path longer than 153: Wilson's shortest route lies in [23, 153].
    readout: shortest route
    expect: { range: [23, 153] }
---

The mazes of the maze-rs command-line tool, carved by the Rust kernel and raced through in a lit 3D garden by one, two or three players on one screen.

Every generator builds a spanning tree of the grid. The binary tree opens each cell up or right and sidewinder runs east and then climbs: fast, and visibly biased. Aldous-Broder walks at random and keeps the first entry into every cell; Wilson's algorithm grows the tree from loop-erased random walks. Both give every spanning tree the same chance, which is why their mazes look alike.

The walls sink in the order the kernel carved them, then the race begins. #/p/maze-flood carves with a backtracker and Prim instead and floods the result breadth-first. Each player has a view of their own, behind them, through their eyes or from above, and the map shows what has been explored. The rival either keeps its right hand on the wall or walks the shortest route, measured by the kernel's breadth-first distances from the exit, which also light the hint beads.

The same kernel serves `algoglyph maze`, a command line with the flags of maze-rs (ASCII, JSON and PNG), the HTTP and MCP surfaces and Rhai scripts.
