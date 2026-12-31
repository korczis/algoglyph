# Open questions about the sources of the entries of ADR 0059

The entries were distilled on 2026-12-31 from a reading of cited works; "the draft" below is that first reading. A bibliographic record was seen for each reference unless a line says otherwise; most of the works themselves were not read in full. Whoever builds a page reads its source first and settles its line here. Which algorithms exist is said by the catalogue only.

## The draft and the source disagree

### interval-set-difference

the draft names no public source for this construction. The paper cited is the nearest one found (sets of integers kept as intervals); its record is confirmed, its text was not opened, and range-by-range subtraction is not claimed to be in it.

### counter-group-testing

Dorfman (1943, doi 10.1214/aoms/1177731363), named in the draft, is the origin of group testing but is generally described as a yes/no pooled test followed by single retests, not counting and halving. The page cited describes both. Marking a full group positive at once is an addition that the passage read does not state.

### correlation-clustering

the paper cited poses the problem, but the pivot steps of the draft belong to Ailon, Charikar and Newman (2008), Aggregating inconsistent information, Journal of the ACM 55, doi 10.1145/1411509.1411513 (record confirmed, attribution of the steps from general knowledge).

### tukey-fences

the draft DOI 10.2307/2529486 is a journal review of the book in Biometrics, not the book. The link given is the library record of the book.

### equivalence-of-no-difference

the draft names Altman and Bland (1995, doi 10.1136/bmj.311.7003.485), the source of the warning in the title, but by the draft's own note the three-way interval rule is not taken from it. Schuirmann covers the equivalence test (record confirmed, text not opened). An interval can exclude zero and still lie inside the margin; the page must order the cases.

### kendall-tau

the draft names Kendall (1938, doi 10.2307/2332226), which introduces the coefficient; the tie correction described here belongs to the 1945 paper cited (record confirmed, attribution from its title and general knowledge).

### psd-projection

eq. (9) of Rocher, Hendrickx and de Montjoye (2019), named in the draft, only asks for the nearest positive semidefinite matrix and has no rescaling to a unit diagonal. Clipping gives the nearest matrix in the Frobenius norm (Higham 1988, doi 10.1016/0024-3795(88)90223-6); after rescaling the result is valid but generally not the nearest correlation matrix. Attribution of the rescaled form to the paper cited is from general knowledge.

### constant-time-comparison

CWE-208, named in the draft, describes the weakness, not this remedy. The page cited documents a comparison whose time is independent of the contents; it does not spell out the XOR and OR steps, which are general practice.

### critical-attack-set-greedy

the procedure in section 4.3 of the paper, copied in the draft, only adds kinds until the set is critical. That gives a critical set but not always a minimal one (a useless kind picked first stays in). A second pass that tries to drop each kind is needed; the summary here includes it, and the pass is not in the source. O(mn) still holds.

### chaperones-algorithm

the draft lets the other members move to new clusters. In appendix C of the paper every other member must stay with one of the two chaperones; only a chaperone that leaves no member behind may start a new cluster, and that is how splits and merges arise. The author order also differs from the draft (Betancourt is first).

### goal-structure-check

the draft allows a support link from a strategy to a solution or to another strategy. Table 1:2-2 of the standard permits only goal to goal, goal to strategy, goal to solution and strategy to goal; context links run from a goal or strategy to a context, assumption or justification. The ban on cycles is in 1:2.2.2. The check of unfinished leaves follows from the undeveloped decorator, not from a rule quoted here.

### value-of-information

the draft DOI 10.2307/1266736 is a review of the book by Stone in Technometrics, not the book; replaced by the library record of the 1961 edition. The book itself was not read.

### isn-increment-analysis

the draft takes differences modulo 2^32. The book, when a value is lower than the previous one, takes the smaller of the backward distance and the wrapped forward distance. It also sets ISR to 0 for a mean rate below 1 and SP to 0 for a deviation of at most 1.

### recent-response-dedup

the source differs from the draft. FNV-1a hashes only IPv6 keys; IPv4 uses a plain add-and-xor mix. A hit swaps the entry with the front one. On a miss the code shifts entries toward the front before writing the new one there, so it discards the two front entries, not the oldest, although its comment says older entries are pushed off. A page should implement the intended shift and say so.

