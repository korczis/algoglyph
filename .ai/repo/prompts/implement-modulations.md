---
name: implement-modulations
description: implement every listed modulation and waveform, both directions, as parametric families in the dsp kernel, with every surface derived and proven
---

# Implement the modulations: both directions, one kernel, every surface derived

Build a modulator and a demodulator for every variant in section 3. Each variant is a row of
parameters over a small number of shared mechanisms, never its own copy of code. Each ends tested,
benchmarked, documented, proven where there is something exact to prove, shown in the UI, callable
over API and MCP, used by waveglass where it receives, and live in production.

{{CONTEXT}}

Work through the waves in section 9 without stopping between them. Ask the owner only when a choice
is theirs and a wrong guess would be expensive to undo. A rule in `.ai/repo/rules/` outranks this
prompt; if the two disagree, follow the rule and report the disagreement.

## 1. Starting point: measured 2026-12-26, so measure it again

Do not rebuild what exists, and do not trust this list after the date above. Run `git fetch`,
`gh pr list` and `git worktree list` in both repositories, and announce your paths on the board.

**algoglyph, on `main`**, `crates/algoglyph-kernels/src/dsp/`: windows, FIR design, decimation,
resampling, NCO, FFT, spectrum, FM discriminator and de-emphasis, WFM with stereo, NFM and AM
receivers, RDS (biphase BPSK), Mode S (PPM), test-signal synthesis, SINAD, a streaming C ABI and four
`algoglyph.dsp.*` capabilities.

**In flight:**

| Work | Where | What it means for you |
|---|---|---|
| OOK bursts | #181, inside #182 | the OOK receiver; extend it |
| FSK bursts, `gate.rs`, `slice.rs`, `two_tone.rs` | local branch `feature/dsp-fsk-bursts` | the 2-FSK receiver; coordinate with its session |
| Squelch; offset, AFC, CTCSS | #185, #187 | receiver services; reuse |
| Goertzel; direct digital synthesis | #188, #189 | detector bank; oscillator |
| One folder per algorithm; completeness (ADR 0042) | #191, #184 | the shape every new package must have |
| Papers and Rhai hooks | #180 | page format and extension points |
| Knowledge base: 28 modulations, 50 signals, cited | waveglass #104 | **the** catalogue of facts; link to it, and fill its gaps (below) |
| Czech frequency plan: 598 blocks | waveglass #100 | **the** allocation data; link to it |

**Planned catalogue entries to make live instead of adding twins:** `qam-modulation`,
`ofdm-modulation`, `am-envelope-detector`, `costas-loop`, `digital-pll`, `gardner-timing-recovery`,
`gold-codes`, `matched-filter`, `raised-cosine-pulse-shaping`, `viterbi-convolutional-decoding`,
`binary-reflected-gray-code`. Plan issues `IC-signals-signal-05` and `-06` own most of them; land the
work under those issues.

**Missing on `main`:** a line-coverage gate for Rust, a modem abstraction, soft decisions, symbol
timing recovery, and any constellation code.

**Decided already (waveglass ADR 0002):** algoglyph owns the arithmetic. waveglass pins a revision
and runs the same Rust natively and as wasm. API and MCP carry control and bounded clips. A live
sample stream goes through the C ABI in a worker or worklet, never through a tool call per block.

**The CTU files**, compared 2026-12-26 (`ctu_modulations.json`, SHA-256 `463d301b…`; its CSV and pack
say the same). Use them as a cross-check and a list of standards, not as another catalogue:

- **Bands: nothing to import.** The pack's regulator export and waveglass #100's hold the same 27
  tables, byte for byte. Of the 598 intervals one differs, 22.55-23.55 GHz, which waveglass ends at
  23.15 GHz on purpose and records as a correction.
- **Modulations: the two lists of 28 are different lists.** waveglass counts family nodes and
  waveforms among its 28. It has no record of its own for ISB, VSB, CPFSK, OQPSK, DPSK in general,
  DBPSK, DQPSK, π/8-D8PSK, APSK, PAM, PWM, DFT-s-OFDM, BOC and its relatives, AFSK, or FMCW. Add
  each as a cited record in waveglass's `knowledge/`, in the wave that implements it.
- **Every row and waveform in the files is covered by section 3.** `wf.single` is the default there,
  not a scheme.
