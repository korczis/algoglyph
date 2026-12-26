---
schema: algoglyph.i18n/v1
id: union-find-entity-merge
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

The same company stands in three registers under three spellings. Before anything can be counted or
compared, the records that mean one thing must become one. Comparing names gives pairs that look
alike; this algorithm turns those pairs into groups, and measures how good the groups are when the
truth is known.

## steps

1. Sort the candidate pairs from the most similar down, equal ones as listed.
2. Take the next pair. Below the threshold it is no match, and nothing happens.
3. Otherwise find the clusters of both records. If they are the same, the match tells nothing new.
4. If they differ, unite them, the smaller into the larger, and note the pair as a merge.
5. At the end each cluster is one resolved entity; count the record pairs it joined rightly and wrongly.

Each merge lowers the number of clusters by one, so n records with k merges leave n − k entities.

## complexity-interpretation

Sorting the pairs costs the most. After it, each pair needs two searches for a root, and weighting
with path compression keeps those almost constant. The scores compare every record with every other,
n(n − 1)/2 pairs, which is fine for 200 records but would need group sizes for a whole register.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/union-find-entity-merge) and
run the request below. Record 1 resembles both record 0, its true twin, and record 2, a stranger.
At a threshold of 0.45 all three end in one cluster and `precision` is a third. Raise the threshold
to 0.6: the stranger leaves, and both scores are 1.

```json input
{"entities":[0,0,1],"pairs":[[0,1],[1,2],[0,2]],"similarity":[0.9,0.5,0.1],"threshold":0.45}
```

## teaching

Ask first which is worse, two people merged into one or one person left as two; the answer sets the
threshold. The first broken exercise misses pairs exactly at the threshold, a common slip. The second
takes the pairs as listed and still gets the right clusters, which shows what the order does not
decide. Lean proves that for its model: any order of the matches gives the same clusters.

## accessibility

The trace is a table with one row per pair: the two records, the outcome in words, and the number of
clusters left. Nothing is said by colour alone. The plate labels records with their names on small
inputs and gives the clusters, precision and recall as text. The threshold and the steps are sliders
that move with the arrow keys.

## objective.most-similar-first

Take candidate pairs from the most similar down, a match at or above the threshold becoming a union.

## objective.components-are-entities

Read the components as the resolved entities.

## objective.threshold-trades

See a lower threshold raise recall and tend to lower precision, as noisy names chain entities together.

## misconception.cluster-means-alike

Two records in one cluster are alike; they are joined by a chain of matches, and the two ends may have nothing in common.

## misconception.order-decides

The order of the pairs decides who ends up together; it decides only which matches count as merges, the clusters are the same in any order.

## misconception.precision-is-complete

Precision 1 means every duplicate was found; it says only that nothing was joined wrongly, and recall tells what was missed.