### key-schedule-memory-scan

the draft describes the exact-match variant of ShieldFS (2016), doi 10.1145/2991079.2991110. The cited origin tests each offset for a key schedule but accepts it when few bits violate the constraints (Hamming distance), because decayed memory has errors, and its tool covers 128- and 256-bit keys only. The draft's 2^-1344 for AES-128 also looks wrong: 176 schedule bytes less the 16 key bytes leave 1280 checked bits.

### linear-sampling-benchmark

the draft says the regression cancels the constant overhead of the clock. Criterion.rs fits a line through the origin (y = m x, seen in its source), which only dilutes a constant overhead; cancelling it needs an intercept.

### mutation-test-prioritisation

the draft credits Do and Rothermel (2006), whose title is about using mutation faults to assess prioritisation techniques, not about this ordering. The 2001 record was checked but its text was not read; the plain greedy form is a simplification.

### canonical-json-contract-pin

the described method is not RFC 8785: it omits the RFC's number and string rules and also sorts a list, which the RFC leaves in order. The RFC is the closest published relative, not the source of the pinning step.

### noise-squelch-above-voice

the draft calls this a construction of the project, but noise squelch is long-established FM receiver practice (general knowledge); no primary source was found. The README states the principle only, not the hysteresis.

### leb128-varint

the draft DOI (10.1145/3140587.3062363) is the WebAssembly paper, which uses the format; DWARF defines it. The steps cover the unsigned form only; the signed form needs sign extension and another stopping rule.

### glob-to-regex

mapping ** with or without a following slash to .* is wrong under the gitignore rules: a/**/b would become a/.*b and match a/xb. Use (?:.*/)? for **/. The reference defines the pattern meaning, not the translation; ? and [ ] are not covered by the draft.

## To check

### variance-computation

The Rustonomicon (input origin) gives the table and the rule for combining fields, not the fixpoint. The Rust compiler guide says its inference is taken from section 4 of the paper cited here; only the paper's record was opened, not its text.

### domino-colouring-invariant

Dijkstra uses the puzzle as an example; it is older. Equal counts do not prove that a tiling exists.

### interval-union-normalisation

Klee asks for the length of a union of intervals. Merging ranges that only touch is specific to integers and is not from that paper.

### ast-constant-folding

The book documents one implementation and is not the origin of this classical compiler technique; the original source was not identified.

### quine

Thompson presents such a program; the idea is older and rests on Kleene's recursion theorem (link from general knowledge).

### simp-bottom-up-rewriting

A worked example of the paper, not Lean's full simp tactic.

### qgram-leader-clustering

The name leader clustering is not used in the paper. The result depends on the order of the pages.

### certified-components

The paper is the source of program checking in general; this particular check for components is not claimed to be in it.

### bow-tie-decomposition

Broder et al. replaces Vitali, Glattfelder and Battiston (2011, doi 10.1371/journal.pone.0025995), which applies the decomposition to corporate ownership.

### stack-to-ssa-single-pass

The paper states that translation takes one linear pass but leaves out the details; the phi placement comes from general knowledge.

### brandes-koepf-placement

The published algorithm has two flaws, corrected in Brandes, Walter and Zink (2020), Erratum, arXiv:2008.01252; implement the corrected version.

### coffman-graham-layering

The paper is about scheduling on two processors; use for layered drawing came later.

### interrupted-time-series-nb

An application of the design, not its origin. Without a control series, other causes at the same time stay possible.

### adjusted-mutual-information

The draft names Rocher, Hendrickx and de Montjoye (2019, doi 10.1038/s41467-019-10933-3), whose eq. (10) applies the measure and estimates the expected value by permutations. The earlier paper's record was seen, not its text.

### lemons-market-unravelling

Akerlof solves the equilibrium analytically; the iteration is a computable form of the same model.

### optimal-deterrence

The draft DOI 10.1007/978-1-349-62853-7_2 is a book reprint; the DOI given here is the original article. The article's text was not opened.

### ransom-bargaining-game

Adapted to ransomware by Cartwright, Hernandez Castro and Cartwright (2019), doi 10.1093/cybsec/tyz009. Neither text was opened; the steps are from general knowledge and must be checked before the page is written.

### hard-negative-training

