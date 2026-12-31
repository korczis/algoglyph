---
id: token-rule-linter
title: Static smell detection by rules over tokens
taxonomy: security/supply-chain
status: planned
engine: string
schema: algoglyph.entry/v2
tags:
  - static-analysis
  - infrastructure-as-code
  - security-smells
  - pattern-matching
---

Splits an infrastructure script into typed tokens and tests each against small logical rules with string patterns, reporting smells such as hard-coded secrets or weak hashes.

Reference to start from: Rahman, Parnin and Williams (2019), The Seven Sins: Security Smells in Infrastructure as Code Scripts, ICSE 2019. <https://doi.org/10.1109/ICSE.2019.00033>
