# MoveNet on real arms: the trial ADR 0037 asks for

Protocol written on 2026-12-22, before any arm was annotated and before any model ran on these
clips. One exception is known: the ADR's own research had already run Lightning and MediaPipe lite
on the source of `yoga` and noted low scores. Results are added below in later commits; the
protocol and the pass mark are not edited after this one.

## What the plate needs

`joint-angle` would show the elbow's angle in the picture while the reader bends one arm, seen from
the side or closer (head, trunk and arms). So the angle must be near enough to tell a right angle
from an open or a closed elbow, must move the right way when the arm moves, and must rarely be
missing. The plate gives no angle when the lowest of the three scores is under 0.3 (ADR 0037).

## Clips

Fifteen segments of adults from Wikimedia Commons, 480-pixel transcodes, chosen by looking at
contact sheets for a visible, moving elbow and for variety. `ez` and `press` come from one channel
and may show the same person. Times are in the source file; those of `kr` are within a few seconds.
No footage or frame is in this repository.

- **side**: the arm bends in profile or three-quarter view.
- **closer**: facing the camera, the picture cut near the hips.
- **further**: facing the camera from further away. Reported, not part of the pass mark.

| Clip | View | Arm | Segment | What it shows | Author, licence |
| --- | --- | --- | --- | --- | --- |
| [kr][kr] | side | right | 2320–2345 s | curl in profile, dark T-shirt, studio light; cropped to one of two people | 헬스티비, CC BY 3.0 |
| [lat][lat] | side | right | 0–17.5 s | cable pull in profile, sleeveless, whole body | Your Move, CC BY-SA 4.0 |
| [yoga][yoga] | side | left | 3–26 s | arms overhead in profile, whole body, small | Debbie Mills, CC BY-SA 3.0 |
| [dumb][dumb] | side | left | 0–11 s | dumbbell press, T-shirt, dim gym, moving phone | SAgbley, CC BY-SA 4.0 |
| [ez][ez] | side | right | 92–112 s | barbell curl, three-quarter, sleeveless, gym | Colossus Fitness, CC BY 3.0 |
| [adel][adel] | side | right | 72–79.2 s | pull-down, three-quarter, outdoors, whole body | City of Adelaide, CC BY 3.0 |
| [gh][gh] | closer | right | 8–28 s | finger spelling, T-shirt, plain wall | Uprising Man, CC0 |
| [nam][nam] | closer | right | 40–60 s | signing, short sleeves, office | Dumbassman, CC BY-SA 4.0 |
| [lor][lor] | closer | right | 40–60 s | signing, dark polo, green cloth | Wikitongues, Loran Ripard Xuereb, CC BY-SA 4.0 |
| [mon][mon] | closer | right | 8–28 s | signing, red long sleeves, outdoors | Wikitongues, Ana Laguna, CC BY-SA 4.0 |
| [press][press] | closer | left | 178–198 s | talking and lifting the arms, sleeveless, gym | Colossus Fitness, CC BY 3.0 |
| [sof][sof] | further | right | 15–35 s | signing, dark cardigan, dim room | Wikitongues, Guillem Belmar, CC BY-SA 4.0 |
| [libras][libras] | further | right | 25–45 s | signing, short sleeves, blurred hall | Planalto, CC BY 3.0 |
| [eet][eet] | further | right | 40–60 s | signing, dark polo, side light | Wikitongues, CC BY-SA 4.0 |
| [hak][hak] | further | right | 60–80 s | signing, plaid long sleeves, on a sofa | Wikitongues, Kristen Tcherneshoff, CC BY-SA 4.0 |

The arm is the person's own left or right, the nearer one where the view has a nearer one. It is
fixed here, and the model's point of the same name is read, so a left-right mix-up counts as error.

**Frames.** Ten per clip, evenly spaced from one second after the start to the last frame: 150.

## The true angle

- The annotator is the AI agent that runs the trial, reading enlarged stills by eye with a pixel
  grid. It is not a clinician. It marks the centres of the shoulder, elbow and wrist joints, then
  checks each mark drawn over the frame and corrects it. All of this ends before any model runs.
