---
id: notebook-execution-order-audit
title: Notebook execution-order audit
taxonomy: security/software-testing
status: planned
engine: array
schema: algoglyph.entry/v2
tags:
  - jupyter
  - reproducibility
  - hidden-state
  - static-check
---

Reads the execution counters saved in a notebook and reports repeated numbers, cells never run, cells run out of order and gaps, all signs of hidden state.

Reference to start from: Pimentel, Murta, Braganholo and Freire (2019), A Large-Scale Study About Quality and Reproducibility of Jupyter Notebooks, MSR 2019. <https://doi.org/10.1109/MSR.2019.00077>
