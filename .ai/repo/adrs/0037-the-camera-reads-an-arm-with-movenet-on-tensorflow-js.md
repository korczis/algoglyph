---
schema: adr/v1
id: adr-0037
kind: adr
title: The camera reads an arm with MoveNet on TensorFlow.js, served from the site
status: accepted
date: 2026-12-22
tags:
  - camera
  - privacy
  - live
  - licence
provenance:
  origin: authored
---

# 37. The camera reads an arm with MoveNet on TensorFlow.js, served from the site

## Context

Issue #72 wants a reader to bend their own elbow in front of the camera on the `joint-angle` plate.
Issue #71 wants a camera landmark as the input of `one-euro-filter`; its pointer half is live. Both
need a model that finds body points in a frame and runs only in the browser. The owner was asked
via AskUserQuestion on 2026-12-22 (session `950977e0-c06a-4222-b5df-0a30d753f1e6`), verbatim:

> Camera input for joint-angle (#72) and the one-euro filter (#71) needs a pose model that runs
> only in the browser. Which way?
>
> Options: "Research, then ADR (Recommended)", "Not now".

Answer, verbatim: "Research, then ADR (Recommended)", described as: "I compare the candidate models
by licence, download size and speed and write a proposed ADR for you to accept. Nothing is built
before that."

What the site fixes in advance:

- It is static, MIT licensed and public. No frame and no request may leave the page.
- GitHub Pages sends no COOP or COEP header (read from production on 2026-12-22), so the page is not
  cross-origin isolated and has no `SharedArrayBuffer`. Threaded WebAssembly is out.
- `joint-angle` needs shoulder, elbow and wrist. `one-euro-filter` needs any one point; a wrist does.
- `src/core/camera.ts` takes one frame and switches the camera off. A live arm needs a stream.

## Comparison

Read on 2026-12-22. Sizes are bytes of the published files, as "raw / gzip -9", runtime plus model,
measured on downloaded copies. Speeds and accuracies are each source's own and use different data,
metrics and devices, so they do not compare across rows; "Measured here" does.

| | MoveNet Lightning (Thunder), TensorFlow.js 4.22.0 | MediaPipe Pose Landmarker lite (full), tasks-vision 0.10.35 | The same models, tasks-vision 1.0.0 to 1.5.0 | RTMPose-t, ONNX Runtime Web 1.31.1 | MediaPipe Hand Landmarker |
| --- | --- | --- | --- | --- | --- |
| Shoulder, elbow, wrist | yes, [17 points][mn-card] | yes, [33 points][mp-card] | yes | yes, [COCO points][rtm] | no: [21 hand points][hand-doc], the wrist only |
| Code licence | Apache-2.0 ([tfjs][tfjs]) | Apache-2.0 ([npm][mp-npm]); the package has no licence or notice file, and a user [asks about MPL-licensed Eigen inside][mp-eigen], with no specific answer | Apache-2.0; 1.5.0 ships LICENSE and NOTICE | MIT ([ORT][ort]), Apache-2.0 ([MMPose][mmpose]) | as MediaPipe |
| Weights licence | Apache-2.0 ([model card][mn-card], [model page][mn-kaggle]) | Apache-2.0 ([model card][mp-card]; [a maintainer, for the full bundle][mp-6306]) | the same files | repository Apache-2.0; no separate statement for the weights found. The person detector it is paired with is trained on [Human-Art, offered for non-commercial use][humanart] | Apache-2.0 ([model card][hand-card]) |
| Use the authors exclude | [surveillance, identity recognition, several people][mn-card] | [the same, plus life-critical decisions, a hidden head, over 4 m away][mp-card] | the same | none found | [surveillance, identity, gloves, held objects][hand-card] |
| Sends anything | no request seen; the only addresses in the three packages are documentation and licence links | no request seen | **yes: usage metrics to `odml.pa.googleapis.com`, [no opt-out planned][mp-6291], and the developer must [obtain the reader's consent][mp-privacy]** | no telemetry address in the bundle | as its runtime version |
| Download | Lightning 6,009,331 / 4,655,664; Thunder 13,836,365 / 11,900,767 ([runtime][tfwasm], [weights][mn-kaggle]) | lite 17,390,400 / 8,346,951; full 21,010,852 / 11,746,356 ([runtime][mp-npm], [lite][mp-lite], [full][mp-full]) | lite with 1.5.0: 20,085,134 / 8,902,614 | 28,277,679 / about 16.3 MB, without the detector (20,283,006 raw) ([model][rtm-t], [detector][yolox]) | with 0.10.35: 19,431,759 / 9,205,041 ([model][hand-task]) |
| Needs | WASM (SIMD, or a slower build without), or WebGL, or WebGPU; threads optional | WASM (SIMD and non-SIMD builds), WebGL for the GPU delegate; ran without threads | as 0.10.35; from 1.2.2 the package has no non-SIMD build | WASM SIMD; without isolation it sets one thread; WebGPU in a larger build | as MediaPipe |
| Self-hosted | all files; ran here so | all files; ran here so | all files, but the metrics call stays | all files | all files |
| Browsers | Chromium and WebKit ran here | [Chrome, Edge, Safari, Firefox][mp-web]; Chromium and WebKit ran here | the same page | not run here | [the same page][mp-web] |
| Accuracy, source's own | mAP on 1161 fitness images, [men 90.2, women 87.8 (93.7, 92.3)][mn-card]; on COCO single person 67.4 and 65.4 (78.7, 76.6) | [PDJ, 1400 phone photos: 87.0 (91.8)][mp-card] | the same | [AP 65.9 on COCO][rtm] | [see the card][hand-card] |
| Speed, source's own | [17.8 ms (33.8 ms), 2019 13-inch laptop, Chrome WebGL][mn-card]; [34 (12) fps on a Pixel 5, WebGL][mn-speed] | [about 44 (18) fps on a Pixel 3 CPU, native TFLite, not a browser][mp-card] | none found | [3.20 ms, i7-11700, native ORT, not a browser][rtm] | [17.12 ms CPU, Pixel 6][hand-doc] |
| Maintenance | last release 2024-10-21; repository still fixed in 2026-12 ([releases][tfjs-rel]) | frozen 2026-04-27; fixes go to versions with metrics | active, 1.5.0 on 2026-12-18 | ORT active; MMPose last released 2024-07-12 ([releases][mmpose-rel]) | as MediaPipe |

Also read and set aside:

- **YOLO26-pose:** [AGPL-3.0 or a paid licence][yolo]. AGPL terms do not fit an MIT site.
- **Sapiens** is [CC BY-NC 4.0][sapiens]; **Sapiens2** has [Meta's own agreement][sapiens2].
- **DETRPose** is [Apache-2.0][detrpose] and newer, but publishes PyTorch weights and GPU server
  timings. The smallest checkpoint is 16,813,450 bytes, and it would need our own export.
- **LiteRT.js** 2.6.0 ([Apache-2.0][litert]) is a runtime for the same weights. Its WASM alone is
  11,131,135 / 3,089,411 bytes, against 424,594 / 136,034 for TensorFlow.js.

### Measured here

A throwaway page outside the repository, files served from localhost without COOP or COEP, headless
Chromium with a recorded clip as its camera. The clip is a drawn person whose elbow swings between
40° and 160°, so the true angle is known. "Close-up" is the same clip cropped to head, trunk and arms.
Apple M5 Pro at a load near 25, so the times are rough. The error is the RMS over about 6.5 s after
the best time shift, so it leaves out delay.

| Model, one thread | Time a frame (median) | Angle error | Angle error, close-up |
| --- | --- | --- | --- |
| MoveNet Lightning, WASM | 23.9 ms | 2.3° | 8.0° |
| MoveNet Thunder, WebGL on the GPU | 14.8 ms (WASM 84.8 ms) | 3.3° | 5.8° |
| MediaPipe lite 0.10.35, WASM | 17.5 ms | 3.8° | 3.3° |
| MediaPipe full 0.10.35, WASM | 31.2 ms | 4.4° | 4.4° |

- Every run found the figure in every frame, with `crossOriginIsolated` false.
- Every request stayed on the page's origin, except that tasks-vision 1.5.0 tried a POST to
  `https://odml.pa.googleapis.com/v1/log` when the task closed (answered locally, nothing was sent).
  The address is in the JavaScript of every stable version from 1.0.0 to 1.5.0 and in none from
  0.10.14 to 0.10.35.
- WebKit 27.2 ran MediaPipe lite and Lightning (WASM and WebGL) on a still of the clip. For a true
  100° they read 94.3° and 104.4°.
- WebGL in software, as a CI runner without a GPU has it, took 160 ms a frame or more. WASM is the
  back end for tests.
- The first WebGL start took up to 18 s, later ones under 1 s. MoveNet on WASM started in
  under 0.5 s.

## Decision

Accepted by the owner via AskUserQuestion on 2026-12-22 (session
`950977e0-c06a-4222-b5df-0a30d753f1e6`), verbatim:

> ADR 0037 navrhuje model, kterým kamera v prohlížeči pozná rameno, loket a zápěstí (#72
> joint-angle, #71 one-euro filter). Přijímáš ho? MoveNet má nejmenší stažení (asi 4,7 MB až po
> stisku tlačítka kamery) a kód i váhy pod Apache-2.0; poslední vydání jeho runtime je z října 2024.
> V měření na nakreslené postavě chyboval úhel o 2,3°, zblízka o 8,0°; na skutečné paži změřený
> není.
>
> Options: "MoveNet, nejdřív zkouška (Recommended)", "MediaPipe 0.10.35", "Kameru teď nestavět".

Answer, verbatim: "MoveNet, nejdřív zkouška (Recommended)", described as: "Přijmout ADR. Stavba
začne zkouškou na skutečné paži s předem danou hranicí; když neprojde, vrátím se k tobě. Cena: asi
6 MB cizích souborů na webu a kamera běží, dokud ji čtenář nevypne."

Both plates use **MoveNet SinglePose
Lightning on TensorFlow.js 4.22.0 with its WASM back end**
(`tfjs-core`, `tfjs-converter`, `tfjs-backend-wasm`), every file served from the site and pinned by
SHA-256. It is the smallest download, code and weights are both Apache-2.0, it has no metrics, and
its card names our case: one person 3 to 6 feet from a webcam. `joint-angle` reads one arm's
shoulder, elbow and wrist; `one-euro-filter` reads that wrist.

Lightning's close-up error is its weak point. The build therefore starts with a trial on real arms
(below) with a pass mark set beforehand. If it fails, the result goes back to the owner with the
candidates: Thunder on the same runtime, then MediaPipe lite on 0.10.35.

### After the trial, 2026-12-22

Lightning missed the pass mark from the side ([the trial](../../../docs/evidence/movenet-arm-trial.md)).
The owner was asked via AskUserQuestion (session `950977e0-c06a-4222-b5df-0a30d753f1e6`), verbatim:

> Zkouška modelu pro kameru (#71, #72): MoveNet Lightning při pohledu z boku neprošel. 90 % chyb se
> mělo vejít do 20°, vyšlo 22,9°; směr pohybu určil správně v 83 % případů místo 90 %. Zblízka
> prošel. Větší sourozenec Thunder na stejných snímcích splnil všechno (12,8° a 100 %), ale stahuje
> 11,9 MB místo 4,7 MB a na tomto Macu trvá asi 85 ms na snímek. Vzorek je malý: nejvýš 15 lidí. Jak
> dál?
>
> Options: "Thunder, ověřit na nových klipech (Recommended)", "Lightning s vyhlazováním", "Kameru
> teď nestavět".

Answer, verbatim: "Thunder, ověřit na nových klipech (Recommended)", described as: "Stejný runtime i
licence. Nejdřív ho zkusím na čerstvých záběrech se stejnou hranicí, teprve potom stavím. Cena:
větší stažení po stisku tlačítka a jen asi 12 snímků za sekundu, na telefonu možná méně."

So both plates use **Thunder** in Lightning's place, once it passes the same mark on clips the first
trial did not use. Nothing is built before that.

**Thunder passed on 2026-12-22**, on 21 fresh clips: side 4.0° at the median and 10.5° at the 90th
percentile, closer 4.2° and 10.3° (same document, second trial). On this Mac it took 90 ms a frame on
WASM and 11 ms on WebGL. No phone was measured.

## Alternatives rejected

- **MediaPipe on the current release.** It reports usage to Google and requires the reader's consent.
  Blocking or patching the call out works, but must be redone at every upgrade.
- **MediaPipe pinned at 0.10.35.** No metrics, and the better close-up reading here. But it is
  1.8 times the compressed download, will get no fix without the metrics, and has an open notice question.
- **RTMPose on ONNX Runtime Web.** Over three times the download, and its usual detector comes from
  data offered for non-commercial use.
- **The hand model.** It has no elbow, so `joint-angle` would need a second model.
- **Any CDN.** It would tell a third party who opened the camera.

## Consequences

- **Bytes.** Nothing of the model or runtime loads before the reader presses the camera button; then
  about 12 MB compressed with Thunder (13.8 MB raw). The button names the size, a sum over the pinned
  files (`src/core/pose/files.json`).
  The folder joins `LAZY` in `src/core/offline.ts`, so the offline precache leaves it out.
- **Privacy.** The camera stays on while the plate reads it, unlike today's single frame. The page
  says so and offers a stop. Leaving the plate or hiding the tab stops every track. Frames are never
  stored or sent, and points stay in memory and never enter a link.
- **Honesty.** The plate shows the model's score and gives no angle under 0.3, the card's threshold.
  The angle is the picture's, not the joint's, and the plate has no true angle for a real arm. It
  is not a medical measurement. Claims, pacing and thumbnails keep the seeded input.
- **Work.** Inference belongs in a worker, because 24 ms on this machine is a whole frame's budget.
  The model wants the crop that [the library's own detector][mn-lib] takes from the previous frame;
  the trial above had none.
- **Licence.** The site ships the Apache-2.0 text and names the model and its authors.
- **Upkeep.** TensorFlow.js moves slowly. The weights are also published for TFLite, so another
  runtime can take over.

### As built, 2026-12-22

- The files are in `public/pose/`, 14.1 MB of them with the build for browsers without WebAssembly
  SIMD, which others never load. GitHub Pages serves `.bin` with `content-encoding: gzip`, read that
  day from three such files of a public project site.
- The camera's life is `src/core/pose/session.ts`, inference `worker.ts`, the crop `crop.ts`, checked
  against numbers the library's own code gave (`test/fixtures/pose/crop.json`).
- New pictures are counted with `requestVideoFrameCallback`. In Chromium a camera stream's
  `currentTime` runs on after the picture freezes, so the clock alone would call a frozen camera live.
- The gate is `scripts/lib/audit-arm.mjs`. The drawn person has a shirt front and hands: without them
  the model's scores hung around the threshold.

### How it is tested

- Chromium plays a clip as the camera: `--use-fake-device-for-media-stream`,
  `--use-fake-ui-for-media-stream` and [`--use-file-for-fake-video-capture=<file>`][cr-switch], which
  takes [Y4M or MJPEG and repeats it][cr-file]. `scripts/lib/audit-camera.mjs` already uses the first
  two.
- The gate draws the clip itself, as here. That needs no licence and nobody's image, and gives the
  true angle. The Y4M is 83 MB, so the gate generates it and it is not committed.
- The gate checks: no model request before the press; only same-origin GETs after it; the angle range
  and error against the clip; ended tracks after stop and after leaving; the denied, missing and
  silent camera states; and an empty scene that must read no angle.
- A drawn figure does not prove a real arm. Candidates on Wikimedia Commons are few: a search found
  [a yoga elbow clip, CC BY-SA 3.0][yoga], in profile, where Lightning's median lowest score was 0.34
  and MediaPipe lite's 0.19. A clip the owner records and licenses would be better.

## What the owner accepted

1. MoveNet Lightning on TensorFlow.js, with about 5 MB loaded on the press.
2. A runtime whose last release is from October 2024.
3. A camera that stays on until the reader stops it or leaves.
4. About 6 MB of third-party binaries served by the site under Apache-2.0.
5. A trial on real arms before the plates are built, with a pass mark set beforehand.
   Its protocol and results are in [docs/evidence/movenet-arm-trial.md][trial].
   Run on 2026-12-22: Lightning missed the mark from the side; Thunder met it on the same frames.

## Not verified

- Accuracy on a real arm, in poor light, on varied skin tones and clothing. Lightning's card gives a
  lower COCO score for darker skin (60.5 against 74.4); on fitness images the gap is 89.1 to 92.9.
- Speed on a phone, Firefox, and a real Safari with a real camera. WebKit read a canvas stream.
- Whether each model's training images allow this use. The licences above are what the publishers
  state for the weights; this is no legal advice.
- RTMPose, LiteRT.js and the hand model were measured by size only, never run.
- Whether MediaPipe 0.10.35 carries metrics in another form. None showed in its code or in the runs,
  and [a maintainer said in June 2026][mp-6306] that the web package had none.

[trial]: ../../../docs/evidence/movenet-arm-trial.md
[mn-card]: https://storage.googleapis.com/movenet/MoveNet.SinglePose%20Model%20Card.pdf
[mn-kaggle]: https://www.kaggle.com/models/google/movenet
[mn-speed]: https://github.com/tensorflow/tfjs-models/blob/master/pose-detection/src/movenet/README.md
[mn-lib]: https://github.com/tensorflow/tfjs-models/tree/master/pose-detection/src/movenet
[tfjs]: https://github.com/tensorflow/tfjs/blob/master/LICENSE
[tfjs-rel]: https://github.com/tensorflow/tfjs/releases
[tfwasm]: https://registry.npmjs.org/@tensorflow/tfjs-backend-wasm/-/tfjs-backend-wasm-4.22.0.tgz
[mp-card]: https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf
[mp-npm]: https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-0.10.35.tgz
[mp-lite]: https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
[mp-full]: https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task
[mp-web]: https://developers.google.com/edge/mediapipe/solutions/setup_web
[mp-privacy]: https://developers.google.com/edge/mediapipe/solutions/privacy
[mp-6291]: https://github.com/google-ai-edge/mediapipe/issues/6291#issuecomment-4896121772
[mp-6306]: https://github.com/google-ai-edge/mediapipe/issues/6306#issuecomment-4673728357
[mp-eigen]: https://github.com/google-ai-edge/mediapipe/issues/6355
[hand-card]: https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20(Lite_Full)%20with%20Fairness%20Oct%202021.pdf
[hand-doc]: https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker
[hand-task]: https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
[ort]: https://github.com/microsoft/onnxruntime/blob/main/LICENSE
[mmpose]: https://github.com/open-mmlab/mmpose/blob/main/LICENSE
[mmpose-rel]: https://github.com/open-mmlab/mmpose/releases
[rtm]: https://github.com/open-mmlab/mmpose/blob/main/projects/rtmpose/README.md
[rtm-t]: https://download.openmmlab.com/mmpose/v1/projects/rtmposev1/onnx_sdk/rtmpose-t_simcc-body7_pt-body7_420e-256x192-026a1439_20230504.zip
[yolox]: https://download.openmmlab.com/mmpose/v1/projects/rtmposev1/onnx_sdk/yolox_tiny_8xb8-300e_humanart-6f3252f9.zip
[humanart]: https://github.com/IDEA-Research/HumanArt/blob/main/README.md
[yolo]: https://github.com/ultralytics/ultralytics/blob/main/README.md
[sapiens]: https://github.com/facebookresearch/sapiens/blob/main/LICENSE
[sapiens2]: https://github.com/facebookresearch/sapiens2/blob/main/LICENSE.md
[detrpose]: https://github.com/SebastianJanampa/DETRPose
[litert]: https://registry.npmjs.org/@litertjs/core/-/core-2.6.0.tgz
[cr-switch]: https://chromium.googlesource.com/chromium/src/+/main/media/base/media_switches.cc
[cr-file]: https://chromium.googlesource.com/chromium/src/+/main/media/capture/video/file_video_capture_device.h
[yoga]: https://commons.wikimedia.org/wiki/File:Yoga_Hast_Vinyasas_-_YOGAnDHARMA_-_Elbow_Movement.theora.ogv
