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