- A frame is **left out** if a joint is outside the picture or so hidden that its place is a guess.
- A frame is **foreshortened** if the shorter of upper arm and forearm is under 35 % of the longer:
  the limb points at the camera and a small slip turns the angle far. Reported apart, not in the
  pass mark.
- **Annotation error.** Thirty frames, two per clip drawn with a fixed random seed, are marked again
  in shuffled order in a differently placed and scaled window, without looking at the first marks
  and without the check. The difference in degrees measures how well the annotator repeats itself.
  It does not measure an error made the same way twice.

## Models

Headless Chromium, one thread, no cross-origin isolation, every frame of the segment in order.

- **Lightning**, the model on trial: TensorFlow.js 4.22.0, WASM, through the library's own detector
  code (`pose-detection`), so the crop comes from the previous frame. The library's smoothing is
  off, because the plate would bring its own filter. A run with it on is reported beside.
- **Thunder**: the same way. **MediaPipe** Pose Landmarker lite, tasks-vision 0.10.35, video mode,
  CPU, default settings; its `visibility` stands in for the score, which is not the same quantity.

## Metric and pass mark

The error is the absolute difference between the model's angle and the annotated angle in the
picture. A frame with no pose, or with a score under 0.3 on any of the three points, has **no
angle**: it counts in that share and not among the errors.

Lightning passes if **all four** hold in the **side** view and in the **closer** view, each on its own:

1. median error at most **10°**;
2. 90th percentile at most **20°**;
3. no angle in at most **10 %** of the frames;
4. between neighbouring annotated frames whose true angle differs by 20° or more, the read angle
   moves the same way in at least **90 %** of the pairs where both have an angle.

Why these: an elbow moves over about 120° on the plate, so 10° is a twelfth of the swing and still
reads as the same pose. At 20° a right angle can read 70° or 110°, the most that still looks bent
the way it is; one frame in ten beyond that is a visible jump a filter can hide, more is not. One
frame in ten without an angle is a flicker; more looks broken. These are judgements about a teaching
plate, not a clinical standard.

**Inconclusive**, whatever the numbers say, if any of these holds:

- the median difference of the repeated annotation is over **5°**, half the mark;
- a view has fewer than **four clips** or **30 frames** left to score;
- the verdict is fragile: clips are drawn again with replacement within each view 2000 times, and
  fewer than **80 %** of the draws give the same verdict.

With so few people, the trial can find a gross failure on one clip. It cannot compare skin tones,
and will not claim to.

## Annotation

Done on 2026-12-22, before any model ran on these clips. All marks, first and repeated, are in
[movenet-arm-trial.json](movenet-arm-trial.json).

- **Correction to the clip table.** `yoga` is listed with the left arm. She faces right in the
  picture, so the nearer arm is her right one, and the right arm is what was marked and is read.
- **Left out: 19 of 150 frames.** Wrist or arm outside the picture: `dumb` 6, `yoga` 5, `ez` 1,
  `lor` 1. Elbow cut by the lower edge: `nam` 4. Hidden elbow or shoulder: `sof` 1, `press` 1.
- **Foreshortened: 8 more** (`dumb` 2, `ez` 2, `press` 2, `hak` 2).
- **Left to score: 44 frames of 6 clips from the side, 42 of 5 closer, 37 of 4 further.** Above the
  minimum of four clips and 30 frames.
- **Annotation error.** On the 27 repeated frames that are scored, the median difference is
  **3.0°**, the 90th percentile 5.4°, the largest 29° (`lat`, where the upper arm is 20 pixels
  long). By view: side 3.7° (n = 11), closer 1.7° (n = 8), further 2.8° (n = 8). One repeated frame
  was later left out and two are foreshortened. The median is under 5°, so the trial may decide.
- The repeat was made in the same sitting as the check of the first marks, so it is not fully blind,
  and one annotator cannot show an error it makes the same way twice.

## Results

Run on 2026-12-22, after the annotations were committed. **Verdict: Lightning fails.** It passes
closer and misses two of the four conditions from the side.

