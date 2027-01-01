---
id: gaussian-copula-fit
title: Gaussian copula for mixed discrete data
taxonomy: inference/latent
status: planned
engine: stochastic
schema: algoglyph.entry/v2
tags:
  - copula
  - generative-model
  - mutual-information
  - discrete-data
---

Models a table by fitting each column's distribution, choosing pairwise correlations that reproduce the mutual information, and sampling correlated normals mapped back to the columns.

Reference to start from: Rocher, Hendrickx and de Montjoye (2019), Estimating the success of re-identifications in incomplete datasets using generative models, Nature Communications 10. <https://doi.org/10.1038/s41467-019-10933-3>