- **Sources to open for section 4:** ETSI TS 138 211 (PSK and QAM mapping, OFDM, DFT-s-OFDM),
  TS 145 004 (GMSK, 8-PSK), TS 100 392-2 (π/4-DQPSK, π/8-D8PSK), EN 301 841-1 (D8PSK), EN 300 401
  (DQPSK on OFDM), EN 302 755 (QAM on OFDM), EN 302 307-2 (APSK), TS 102 361-1 (4-FSK), the Galileo
  OS SIS ICD (BOC family), ITU Radio Regulations Appendix 1 (analogue and pulse classes). Check for a
  newer edition. The files cite nothing for OQPSK, so find its source yourself.
- **What they do not give:** by their own account, profiles lack filters, symbol mapping, framing and
  test vectors, and `implementations` is empty. A row there is no evidence of support. A null is
  unknown; never fill it with a default.

## 2. Architecture

### Layers

New code goes to `crates/algoglyph-kernels/src/dsp/modem/`. A layer imports only from layers above it
in this table, and a test reads the imports and refuses anything else.

| Layer | Holds | Written once for |
|---|---|---|
| `bits` | packing, Gray code, differential coding modulo M, PN sequences | every digital family |
| `map` | `Constellation { points, labels }` and its generators: ASK, PSK, square QAM, cross QAM, APSK | all linear modulation, OFDM subcarriers |
| `pulse` | rectangular, half-sine, root raised cosine, Gaussian; matched filters | linear and continuous-phase |
| `carrier` | the linear IQ path; the phase integrator; sideband selection | AM, SSB, FM, PM, CPM |
| `sync` | AGC, carrier recovery, symbol timing, frame and phase-ambiguity resolution | every coherent receiver |
| `detect` | nearest point, max-log LLR, differential, energy bank, discriminator, sequence (Viterbi) | every receiver |
| `family` | a family as a composition of the above | the variants |
| `waveform` | OFDM, spreading, chirps, navigation subcarriers, radar | section 3, second table |
| `channel` | seeded noise, frequency, phase, timing and clock offset, multipath | tests, examples, plates |
| `metrics` | BER, SER, EVM, SINAD, occupied bandwidth, PAPR | tests, examples, plates |

Reuse the existing `nco`, `fir`, `fft`, `resample`, `fm`, `measure` and `synth`. Where they already
hold something this table names, move or extend it with its committed fixtures unchanged.

### Contracts

- A **modulator** maps a typed payload (bits, symbols, audio, or none) to IQ or a real baseband. A
  **demodulator** maps samples to a typed result: hard bits, soft bits, audio, pulse values, or an
  estimate (delay, Doppler, range). The type says which. Radar returns estimates, never invented bits.
- Both are streaming: state survives between calls, any split into blocks gives the output of the
  whole, no allocation after the first call at a given block size, and latency and flush are explicit.
- Every parameter is validated in one place and refused with a typed reason. Nothing is clamped
  silently.
- Units and conventions are written in the module doc and tested: sample rate, symbol rate, average
  symbol energy 1, bit order, sign of the phase, LLR sign, Eb/N0 against Es/N0.
- `modem` keeps the `dsp` feature free of dependencies and stands alone in `scripts/kernel-alone.sh`.
- Each decision (slicer, loop, timing detector) can be replaced through a trait or closure, as
  `squelch::Gate` and `afc::Tuner` do.

### One registry, everything else derived

One `const` table in `modem` holds the variants: id, family, parameters and their bounds, payload type,
result type, aliases, profile links, and, per direction, the reason when one does not apply. The
capability `algoglyph.dsp.modulations` exports it. The UI selector, pages, API schemas, MCP tools, docs
tables, completion matrix and waveglass's mode list all read that export. Adding an order to a family
is one row plus its cases; if it needs new code in a surface, the design is wrong.

Three things stay apart, joined by id:

- **mechanism**: an algorithm package in `algorithms/<id>/` (Gray code, Costas loop, cross QAM);
- **variant**: a registry row with a derived page (64-QAM, DQPSK, J3E);
- **profile**: a whole system (DMR, DAB+, DVB-T2, AIS, FT8, GSM, LoRa). Its record lives in
  waveglass's knowledge base and names the variants it uses. Decoding a profile is out of scope, and
  no page may suggest that a variant decodes one.

### Capabilities

One typed capability per family, not one with a union input (the reasoning of ADR 0038) and not one
per variant. Each builds a signal or takes a bounded clip, passes the stated channel, demodulates and
returns the recovered payload with its measures. Propose the exact split in the ADR.

## 3. What must exist