| Lightning | Mark | Side (6 clips, 44 frames) | Closer (5 clips, 42 frames) |
| --- | --- | --- | --- |
| Median error | ≤ 10° | 6.5° | 3.2° |
| 90th percentile | ≤ 20° | **22.9°, missed** | 11.2° |
| No angle | ≤ 10 % | 2 % (1 frame) | 0 % |
| Right direction | ≥ 90 % | **83 % (20 of 24), missed** | 92 % (11 of 12) |

**The verdict only just counts as firm.** In 81 % of the 2000 draws the trial fails, and the protocol
asks for 80 %. Side alone fails in 69 % of the draws. One clip decides it: in `lat`, a small figure
in a 270-pixel-wide picture, Lightning puts the elbow half-way up the forearm when the arm is bent,
and reads 158°, 178° and 165° where the marks say 106°, 119° and 108°. Without `lat`, looked at only
afterwards, the side view would pass (5.4° / 14.6°, 17 of 17). `adel` also misses by 24° to 30° twice.

Errors in degrees, by clip, scored frames only:

| View or clip | Frames | Lightning, median / p90 | No angle | Right direction | Lightning smoothed | Thunder | MediaPipe lite |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **side** | 44 | **6.5 / 22.9** | 1 | 20 of 24 | 5.6 / 17.4 | 3.9 / 12.8 | 4.0 / 17.3 |
| `kr` | 10 | 5.4 / 10.9 | 0 | 7 of 7 | 5.3 / 11.0 | 2.0 / 4.3 | 2.8 / 3.8 |
| `lat` | 10 | 14.0 / 57.2 | 1 | 3 of 7 | 7.8 / 28.9 | 5.6 / 18.4 | 8.3 / 28.4 |
| `yoga` | 5 | 2.5 / 8.3 | 0 | no pair | 2.2 / 7.8 | 1.5 / 7.7 | 2.1 / 8.9 |
| `dumb` | 2 | 6.7 / 8.6 | 0 | no pair | 4.8 / 8.0 | 2.3 / 2.5 | 12.2 / 20.0 |
| `ez` | 7 | 7.6 / 15.0 | 0 | 5 of 5 | 7.9 / 16.2 | 4.4 / 12.3 | 5.5 / 10.3 |
| `adel` | 10 | 5.4 / 24.7 | 0 | 5 of 5 | 6.6 / 23.7 | 8.4 / 13.0 | 7.6 / 19.0 |
| **closer** | 42 | **3.2 / 11.2** | 0 | 11 of 12 | 3.3 / 11.4 | 3.3 / 10.5 | 7.1 / 12.9 |
| `gh` | 10 | 4.2 / 7.3 | 0 | no pair | 4.2 / 7.7 | 1.1 / 6.6 | 8.3 / 9.9 |
| `nam` | 6 | 2.0 / 11.2 | 0 | no pair | 1.6 / 11.4 | 2.4 / 6.5 | 4.9 / 11.4 |
| `lor` | 9 | 3.2 / 6.6 | 0 | 4 of 4 | 3.2 / 6.4 | 3.8 / 8.6 | 7.1 / 10.6 |
| `mon` | 10 | 2.2 / 12.1 | 0 | 5 of 5 | 1.9 / 12.7 | 2.9 / 5.8 | 3.0 / 11.3 |
| `press` | 7 | 5.3 / 21.4 | 0 | 2 of 3 | 5.1 / 21.6 | 8.4 / 15.0 | 10.7 / 17.4 |
| **further** | 37 | **4.8 / 10.4** | 1 | 13 of 13 | 5.1 / 12.0 | 3.8 / 9.8 | 6.9 / 13.7 |
| `sof` | 9 | 6.2 / 20.0 | 1 | 4 of 4 | 6.0 / 36.3 | 3.6 / 15.9 | 7.9 / 20.8 |
| `libras` | 10 | 6.9 / 10.3 | 0 | 5 of 5 | 6.7 / 10.7 | 5.2 / 11.3 | 6.2 / 14.0 |
| `eet` | 10 | 2.4 / 6.6 | 0 | 3 of 3 | 2.1 / 5.9 | 1.0 / 5.7 | 4.4 / 8.9 |
| `hak` | 8 | 4.8 / 11.6 | 0 | 1 of 1 | 4.5 / 12.1 | 4.5 / 6.5 | 7.5 / 12.3 |