An application, not the origin of hard negatives; an earlier line of work is Sung and Poggio (1998), doi 10.1109/34.655648 (record confirmed, text not opened).

### conjunctive-screening

Text not opened. Dawes (1964), Social selection based on multidimensional criteria, doi 10.1037/h0047832 (record confirmed), may be the earlier source of the rule.

### judge-bootstrapping

Not the statistical bootstrap; the title now says so. Described in Dawes (1979), doi 10.1037/0003-066X.34.7.571; Goldberg's text was not opened.

### backward-stepwise-selection

The draft names no primary source. Hocking is a review, not the origin; its record was confirmed, its text not opened. P-values computed after selection are too optimistic.

### odds-ratio

Old id: hijacking-odds-ratio. The log-ratio interval is standard practice and is not claimed to be in Cornfield's paper, whose text was not opened.

### ordinal-alpha

The draft steps use the standardised alpha with the average correlation; check them against the paper's own formula, whose text was not opened.

### precision-recall-curve

The paper is cited for the two measures; the curve over all thresholds is later. Its text was not opened.

### proof-test-interval

The draft names the 2004 edition; the record confirmed is the 2020 edition. A textbook, not the origin, and not opened. The formula assumes instant tests that restore the part fully.

### reliability-block-diagram

The draft names no origin and none was identified; this is a textbook, not the primary source, and was not opened. Structures that are not series-parallel need another method, and shared causes break independence.

### binary-long-division

The index of the author's archive dates EWD249 to April 1970.

### mu-plus-lambda-evolution

Text not opened. A modern account is Beyer and Schwefel (2002), Evolution strategies: A comprehensive introduction, doi 10.1023/A:1015059928466 (record confirmed). The seeded generator is an implementation choice, not part of the source.

### fnv-1a-hash

The function dates from 1991; no paper of that year exists in the records seen, so the RFC by two of its authors is cited. Not safe against crafted collisions.

### siphash

The draft steps are from general knowledge; check the round constants and padding against the paper before writing the page.

### longest-prefix-match

The RFC states the matching rule, not a data structure; the trie is one way to implement it.

### authorization-sensitivity-classification

The draft DOI 10.1145/586139.586141 also resolves to this paper; the one given here carries the page numbers.

### capability-and-access-lists

The record confirmed is the 1974 reprint; no record of the 1971 conference version was found.

### cors-preflight

A living standard: section numbers (4.8 and 4.9 when read) can change.

### designated-authority-rule

Hardy tells the problem as an incident and argues for capabilities; the rule as steps is a restatement.

### indirect-capability-revocation

The mechanism was read in Saltzer and Schroeder (1975), doi 10.1109/PROC.1975.9939, which credits Redell; the thesis was not opened. The archive's record spells Extendable, the draft Extendible.

### mono-operational-safety

The general safety question, with commands of several operations, is undecidable.

### stepwise-symlink-resolution

The limit of 40 links in the draft is an implementation choice, not a value of the standard, which leaves the limit to the system (SYMLOOP_MAX). Recording the links is an addition to the standard's procedure.

### trust-on-first-use-pin

The bibliographic record was seen, the paper was not read; the name of the scheme is later than the paper.

### adversary-planner-lookahead

The scoring steps come from the authors' later slides, not from the text of the cited paper.

### attack-tree

The draft describes only alternative refinement; the general form also has conjunctive nodes.

### cvss-v2-score

Later CVSS versions use other formulas.

### epss-score

First version of the model only; later EPSS versions are different models. Weights read in the preprint arXiv:1908.04856.

### minimal-attack-extraction

Minimal means that nothing can be removed; the smallest set is NP-complete to find.

### sampled-sparsest-cut-edge-ranking

The paper credits the relaxation and the base method to earlier work.

### forward-secure-audit-log

The intruder can still delete entries; alteration is detected by the trusted machine, not prevented.

### hash-chained-log

The source links signed time-stamp certificates; its use for a plain log is an adaptation. A cut end or a full recomputation shows only against a hash kept elsewhere.

### history-tree

Close to the Merkle log of certificate transparency; the two could share a page.

### metric-since-evaluation

The draft was read in the three-valued follow-up of 2013 (10.1007/978-3-642-35632-2_17); the reference is the authors' earlier Boolean monitor, of which only the record was seen.

### out-of-order-monitoring