"General M" means powers of two within a bound the ADR fixes and the validator enforces. Every named
order is tested by itself; the general case by property tests over the whole bound.

### Modulations

| Family | Variants | What must not be blurred |
|---|---|---|
| Analogue amplitude | AM/DSB-FC, DSB-RC, DSB-SC; SSB as USB and LSB, each with full, reduced and suppressed carrier; ISB; VSB | Sidebands and carrier level are two independent parameters of one modulator. Envelope detection only where the carrier allows it; otherwise coherent, with the carrier error stated. ISB carries two payloads. VSB needs its filter's symmetry about the carrier tested. |
| Analogue angle | FM, with NFM and WFM as profiles; PM | PM and FM differ by an integration; test each against the other through it. NFM and WFM are parameters. |
| Digital amplitude | OOK, 2-, 4-, 8-, 16-ASK, M-ASK | State unipolar or bipolar levels. OOK is unipolar 2-ASK; bipolar 2-ASK is BPSK. |
| Digital frequency | 2-, 4-, 8-, 16-, 32-, 64-FSK, M-FSK; CPFSK, GFSK, MSK, GMSK | One phase integrator with index h, pulse and BT. Orthogonal spacing differs for coherent and non-coherent detection. MSK is CPFSK at h = 1/2 and equals OQPSK with half-sine pulses: test it. GMSK's intersymbol interference needs a stated detector. |
| Digital phase | BPSK, QPSK, OQPSK, 8-, 16-, 32-PSK, M-PSK | OQPSK keeps a half-symbol offset as state across blocks. A coherent receiver has an M-fold phase ambiguity; say how it is resolved. A fixed rotation per symbol is a parameter, not a new variant and not differential: test π/2-BPSK (5G NR) and 3π/8-rotated 8-PSK (EDGE). |
| Differential phase | DBPSK, DQPSK, π/4-DQPSK, D8PSK (alias 8-DPSK), π/8-D8PSK, M-DPSK | Information is in the increment. The reference symbol, state across blocks and the rotation are explicit. Differential detection and coherent detection with differential decoding are different receivers. |
| Quadrature amplitude | 4-, 16-, 32-, 64-, 128-, 256-, 512-, 1024-, 2048-, 4096-QAM, M-QAM | 4-QAM and QPSK are one constellation. 32, 128, 512 and 2048 are cross-shaped and have no perfect Gray labelling: measure and publish the neighbour distances. 8-QAM has no single standard geometry, so it is refused unless one is given. |
| Amplitude and phase | 16-, 32-, 64-, 128-, 256-APSK, M-APSK | M alone does not define it. Ring sizes, radii, offsets and labels are required, and the named orders take them from a cited table. DVB-S2 and S2X vary radii with the code rate. |
| Pulse | PAM, PWM, PPM | Baseband pulses with timing. An RF carrier under them is a separate, named composition. |

### Waveforms, listed apart from modulations

| Scheme | Variants | What must not be blurred |
|---|---|---|
| Multicarrier | OFDM, CP-OFDM, DFT-s-OFDM | One transform core; the cyclic prefix and DFT precoding are stages. Subcarriers use `map`. Include channel estimation and one-tap equalisation. |
| Coded multicarrier | COFDM | OFDM composed with a separate code and interleaver, not a new modulator. |
| Spread spectrum | DSSS, FHSS, CSS | Acquisition and tracking are part of the receiver. CSS is the principle LoRa uses; do not claim LoRa compatibility. |
| Navigation | BOC, CBOC, AltBOC | Subcarrier, code and carrier are separate. Test the ambiguous side peaks of the correlation. Take component weights from the Galileo signal document. |
| Audio subcarrier | AFSK | The outer RF modulation is a required parameter; a request without it is refused. |
| Radar | FMCW, chirp, pulse trains | Demodulation means dechirp or matched filter and an estimate with its resolution and ambiguity. |

Receiver names are aliases that resolve to rows: USB and LSB to SSB, NFM and WFM to FM, CW to OOK
with a beat oscillator.

## 4. Evidence that a variant works

A round trip through your own code proves little, because the same mistake on both sides cancels.
Every variant needs all of these:

1. **Known answers from outside.** Mapping tables from the standard that defines them, cited by
   document, version and clause, and read from the document. Where no standard applies, vectors from an
   independent implementation, committed with its name, version, licence, command and digest. No Python
   enters the repository, and no GPL code is copied; running such a tool elsewhere to produce data is
   allowed when recorded.
