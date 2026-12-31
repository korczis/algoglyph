# Third-party software

The built site bundles these libraries from `node_modules` (versions are exact pins in
`package.json`; nothing is loaded from a CDN):

| Library    | Version | Licence     | Origin                                   |
|------------|---------|-------------|------------------------------------------|
| p5.js      | 2.3.4   | LGPL-2.1    | https://github.com/processing/p5.js      |
| Alpine.js  | 3.17.5  | MIT         | https://github.com/alpinejs/alpine       |
| Flowbite   | 4.0.2   | MIT         | https://github.com/themesberg/flowbite   |
| Tailwind CSS | 4.3.5 | MIT         | https://github.com/tailwindlabs/tailwindcss |

The camera's pose model and its runtime are served as unmodified copies from `public/pose/`, pinned by
SHA-256 in `src/core/pose/files.json` and loaded only when a reader starts the camera (ADR 0037):

| Component | Version | Licence | Origin |
|-----------|---------|---------|--------|
| MoveNet SinglePose Thunder (weights) | 4 | Apache-2.0 | https://www.kaggle.com/models/google/movenet |
| TensorFlow.js (core, converter, WASM back end) | 4.22.0 | Apache-2.0 | https://github.com/tensorflow/tfjs |

The formulas are typeset to MathML by [Temml](https://github.com/ronkok/Temml) (MIT) when the site is
built, and drawn in STIX Two Math 2.13 (SIL Open Font License 1.1, `public/fonts/OFL.txt`,
https://github.com/stipub/stixfonts), a subset of its glyphs in `public/fonts/`.

The Apache-2.0 text is `public/pose/LICENSE.txt`; `public/pose/NOTICE.txt` names the authors.
`src/core/pose/crop.ts` is a port of part of TensorFlow.js's pose-detection library
(https://github.com/tensorflow/tfjs-models, Apache-2.0, Copyright 2021 Google LLC).

p5.js is LGPL-2.1: its unmodified source is available from the origin above at the pinned
version, and the bundle can be rebuilt against any compatible p5.js with `npm run build`.

The page markup adapts the owner's licensed Flowbite Pro templates. No Flowbite Pro source
file is part of this repository or of the built site.

## Ported source

`crates/algoglyph-kernels/src/dsp/squitter/` ports the reading of Mode S replies (the address
recovered from the parity, the identity code, Gillham's altitude code and the status fields) and of
surface positions (the layout, the steps of the speed and the decoding beside a known place) from
dump1090 (https://github.com/antirez/dump1090), and `fixtures/dsp-mode-s/vectors.txt` holds what it reads in
its own test recording. Its licence, BSD 3-clause:

> Copyright (c) 2012-present, Salvatore Sanfilippo <antirez@gmail.com>
> All rights reserved.
>
> Redistribution and use in source and binary forms, with or without
> modification, are permitted provided that the following conditions are met:
>
> 1. Redistributions of source code must retain the above copyright notice,
>    this list of conditions and the following disclaimer.
>
> 2. Redistributions in binary form must reproduce the above copyright notice,
>    this list of conditions and the following disclaimer in the documentation
>    and/or other materials provided with the distribution.
>
> 3. Neither the name of the copyright holder nor the names of its contributors
>    may be used to endorse or promote products derived from this software
>    without specific prior written permission.
>
> THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
> AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
> IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
> ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE
> LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
> CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
> SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
> INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
> CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
> ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
> POSSIBILITY OF SUCH DAMAGE.