The steps in the draft are an outline from the abstract and introduction; read the full algorithm before writing the page.

### three-valued-policy-monitor

Conference held in 2012, proceedings published in 2013.

### alarm-clustering-aoi

The heuristic was read in the author's dissertation, not in the article.

### canary-name-leak-test

The paper applies the idea to certificate logs; it is not the origin of canary tokens.

### cryptodrop-union-indicator

Union is the paper's term, but the condition is a conjunction: all three primary indicators must occur.

### rule-based-event-correlation

The guide defines the idea but gives no algorithm; the bookkeeping of partial matches is the usual implementation.

### shared-identifier-incident-graph

One wrongly shared identifier merges two groups.

### temporal-false-positive-estimate

Errors that nothing contradicts stay hidden, so the estimate is a lower bound.

### timely-detection-probability

The draft names no published origin. The closest one found is the EASI model of physical protection; only its record was seen, not its text. EASI, as known from memory, treats the times as random, so the fixed-time formula is a simplification to be checked against the report.

### acid-attribute-bounds

The precision bound uses the effective discriminability, which depends on the size of the network and on impersonation, not the plain pairwise value.

### active-learning-linkage

Primary source taken from the references of the review named in the draft; its record was seen, its text was not read.

### belin-rubin-threshold-calibration

The normalising transformation of the weights in the draft is from memory and was not checked in the article.

### dnf-blocking-rules

The review in the draft credits a blog post of 2016 and places the rules in the blocking stage, not in the final match decision, so the title says blocking. The earlier published source was chosen here; its record was seen, its text was not read.

### lahiri-larsen-regression

The formula of the weighted row is from memory in the draft and was not checked in the article. The estimator assumes link errors only in the outcome.

### linkage-method-of-moments

Method II and Appendix 2 of the paper. Re-derive the quadratic from Appendix 2 before writing the page.

### namesake-probability

The draft treats the formula as its own construction. It is the search version of the island problem: section 2.3 of the reference gives it as the mean of 1/U and credits Yellin (1979), Journal of Economic Literature 17(2), 583-584, whose own record was not seen. The closed form follows for a binomial number of strangers with the trait.

### pairwise-precision-recall

The reference is a study of evaluation measures for entity resolution, not the origin of the measure; its record was seen, its text was not read.

### record-canonicalisation

The reference is a survey cited by the review in the draft; its record was seen, its text was not read.

### smered-split-merge

Journal version: Steorts, Hall and Fienberg (2016), Journal of the American Statistical Association 111(516), 10.1080/01621459.2015.1105807.

### analytic-confidence-dimensions

The paper gives no single formula for the three measures; any formulas on the page are a choice of the page and must be marked so.

### deception-capped-likelihood-ratio

The draft treats the formula as its own construction. It has the form known, from memory, from the reference, with q as the false positive probability and 1/L as the random match probability; only the record was seen, so check the formula in the text. Reading q as deliberate planting is an extension.

### digital-evidence-bayesian-network

Only the record of the chapter was seen; its text is closed. The steps in the draft are the textbook construction.

### self-reported-counter-audit

The authors note that a skilled statistician could still forge such data.

### truthfinder

Record checked, paper not read; the formulas in the draft are from memory and need checking before implementation.

### capture-recapture-jackknife

The formula was not checked in the paper; the first-order form D + f1(k-1)/k is from memory. Distinct from the resampling jackknife.

### lincoln-petersen

Title, author and year were seen in OpenAlex (AGRIS record); the series number Circular 118 is from memory. Petersen (1896) is the earlier source for fish marking; Goudie and Goudie (2007), doi 10.1111/j.1467-985x.2007.00479.x, discuss who deserves the credit. Undefined when the overlap is zero.

### loglinear-capture-recapture

The highest-order interaction is set to zero because the data cannot identify it.

### odds-ratio-sensitivity

The draft's equation numbers refer to the first author's 2016 dissertation, not to this article.

### profile-likelihood-interval

The draft named no primary source; Cormack was chosen by title and record, not read. The general computing method is Venzon and Moolgavkar (1988), doi 10.2307/2347496.

### sample-coverage-estimator

Neither paper could be opened. The draft's step "divide the counts of shared units by the coverage" is doubtful: from memory the numerator is the distinct count less the average number of singletons. Read the paper before implementing the numerator and the dependence term.