2. **Closed forms.** Measured error rate against theory for the stated detector, wherever theory
   exists. Fix the seeds, count enough errors, and compare by a confidence interval, not a hand-picked
   tolerance. Where only a bound exists, test the bound and call it one.
3. **Identities.** The equivalences in section 3; Carson's rule as an approximation; Bessel sidebands
   for tone FM; image rejection for SSB; matched-filter output free of intersymbol interference.
4. **Impairments.** Frequency, phase, timing and clock offset, level, and multipath where relevant.
   Publish the range that works and test one point beyond it, where the receiver must report a lost
   lock instead of confident nonsense.
5. **Streaming.** Blocks of 1, primes, and larger than any internal buffer give the same output.
6. **Refusals.** Each typed reason has a case. Fuzz the validator and the ABI; NaN, infinity, empty and
   oversized input never panic.
7. **Noise only.** A receiver fed noise has a measured false-detection rate.

Cross-target comparison is exact for integers and bits, and within a derived tolerance for floats:
`sin` and `cos` differ between libraries, so never commit a hash of float output.

## 5. Tests at 100 %, and what that means here

| Code | Measured by | Bar |
|---|---|---|
| Rust in `modem` | `cargo llvm-cov`, a new gate in CI and pre-push | every line and region; no baseline for this module |
| Rhai packages | the `algoglyph-rhai-coverage` crate of #184 | every statement; `check` refuses every planted lie |
| wasm | the same fixtures through the C ABI in Node and in a browser | every exported function, and agreement with native |
| TypeScript and UI | `scripts/coverage.mjs`, Playwright on real pages | every changed line |
| API and MCP | `just mcp-contract`, `test/mcp-certificates.test.ts` | every capability, example and refusal, on every transport |
| waveglass | its `new-code-tested` and `proven-and-measured` gates | their own bars |

Coverage shows that a line ran, not that a test would notice it breaking. For `map`, `bits` and
`detect`, also plant mutants (a swapped label, a wrong sign, an off-by-one symbol) and show each one
caught. An unreachable line is deleted, or exempted with a written reason. Prove each new gate against
input it must refuse.

## 6. Lean 4

The project has no mathlib, forbids `axiom`, `native_decide` and unlisted `sorry`, and proves models,
not the Rust. So prove the exact, discrete core, for all sizes rather than by enumeration, and list
what is not proved in each header.

**Prove:**

- Gray code: decoding inverts encoding; consecutive codes differ in one bit.
- Differential coding modulo M: decoding inverts encoding; a constant rotation changes nothing after
  the reference symbol.
- π/4-DQPSK and π/8-D8PSK: the phase index alternates between the two sub-constellations.
- Square QAM: labels and lattice points correspond one to one; neighbours differ in one bit.
- Cross QAM: the point count is 2^(2k+1) for k ≥ 2, points are distinct, and the four corners are absent.
- APSK: labels correspond one to one with (ring, position) when the ring sizes sum to M.
- The PAM slicer returns a nearest level for every integer input, outside the range too.
- OQPSK: I and Q never change at the same half-symbol tick.
- CPM with rational h: the phase state stays in a finite set of known size.
- PWM and PPM: decoding inverts encoding, and still does under jitter below half a step.
- DSSS over the integers: despreading gives code length times the bit; fewer than half the chips wrong
  keeps its sign.
- CSS: dechirping turns a cyclic shift into a constant index step, modulo N.
- Cyclic prefix: when the channel is no longer than the prefix plus one sample, linear convolution
  equals circular convolution on the kept samples, over any commutative ring.
- BOC: a ±1 subcarrier multiplied by itself is 1, so wiping it off restores the code.

**Do not claim:** floating-point behaviour, filter responses, error rates, loop convergence, or
anything about noise. Those are measured. A mechanism with nothing exact to prove (SSB filtering, AGC)
carries that written reason instead of a decorative theorem. Generate `cases.lean` from the same
`cases.json` the Rhai and Rust run, so model, reference and kernel are held to the same answers.

## 7. Benchmarks and examples

- Extend `just dsp-bench`: for each family, direction and representative order, report samples per
  second, the multiple of real time at a stated rate, and latency; native and wasm; with the host, load
  and compiler named. Report median and spread, never one run.
- Test exactly what does not depend on load: no allocation after warm-up, and operation counts for the
  slicers. A square QAM slicer must not search all points; compare it with the exhaustive search as its
  oracle.
