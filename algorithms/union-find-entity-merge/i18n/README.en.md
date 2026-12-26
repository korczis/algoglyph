---
# Derived by `node scripts/i18n.mjs --write` from algorithms/union-find-entity-merge (i18n/*.md, algorithm.rhai, contract.json), algorithms/union-find-entity-merge/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: union-find-entity-merge
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Merging duplicates with union-find

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/union-find-entity-merge?file=algorithms%2Funion-find-entity-merge%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Resolve noisy records to entities: take the candidate pairs from the most similar down, call a pair at or above the threshold a match, and let each match unite the clusters of its two records.

## Motivation

The same company stands in three registers under three spellings. Before anything can be counted or
compared, the records that mean one thing must become one. Comparing names gives pairs that look
alike; this algorithm turns those pairs into groups, and measures how good the groups are when the
truth is known.

## How it works

`pairs` lists the two records of each candidate and `similarity` how alike they are, in the same order; equally similar pairs are taken in the order they are listed. The clusters are kept by weighted quick-union with path compression: the smaller cluster joins the larger, and on a tie the second record's joins the first's. `comp` names each record's cluster by the record at its root, `resolved` counts the clusters, `matches` the pairs at or above the threshold, and `merges` lists the matches that united two clusters, by their place in `pairs`, in the order they were taken; any other match lay inside one cluster already. `entities` says which entity each record truly belongs to. Of the record pairs, `together` were placed in one cluster, `alike` truly share an entity and `both` do both: `precision` is both / together and `recall` both / alike, each 1 when it would divide by zero. `steps` tells what became of each pair, in the order they were taken, and how many clusters were left after it.

### Step by step

1. Sort the candidate pairs from the most similar down, equal ones as listed.
2. Take the next pair. Below the threshold it is no match, and nothing happens.
3. Otherwise find the clusters of both records. If they are the same, the match tells nothing new.
4. If they differ, unite them, the smaller into the larger, and note the pair as a merge.
5. At the end each cluster is one resolved entity; count the record pairs it joined rightly and wrongly.

Each merge lowers the number of clusters by one, so n records with k merges leave n − k entities.

## Assumptions

- entities holds 1 to 200 integers, pairs up to 4,000 pairs of two different records, similarity one number from 0 to 1 for each pair, and threshold is a number from 0 to 1; two numbers closer than 2^-52 count as equal.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `entities` | list of integers | `[0, 1, 2, 3, … 14 items]` | at most 200 items | the true entity of each record; the records are 0 to n − 1 |
| `pairs` | [array] | `[[0,5], [0,6], [0,7], [0,9], … 20 items]` | at most 4000 items | candidate pairs [record, record] |
| `similarity` | list of numbers | `[0.55, 0.55, 0.5, 0.75, … 20 items]` | at most 4000 items | how alike the two records of each pair are, from 0 to 1 |
| `threshold` | number | `0.45` | from 0, to 1 | a pair at least this similar is a match |

## Output

| Field | Type |
|---|---|
| `alike` | integer |
| `both` | integer |
| `comp` | list of integers |
| `matches` | integer |
| `merges` | list of integers |
| `precision` | number |
| `recall` | number |
| `resolved` | integer |
| `scans` | integer |
| `steps` | list of records (clusters, first, outcome, pair, second) |
| `together` | integer |

## Complexity

**O(m log m) to sort the m candidate pairs, then near-constant time per union**

Sorting the pairs costs the most. After it, each pair needs two searches for a root, and weighting
with path compression keeps those almost constant. The scores compare every record with every other,
n(n − 1)/2 pairs, which is fine for 200 records but would need group sizes for a whole register.

## Learning objectives

- Take candidate pairs from the most similar down, a match at or above the threshold becoming a union.
- Read the components as the resolved entities.
- See a lower threshold raise recall and tend to lower precision, as noisy names chain entities together.

## Common misconceptions

- Two records in one cluster are alike; they are joined by a chain of matches, and the two ends may have nothing in common.
- The order of the pairs decides who ends up together; it decides only which matches count as merges, the clusters are the same in any order.
- Precision 1 means every duplicate was found; it says only that nothing was joined wrongly, and recall tells what was missed.

