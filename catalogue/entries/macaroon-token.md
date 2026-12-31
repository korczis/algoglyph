---
id: macaroon-token
title: "Macaroons: tokens that can be narrowed offline"
taxonomy: security/access-control
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - bearer-tokens
  - hmac-chain
  - delegation
  - caveats
---

Builds a bearer token whose signature is a chain of MACs over its caveats, so any holder can add a restriction offline but nobody without the root key can remove one.

Reference to start from: Birgisson, Politz, Erlingsson, Taly, Vrable and Lentczner (2014), Macaroons: Cookies with Contextual Caveats for Decentralized Authorization in the Cloud, NDSS 2014. <https://doi.org/10.14722/ndss.2014.23212>