- Follow each repository's rule on time bounds: algoglyph's benchmarks measure and gate no time;
  waveglass holds bounds.
- Examples are run by tests: a doctest per public type, one Rhai script per family in `examples/dsp/`,
  one livebook that goes from bits to constellation to noise to error rate, and one API and one MCP
  request per capability, taken from the fixtures.

## 8. Surfaces

- **UI.** One generic modem view, driven by the registry and built on the existing plate stage,
  Flowbite Pro and the ECharts layer: choose family, order and parameters, disturb the channel, and see
  the constellation or phase path, eye, spectrum, bits in and out, and measured against theoretical
  error rate. The state lives in the URL. It works at 390 px and by keyboard, in both themes, with a
  text equivalent for each figure and nothing moving unprompted. Large orders are drawn without
  freezing the page, and the main-thread budget holds.
- **Pages.** Every variant and mechanism has a derived, linked, indexed page of paper quality:
  definition, derivation, parameters, receiver, limits, proofs, measurements, references. English and
  Czech. Aliases lead to their row. Facts about real systems link to waveglass's knowledge base.
- **API and MCP.** Everything comes from the runtime registry: CLI, HTTP with OpenAPI, native MCP, the
  service worker and WebMCP. Limits on samples, symbols and time are declared and enforced. A tool whose
  answer has a checkable certificate gets one, with mutants.
- **waveglass.** After an algoglyph wave merges, pin that revision, derive the demodulator choices from
  the export, and run them in the existing worker on live and recorded IQ. Keep these states apart on
  its pages: cited, implemented, tested on synthetic signals, received on air. Only a recording earns
  the last one.
- **No transmission.** This work produces samples in memory and files. Sending any of them to a radio
  is waveglass ADR 0016's decision, one person's consent for each send, and no tool here may do it.

## 9. Order

Each wave is one pull request that can merge alone: complete on every surface, deployed and verified
before its successor merges. CI is slow, so run the checks for what you touched locally and push once.

0. **Decide.** Write the ADR (claim its number across all branches first): layers, conventions,
   registry, capability split, bounds for general M, and the coverage gate. Have it reviewed by someone
   who has not seen your reasoning. Settle overlaps with the sessions in section 1.
1. **One variant through everything.** QPSK, both directions, with `bits`, `map`, `pulse`, `sync`,
   `detect`, `channel`, `metrics`, the Rust coverage gate, Lean, bench, UI, API, MCP, docs and
   waveglass. Fix the architecture here, while it is cheap.
2. **Linear:** ASK, PSK, OQPSK, square and cross QAM, APSK, with soft decisions.
3. **Differential:** all DPSK rows.
4. **Continuous phase:** FSK, CPFSK, MSK, GFSK, GMSK, joined with the burst receivers.
5. **Analogue:** the AM, SSB, ISB, VSB, FM and PM rows, keeping today's receivers' fixtures.
6. **Pulse:** PAM, PWM, PPM, joined with Mode S and the device protocols' keying.
7. **Multicarrier:** OFDM, CP-OFDM, DFT-s-OFDM, COFDM.
8. **Spread and navigation:** DSSS, FHSS, CSS, BOC, CBOC, AltBOC.
9. **Composed and radar:** AFSK, FMCW, chirp, pulse trains.

If waves run in parallel after wave 1, each has its own worktree and owner, and only one session at a
time changes `bits`, `map`, `sync`, `detect` or the registry.

## 10. Done

Generate the completion matrix from the registry and the evidence; never type it. Rows are variant ×
direction. Columns: Rust, wasm, Rhai or its reason, outside reference, theory or its reason,
impairments, coverage, Lean or its reason, benchmark, example, docs in both languages, page, UI, API,
MCP, waveglass or its reason, production. Each cell links to its evidence. The gate refuses an empty
cell, a reason that is no longer true, and a variant named in section 3 that has no row.

The work is done when, for every row:

- the matrix gate, `just verify`, `just lean`, the Rust coverage gate and waveglass's own gates pass;
- the commit is on `main` in both repositories, and production serves it;
- a real browser on production has modulated and demodulated each family, at phone and desktop width;
- the live pages have been opened for the owner, and `majordomus finish --outcome completed` accepts.

After each wave, report the rows closed with their commands and results, the measured operating
limits, what failed or was not run, and what comes next. Say "implemented", "tested", "proved for the
model" or "received on air" only where that is exactly what the evidence shows.