### best-predictor-region

Book record checked; the content was seen by the reviewer only in the author's slides. Sampling the completions gives an inner approximation of the region.

### closed-world-query

The draft gives 1977; the published chapter is from 1978.

### contaminated-mean-bounds

For corrupted (not only contaminated) data each trimmed mean is mixed with the matching end of the outcome range.

### data-currency-decay

Paper not opened; the formula comes from related work of the same authors and assumes an exponentially distributed shelf life.

### ecological-bounds

Record checked, paper not read; the formulas follow from elementary probability.

### instrumental-intersection-bounds

The draft saw the result in slides and a handbook chapter, not in the paper. The stated equality is of means; equality of whole distributions is a stronger variant.

### interval-covariate-bounds

Seen by the reviewer in a handbook chapter, not in the paper.

### knowledge-order-logic

Record checked, chapter not read: chosen because the citing paper credits the completeness result to Blamey. The truth tables go back to Kleene (1938), doi 10.2307/2267778.

### lee-trimming-bounds

Record checked; the detailed steps are from memory. The excess share is relative to the arm observed more often, and the method assumes that treatment shifts observation in one direction only.

### manski-worst-case-bounds

Book record checked; content seen only in the author's slides. An earlier paper on the same problem is Manski (1989), Anatomy of the Selection Problem, doi 10.2307/145818.

### mice-imputation

The steps in the draft are from memory; this is the authors' software paper, not their first publication on the method.

### monotone-instrument-bounds

Record checked, paper not read. The upper bound at a point is the minimum over instrument values at or above it, so that minimum runs from the top down.

### monotone-treatment-response

Seen by the reviewer in a handbook chapter, not in the paper.

### short-long-regression-bounds

The stacking construction is from memory. That the region equals the hull is credited to Molinari and Peski, not to this paper.

### stochastic-dominance-bounds

Title shortened from "Bounds for quantiles and other dominance-respecting features". Content seen only in the author's slides.

### support-function-regression-set

Seen by the reviewer in a handbook chapter, not in the paper.

### three-valued-verdict-worlds

Lipski was chosen here as the primary source for answers over possible worlds; record checked, paper not read. The draft named only Reiter (1978) and Manski (2003) as neighbouring ideas. The rules for page captures are an application, not in the paper.

### treatment-effect-bounds

For a two-valued treatment the interval is exactly as wide as the outcome range. Seen in a handbook chapter, not in the paper.

### adaptive-probe-congestion

Checked against the chapter: the scaling by the sent-to-answered ratio is stated for the group window only. Each window also has a threshold separating slow start from congestion avoidance, which the draft omits.

### blackrock-permutation

Checked against the masscan source, which cites this paper. Its round function is built for speed and has no cryptographic strength.

### burst-outage-detection

Record checked; the window and threshold come from the draft and were not re-read here.

### cidr-aggregation

The RFC defines aggregation; the sort-and-merge procedure is the usual implementation.

### cyclic-group-scan-order

Checked in the paper: the prime, the root 3 and the stop at the first address. The group has no element 0, so address 0.0.0.0 is not visited.

### dangling-record-search

Meant as an audit of one's own zone.

### fingerprint-match-score

Checked against the chapter; tests missing on either side are skipped and earn no possible points.

### indexed-range-pick

Checked in the source. A well-known technique with no single primary source found; masscan is an implementation, not its origin.

### isn-generation

RFC 6528 was obsoleted by RFC 9293 (2022), which carries the algorithm in section 3.4.1; it replaced RFC 1948.

### port-state-classification

Demo on recorded answers only.

### probe-coverage-plateau

Checked in the paper: about 98 percent for a single SYN. Hosts that never answer stay invisible, so the plateau is itself an estimate.

### range-to-cidr

Checked in the source, which treats the full range 0.0.0.0 to 255.255.255.255 as a special case. A well-known greedy method with no single primary source found.

### service-probe-matching

Checked against the chapter: remaining probes go in file order, and rarity decides which are skipped rather than the order, so the draft summary's "by rarity" was corrected. Demo on recorded greetings only.

### sharded-permutation-scan

Checked in main.c: workers start at offsets 0 to n-1 and step by n, times the number of network adapters.