## Exercises

- **miss-the-threshold** · Refuse a pair that is exactly as similar as the threshold, then run it and read which properties the independent oracle names.
- **take-pairs-as-listed** · Take the pairs in the order they are listed instead of by similarity. The clusters stay right; which properties notice?
- **check-lies** · The missed threshold again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/union-find-entity-merge) and
run the request below. Record 1 resembles both record 0, its true twin, and record 2, a stranger.
At a threshold of 0.45 all three end in one cluster and `precision` is a third. Raise the threshold
to 0.6: the stranger leaves, and both scores are 1.

```json input
{"entities":[0,0,1],"pairs":[[0,1],[1,2],[0,2]],"similarity":[0.9,0.5,0.1],"threshold":0.45}
```

## What the independent oracle checks

- `clusters-are-the-pieces`: two records share a cluster exactly when a chain of matches joins them, and a cluster is named by one of its records
- `merges-most-similar-first`: the merges are the matches that joined two clusters, taken from the most similar down
- `matches-and-scores-counted`: the matches, the record pairs behind precision and recall, and both scores are those of a count pair by pair
- `merge-trace-replays`: every pair is told once, from the most similar down, with what became of it and the clusters left

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that uniting the clusters of each match in turn, in any order, joins exactly the records linked by a chain of matches, and states the number of clusters of each reference case to Lean from its list of matches; the choice of the matches by similarity, the order of the merges and the scores are not stated to it, and nothing proves that algorithm.rhai computes that model.

## Teaching notes

Ask first which is worse, two people merged into one or one person left as two; the answer sets the
threshold. The first broken exercise misses pairs exactly at the threshold, a common slip. The second
takes the pairs as listed and still gets the right clusters, which shows what the order does not
decide. Lean proves that for its model: any order of the matches gives the same clusters.

## Accessibility

The trace is a table with one row per pair: the two records, the outcome in words, and the number of
clusters left. Nothing is said by colour alone. The plate labels records with their names on small
inputs and gives the clusters, precision and recall as text. The threshold and the steps are sliders
that move with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"entities":[0,1,2,3,4,0,0,0,2,0,3,4,0,2],"pairs":[[0,5],[0,6],[0,7],[0,9],[0,12],[2,8],[2,13],[3,10],[4,11],[5,6],[5,7],[5,9],[5,12],[6,7],[6,9],[6,12],[7,9],[7,12],[8,13],[9,12]],"similarity":[0.55,0.55,0.5,0.75,0.5,1,0.27,0.38,0.67,1,0.31,0.43,0.21,0.31,0.43,0.21,0.4,0.38,0.27,0.4],"threshold":0.45}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.union-find-entity-merge) · [its plate](https://korczis.github.io/algoglyph/#/p/union-find-entity-merge) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/union-find-entity-merge?file=algorithms%2Funion-find-entity-merge%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"entities":[0,1,2,3,4,0,0,0,2,0,3,4,0,2],"pairs":[[0,5],[0,6],[0,7],[0,9],[0,12],[2,8],[2,13],[3,10],[4,11],[5,6],[5,7],[5,9],[5,12],[6,7],[6,9],[6,12],[7,9],[7,12],[8,13],[9,12]],"similarity":[0.55,0.55,0.5,0.75,0.5,1,0.27,0.38,0.67,1,0.31,0.43,0.21,0.31,0.43,0.21,0.4,0.38,0.27,0.4],"threshold":0.45}' \| just capabilities invoke algoglyph.union-find-entity-merge -` |
| HTTP | `POST /capabilities/algoglyph.union-find-entity-merge/invoke` (`just capabilities http`) |
| MCP | `algoglyph_union-find-entity-merge` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:76206fac3ab51dd565bbafd16426a2ef35d139c0938c59eff89fd336713061db` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/union-find-entity-merge/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:07eeef8575cd8999a925b2f23f76343a3e43a53caf2be3144b575007c0fa9147` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