- **Thunder**, on the same frames, meets all four conditions in both views: side 3.9° / 12.8°, 25 of
  25 pairs; closer 3.3° / 10.5°, 12 of 12; no frame without an angle; the same in 99 % of the draws.
- **MediaPipe lite** meets them too (side 4.0° / 17.3°, closer 7.1° / 12.9°, all pairs right), but
  in only 66 % of the draws. **Lightning with the library's smoothing** meets them in 39 %.
  By the rule for fragile verdicts, neither is shown to pass.
- **Foreshortened frames** (8, not in the mark): median error 25° for Lightning, 8° for Thunder
  (7 with an angle), 27° for MediaPipe lite. An arm pointing at the camera is not measured well.

## What this does not show

- **Nothing about skin tone.** Adults with darker skin appear in three clips only, `dumb`, `gh` and
  `nam`, with 18 scored frames. Their errors are not larger here, which is far too little to conclude.
- **Little about people in general.** At most 15 people; the frames of a clip are not independent.
- **The signing clips barely test an opening elbow.** `gh` and `nam` hold it closed and have no pair.
- **Annotation error is part of every figure**: 3.0° at the median, so differences of a degree or two
  between models mean nothing. In `lat`, one frame was marked 29° apart in the two rounds (108° and
  79°); Lightning read 165°, wrong by either mark. True angles from a motion lab were not available.
- **It measures the angle in the picture**, not the joint's angle in space, on recorded video and
  not a live camera, and not the speed on a phone.
- Thunder was a comparison, not the model on trial. Its result is strong on these clips, and choosing
  it because of them would still want a check on clips it was not chosen by.

[kr]: https://commons.wikimedia.org/wiki/File:17%ED%9A%8C_%ED%8A%B8%EB%A0%88%EC%9D%B4%EB%84%88_%EA%B9%80%EC%84%B1%EB%AF%BC-_%ED%8C%94%EC%9A%B4%EB%8F%99%ED%8E%B8.webm
[lat]: https://commons.wikimedia.org/wiki/File:Lat_pulldown_exercise_demonstration.webm
[yoga]: https://commons.wikimedia.org/wiki/File:Yoga_Hast_Vinyasas_-_YOGAnDHARMA_-_Elbow_Movement.theora.ogv
[dumb]: https://commons.wikimedia.org/wiki/File:Dumb_Bell_10.ogv
[ez]: https://commons.wikimedia.org/wiki/File:Video_of_EZ_Bar_Curl_and_Straight_Bar_Curl.webm
[adel]: https://commons.wikimedia.org/wiki/File:How_to_use_the_free_City_of_Adelaide_Park_Lands_fitness_equipment_%28outdoor_gym%29.webm
[gh]: https://commons.wikimedia.org/wiki/File:Alphabets_-_Ghanaian_Sign_Language.webm
[nam]: https://commons.wikimedia.org/wiki/File:WIKITONGUES-Namibian_Sign_Language.webm
[lor]: https://commons.wikimedia.org/wiki/File:WIKITONGUES-_Loran_signing_Maltese_Sign_Language.webm
[mon]: https://commons.wikimedia.org/wiki/File:WIKITONGUES-_M%C3%B3nica_signing_Spanish_Sign_Language.webm
[press]: https://commons.wikimedia.org/wiki/File:How_To_Properly_Dumbbell_Shoulder_Press.webm
[sof]: https://commons.wikimedia.org/wiki/File:WIKITONGUES-_Sofie_signing_Dutch_Sign_Language.webm
[libras]: https://commons.wikimedia.org/wiki/File:Entenda_o_que_%C3%A9_o_projeto_Libras_Gov.webm
[eet]: https://commons.wikimedia.org/wiki/File:WIKITONGUES-_Eetu_signing_Finnish_Sign_Language.webm
[hak]: https://commons.wikimedia.org/wiki/File:WIKITONGUES-_H%C3%A5kan_signing_Finland-Swedish_Sign_Language.webm

## A slip while saving the marks

While saving the first pass, the annotator typed wrong coordinates for several clips, noticed it,
restored the recorded marks and checked them again. This was before any model ran on the frames, and
the marks in `movenet-arm-trial.json` are the same before and after the models' readings were added.