### stateless-cookie-probe

Bernstein's page dates the idea to 16 September 1996 and describes server defence against SYN floods; the page itself has no publication date. The use for scanning is seen in masscan (src/syn-cookie.c) and in the ZMap paper (2013), which compares its own scheme to SYN cookies.

### integrated-ownership-no-double-count

The citing paper credits the formula to Huber and Ryll (1989), for which no record was found. The draft DOI 10.2139/ssrn.672701 is the working paper; replaced by the published version. The sum to one was re-derived by hand; it assumes that every ownership chain ends at an ultimate shareholder.

### network-control-value

The authors attribute the index to Hubbell; that work was not looked up.

### relative-control-model

The reference is the source credited for the relative model (record checked, not read). All three models are set side by side in Vitali, Glattfelder and Battiston (2011), doi 10.1371/journal.pone.0025995, the draft's DOI.

### threshold-control-closure

Published online in 2006 and in volume 18 (2007). Rings without an ultimate owner are left undefined.

### top-holder-concentration

A Lorenz-type curve read from the largest holder down; the general curve is older than this paper.

### ultimate-owner-tracing

The threshold (20 percent, 10 as a check) must hold at every link; shares are not multiplied along the chain.

### assignment-scheme-predictability

Kept at the level of the principle; build it on an invented issuing office only.

### linkage-attack-join

Show it as a risk measure on invented data only. A one-to-one match proves identity only if both tables cover the same people.

### qname-minimisation

RFC 7816 was obsoleted by RFC 9156 (Bortzmeyer, Dolmans, Hoffman, 2021); implement from the newer text.

### causal-snapshot-consistency

The reference defines the criterion. The vector-clock test comes from the follow-up by Ottmann, Breitinger and Freiling; a candidate record is An Experimental Assessment of Inconsistencies in Memory Forensics (2023), doi 10.1145/3628600, not confirmed as the one the draft read.

### file-signature-identification

The guide describes the practice but is not its origin; the longest-match rule is this entry's own tie-break. A header can be altered on purpose.

### forensic-image-verification

The 2006 text speaks of MD5 and SHA-1; use SHA-256 today.

### multi-input-address-clustering

Record checked (Crossref dates it 2012), chapter not read. The observation is already in section 10 of the Bitcoin white paper (Nakamoto, 2008), checked. Joint transactions such as CoinJoin break the assumption; a cluster is a lead, not an identity.

### one-time-change-detection

Rests on wallet habits of 2013; a few false links can merge unrelated users into one giant cluster.

### peeling-chain-tracing

The result is only as reliable as the change-address heuristic.

### prov-event-order-check

The source states the cycle condition; testing it through strongly connected components is an implementation choice.

### snapshot-anachronism

The source leaves the limit to the user: a strict one also flags honest resources.

### where-provenance

Depends on how the query is written, so it is defined for a restricted class of queries.

### code-coverage-criteria

The cited paper uses these established criteria and did not introduce them; the primary source is still to be found.

### constraint-based-test-generation

The draft summary counts three solved conditions; as its own steps say, only reachability and necessity are solved, while sufficiency is checked by running.

### forward-simulation-refinement

The draft named the seL4 paper (10.1145/1629575.1629596), which applies the method; this reference is a treatment of the method itself. Record checked, text not read; earlier work on simulation exists.

### mutant-sampling

The survey attributes sampling to Acree (1980) and Budd (1980) and the sequential variant to Sahinoglu and Spafford; no record of those exact works was found.

### mutation-analysis

Deciding whether a mutant is equivalent is undecidable in general, so the score is usually an estimate.

### setup-randomization

Section 7.1.2 was read: the paper varies parameters known to cause bias (22 link orders by 22 environment sizes, a full cross product) and compares the distributions with a t-test. This replaces the reconstructed steps.

### shared-vector-twin-testing

McKeeman describes differential testing with randomly generated inputs; the fixed shared vectors are a variant.

### small-scope-exhaustive-check

Only the book's record was checked. It is cited for the small scope hypothesis; the bit-mask oracle is not from it. The check proves nothing beyond the chosen size.

### weak-mutation

Howden covers weak mutation only; the firm variant is due to Woodward and Halewood (1988), 10.1109/WST.1988.5370.

### cargo-dependency-resolution

The book calls its pseudo-code an approximation of the real resolver.

### diverse-double-compiling

The arXiv copy is dated 2010. A mismatch alone does not prove an attack; it may come from a build that is not deterministic.

### hash-reference-scan

Misses references stored compressed or encoded.

### input-addressed-store-path

Hashing modulo fixed-output derivations comes from Dolstra's 2006 thesis, section 5.4, not from the 2004 paper.

### rebuild-consensus

The source says the sum reported by at least half of the builders may be the one to trust, and calls a practical consensus mechanism a future challenge.

### recursive-structural-diff

The paper describes the tool diffoscope; pairing by name and the hex-dump fallback are not stated in the passage read.

### truck-factor

Greedy removal is a heuristic, so the count can exceed the true minimum.

### trusting-trust-attack

Best shown with its countermeasure, diverse double-compiling.

### rds-syndrome-sync

The draft named IEC 62106, whose record was not found; EN 50067 was read instead. It has five offset words (A, B, C, C', D), so the third block may be C or C'. The code can correct bursts up to 5 bits; limiting it to 1 or 2 bits is a design choice.

### hmac

The record also exists for RFC 2104 (10.17487/RFC2104), the specification to follow for exact padding. Constant-time comparison is implementation practice.

### rainbow-table

Only the bibliographic record was checked; the chain steps should be read against the paper before a page is made.

### registrable-domain-extraction

The draft DOI (10.1145/3278532.3278562) is a paper that uses the list; the format page defines the rule precedence.

### rake-keywords

Only the bibliographic record was checked, not the scoring steps.

### content-keyed-task-cache

The article introduces the tool and its text was not read; the caching steps come from the current Nextflow documentation. Memoised builds are older.

### single-flight-start

The Go package shares the result of a function call; keeping one long-lived program running for all callers is an extension of it.

### atomic-reference-counting

Collins is cited for reference counting itself (record checked, text not read). The atomic version and its memory orderings are from the Rustonomicon, https://doc.rust-lang.org/nomicon/arc-mutex/arc-clone.html.

### lock-free-ring-handover

Only the record was checked, so whether the paper covers this exact ring is still to be read. On weakly ordered processors the counters need release and acquire ordering, which the draft omits.

### tcp-state-machine

The current specification; the earlier one is RFC 793 (1981).

### three-way-handshake

The current specification; the earlier one is RFC 793 (1981).

### delayed-ack

RFC 9293, section 3.8.6.3, carries the rule in the current specification.

### fast-retransmit-recovery

The specification of the method; the ideas are credited to Jacobson, whose original text for this part was not looked up.

### nagle-algorithm

Together with delayed acknowledgement it can add a pause.

### operation-budget

The limit bounds operations, not time: one call into the host can still take arbitrarily long.

### retransmission-timeout

The estimator goes back to Jacobson (1988), Congestion Avoidance and Control, 10.1145/52324.52356; RFC 6298 fixes the constants used here.

### silly-window-sender

Clark (1982), RFC 813, first describes the problem but uses another sender rule: the ratio of usable to offered window, about 25 percent. The half-window rule is that of RFC 9293.

### zero-window-probe

The source asks for exponential growth of the interval; doubling is the usual choice.

### internet-checksum

Does not notice swapped 16-bit words. In TCP the sum also covers a pseudo-header, which the draft omits.

### timestamp-state-machine-replication

Does not tolerate a failed process. Ties between equal timestamps are broken by a fixed order of processes.

### timestamp-staleness-rebuild

Fails when clocks are wrong or a file changes without a newer timestamp.

### wildcard-rule-dag-resolution

The draft's steps were read in a companion conference paper by the same authors, not in this article. If several rules match one file, the choice must be made explicit.

### atomic-file-replace

POSIX is the source for the rename step only; the flushes that make the replacement survive a crash are a separate practice.

### content-addressed-store

The title in the draft is corrected (Archival Data Storage). Venti stores blocks; whole files under SHA-256 are a variant of the same idea.

### rooted-store-garbage-collection

The draft named McCarthy (1960), 10.1145/367177.367199, for mark and sweep in general; section 5.6 of the thesis (read) describes this very method with the deletion order.

### modular-sequence-window

The order is meaningful only for numbers less than 2^31 apart.
