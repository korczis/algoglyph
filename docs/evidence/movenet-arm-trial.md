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

## Second trial: Thunder on fresh clips

The owner chose Thunder on 2026-12-22, provided it passes the same mark on clips the first trial did
not use (ADR 0037). This part was written before any of its frames was annotated and before any
model ran on its clips. **Thunder** is the model on trial, set up as the first trial ran it: 256
pixels, TensorFlow.js 4.22.0, WASM, one thread, the library's detector and crop, smoothing off.
The views, the annotation rules, the metric, the pass mark and the definition of inconclusive are
those above, unchanged, with Thunder in Lightning's place.

**Clips.** Twenty-one segments of adults from Wikimedia Commons, chosen from contact sheets: ten from
the side (six in the first trial) and eleven from closer (five). As far as the eye can tell, no
person appears twice or was in the first trial. Two uploaders recur with other people: 헬스티비
from the first trial, and Lordylove with five signers here. There is no further-away view this time.

| Clip | View | Arm | Segment | Darker skin | What it shows | Author, licence |
| --- | --- | --- | --- | --- | --- | --- |
| [hcb][hcb2] | side | right | 0–7 s | yes | barber cutting hair, sleeveless, indoors, one of two people | Blackgirlmighty, CC0 |
| [trc][trc2] | side | right | 18–38 s | yes | weaving at a loom, sleeveless, outdoors, hard shade, moving phone; a second person behind at first | Mwintirew, CC BY-SA 4.0 |
| [pop][pop2] | side | left | 4–24 s | yes | throwing a pot, long sleeves, bent forward | Alvin Ategyeka, CC BY-SA 4.0 |
| [mah][mah2] | side | left | 0–2.8 s | unclear | pounding grain, long sleeves, whole body, strong colour filter; the clip is that short | Suzeen Simon, CC BY-SA 4.0 |
| [tog][tog2] | side | left | 0.2–7 s | yes | weaving at a loom, short sleeves; cropped to one of several people | Ubkoumbogny, CC BY-SA 4.0 |
| [act][act2] | side | right | 59–72 s | no | push-up drill at full speed, whole body, white studio, one camera cut | Army Combat Fitness Test, public domain |
| [fbr][fbr2] | side | left | 0–5 s | no | barbell row, bent forward, sleeveless, caption over the picture | FitnessScape, CC BY 3.0 |
| [tbr][tbr2] | side | right | 71–76.9 s | no | T-bar row, bent forward, sleeveless | FitnessScape, CC BY 3.0 |
| [yog][yog2] | side | right | 377–402 s | no | standing back and forward bend, hands on the hips, sleeveless | 헬스티비, CC BY 3.0 |
| [drb][drb2] | side | right | 26–41 s | no | drumming, long sleeves, warm dim light | Drummergirl3, CC BY-SA 3.0 |
| [say][say2] | closer | right | 10–30 s | yes | signing, seated, short sleeves, upright picture | Sayvhior, CC BY-SA 4.0 |
| [uni][uni2] | closer | right | 5–25 s | yes | signing, short sleeves, striped shirt | Lordylove, CC BY-SA 4.0 |
| [rel][rel2] | closer | right | 5–25 s | yes | signing, sleeveless, outdoors | Lordylove, CC BY-SA 4.0 |
| [gha][gha2] | closer | right | 5–25 s | yes | signing, seated, yellow shirt, green cloth | Lordylove, CC BY-SA 4.0 |
| [prl][prl2] | closer | right | 5–25 s | yes | signing, white T-shirt, dim | Lordylove, CC BY-SA 4.0 |
| [lor][lor2] | closer | right | 5–25 s | yes | signing, dark polo, cut at the thighs | Lordylove, CC BY-SA 4.0 |
| [kas][kas2] | closer | right | 4–24 s | yes | playing a gourd rattle, bare arms, dark with coloured light, moving camera | Joy Agyepong, CC BY-SA 4.0 |
| [ffsb][ffsb2] | closer | right | 2–22 s | no | signing, dark long sleeves, green cloth | FFSB, CC BY 3.0 |
| [dci][dci2] | closer | right | 10–30 s | no | signing, blue polo, black cloth, dull colours | Tyler Hetu, CC BY 3.0 |
| [cam][cam2] | closer | right | 81–101 s | no | signing, blue long sleeves, kitchen, captions | USDAFoodSafety, public domain |
| [psc][psc2] | closer | right | 97–117 s | no | signing, dark sleeves to the forearm, plain cloth | CDC, public domain |

**Frames.** Ten per clip, evenly spaced from one second after the start to the last frame: 210.

**Darker skin.** The column was filled by eye from the contact sheets, before annotating, only to
report a separate figure: eleven clips, four from the side and seven from closer. It is not a
measured skin tone and says nothing else about a person. `mah` is unclear because of its colour
filter and is counted with the others. The separate figure is reported and is not part of the mark.
In the side view it rests on four people, so it can show a gross failure and no more.

**Looked at and left out before annotating.** People who may be minors (several school sign-language
clips, deleted at once); people or uploaders who could be the same person as in the first trial;
arms mostly outside the picture; and a chest press where the nearer arm points at the camera.

**Speed**, reported and not part of the mark: Thunder's time per frame in Chrome on WASM and on
WebGL on one Mac, with the machine's load noted.

[hcb2]: https://commons.wikimedia.org/wiki/File:Hair_cutting_in_Botswana.webm
[trc2]: https://commons.wikimedia.org/wiki/File:Traditional_Costume.webm
[pop2]: https://commons.wikimedia.org/wiki/File:Pottery_on_porters_wheel.webm
[mah2]: https://commons.wikimedia.org/wiki/File:Mahangu_pounding_Namibia.webm
[tog2]: https://commons.wikimedia.org/wiki/File:Tissage_de_pagnes_au_Togo.webm
[act2]: https://commons.wikimedia.org/wiki/File:Conditioning_Drill-_Eight_Count_T_Push-Up.webm
[fbr2]: https://commons.wikimedia.org/wiki/File:Bent-over_row_-_exercise_demonstration_video.webm
[tbr2]: https://commons.wikimedia.org/wiki/File:How_to_do_a_T-Bar_Row_in_strength_training_workouts.webm
[yog2]: https://commons.wikimedia.org/wiki/File:3%ED%9A%8C%28%EC%9A%94%EA%B0%80%29_%EC%9A%94%EA%B8%B0%EB%8B%88_%EC%9D%B4%EC%A7%80%EC%95%A0by%ED%97%AC%EC%8A%A4TV.webm
[drb2]: https://commons.wikimedia.org/wiki/File:Drumming_Basics.ogv
[say2]: https://commons.wikimedia.org/wiki/File:%E2%80%98The_Lord%E2%80%99s_Prayer%E2%80%99_in_Nigerian_Sign_Language.webm
[uni2]: https://commons.wikimedia.org/wiki/File:Ghanaian_Sign_Language_-_Universities_in_Ghana.webm
[rel2]: https://commons.wikimedia.org/wiki/File:Ghanaian_Sign_Language_-_Religion_in_Ghana.webm
[gha2]: https://commons.wikimedia.org/wiki/File:Ghanaian_Sign_Language_-_Ghana.webm
[prl2]: https://commons.wikimedia.org/wiki/File:Ghanaian_Sign_Language_-_Ghana_premier_league.webm
[lor2]: https://commons.wikimedia.org/wiki/File:Ghanaian_Sign_Language_-_Women_in_Ghana.webm
[kas2]: https://commons.wikimedia.org/wiki/File:Kasae_Drumming.webm
[ffsb2]: https://commons.wikimedia.org/wiki/File:FFSb_-_Corona_LSFB.webm
[dci2]: https://commons.wikimedia.org/wiki/File:Deaf_culture_intro.webm
[cam2]: https://commons.wikimedia.org/wiki/File:%28ASL%29_-_Campylobacter_2011.webm
[psc2]: https://commons.wikimedia.org/wiki/File:ASL_Video_Series-_Parents_Supporting_Children.webm

### Annotation of the second trial

Done on 2026-12-22, before any model ran on these clips. All marks, first and repeated, are in
[movenet-arm-trial-2.json](movenet-arm-trial-2.json).

- **Left out: 8 of 210 frames.** `trc` 5 and `kas` 2: elbow or wrist outside the picture or hidden.
  `mah` 1: hidden joints.
- **Foreshortened: none** by the 35 % rule.
- **Left to score: 94 frames of 10 clips from the side, 108 of 11 closer.** With darker skin: 35
  frames of 4 clips from the side, 68 of 7 closer.
- **Annotation error.** On the 42 repeated frames the median difference is **1.5°**, the 90th
  percentile 7.7°, the largest 19.8° (`tog`, whose sleeve hides the elbow). By view: side 2.4°
  (n = 20), closer 1.4° (n = 22). The median is under 5°, so the trial may decide.
- **Corrected in the check: 3 frames**, `rel` (its fourth), `gha` (sixth) and `yog` (second). Only
  `yog` moved by more than a degree, from 152° to 170°: the elbow had been put on a fold of the
  shoulder. The figures for the annotation error are the same with the marks before the check.
- The repeat came before the check this time, but in the same sitting as part of the first pass, so
  it is not fully blind, and it does not show an error made the same way twice.
- **Most arms in the closer view are nearly closed**: 71 of 108 angles are under 30°. That is how
  people sign, and it leaves the open elbow to the side view.

### Results of the second trial

Run on 2026-12-22, after the annotations were committed. **Verdict: Thunder passes.** It meets all
four conditions in both views.

| Thunder | Mark | Side (10 clips, 94 frames) | Closer (11 clips, 108 frames) |
| --- | --- | --- | --- |
| Median error | ≤ 10° | 4.0° | 4.2° |
| 90th percentile | ≤ 20° | 10.5° | 10.3° |
| No angle | ≤ 10 % | 1 % (1 frame) | 1 % (1 frame) |
| Right direction | ≥ 90 % | 96 % (22 of 23) | 100 % (34 of 34) |

**It is firm by the protocol's rule**: 87 % of the 2000 draws pass, and the rule asks for 80 %.
Closer passes in every draw. The side view fails in 13 % of them, on the direction, which rests
on 23 pairs.

Errors in degrees, by clip, scored frames only:

| View or clip | Frames | Median / p90 | Largest | No angle | Right direction |
| --- | --- | --- | --- | --- | --- |
| **side** | 94 | **4.0 / 10.5** | 29.4 | 1 | 22 of 23 |
| `hcb` | 10 | 5.7 / 8.9 | 10.7 | 0 | no pair |
| `trc` | 5 | 7.2 / 7.3 | 7.4 | 0 | 1 of 1 |
| `pop` | 10 | 2.1 / 8.6 | 9.6 | 1 | no pair |
| `mah` | 9 | 8.2 / 22.0 | 29.4 | 0 | 5 of 5 |
| `tog` | 10 | 3.3 / 12.2 | 15.8 | 0 | 1 of 1 |
| `act` | 10 | 4.6 / 7.3 | 8.4 | 0 | 2 of 2 |
| `fbr` | 10 | 4.0 / 5.6 | 7.3 | 0 | 6 of 6 |
| `tbr` | 10 | 3.8 / 8.8 | 10.7 | 0 | 6 of 6 |
| `yog` | 10 | 6.1 / 12.9 | 24.9 | 0 | 1 of 2 |
| `drb` | 10 | 0.8 / 3.4 | 6.8 | 0 | no pair |
| **closer** | 108 | **4.2 / 10.3** | 23.4 | 1 | 34 of 34 |
| `say` | 10 | 4.2 / 8.9 | 9.9 | 0 | 3 of 3 |
| `uni` | 10 | 3.7 / 7.3 | 8.4 | 0 | 3 of 3 |
| `rel` | 10 | 3.3 / 8.7 | 13.7 | 1 | 4 of 4 |
| `gha` | 10 | 2.7 / 5.4 | 6.6 | 0 | 2 of 2 |
| `prl` | 10 | 4.4 / 8.8 | 10.2 | 0 | no pair |
| `lor` | 10 | 6.4 / 11.9 | 14.4 | 0 | 5 of 5 |
| `kas` | 8 | 8.8 / 17.4 | 23.4 | 0 | 1 of 1 |
| `ffsb` | 10 | 4.7 / 10.6 | 10.8 | 0 | 6 of 6 |
| `dci` | 10 | 3.6 / 5.1 | 6.8 | 0 | 3 of 3 |
| `cam` | 10 | 5.6 / 8.9 | 10.7 | 0 | 5 of 5 |
| `psc` | 10 | 3.7 / 9.2 | 13.0 | 0 | 2 of 2 |

- **Four frames are off by more than 20°**: two in `mah` (29° and 20°), one in `yog` (25°) and one in
  `kas` (23°). `mah` alone would miss the 90th percentile. There the forearm is raised in front of
  the shoulder, and Thunder reads the elbow as almost shut (1° and 13° where the marks say 31° and 33°).
- **The one wrong direction** is in `yog`, bending far back: the elbow opens from 95° to 120° and the
  reading closes from 102° to 95°.
- **The corrected `yog` mark does not decide anything.** With the mark from before the check, the
  side view reads 4.0° / 9.4° and 22 of 23.

**Adults with darker skin**, reported and not part of the mark:

| View | Group | Clips | Frames | Median / p90 | No angle | Right direction |
| --- | --- | --- | --- | --- | --- | --- |
| side | darker skin | 4 | 35 | 4.7 / 9.3 | 1 | 2 of 2 |
| side | the others | 6 | 59 | 4.0 / 10.8 | 0 | 20 of 21 |
| closer | darker skin | 7 | 68 | 4.2 / 10.8 | 1 | 18 of 18 |
| closer | the others | 4 | 40 | 4.1 / 9.0 | 0 | 16 of 16 |

No gross failure shows. Both frames without an angle are in this group (`pop`, `rel`), which is too
few to mean anything. The groups also differ in light, clothes and movement, so the small
differences between the rows cannot be put down to skin.

### Time per frame

Thunder with the library's detector, in Chrome for Testing 161 (headless mode, the real GPU) on an
Apple M5 Pro with 18 cores. One frame is: draw it, read the pose, get the points back. Three clips,
twice per backend in alternating order, 1200 frames each after 30 warm-up frames.

| Backend | Median | 95th percentile | First frame |
| --- | --- | --- | --- |
| WASM, one thread | 90 ms | 94 ms | 0.15–0.19 s |
| WebGL | 11 ms | 13 ms | 0.6–4.4 s |

**The machine was busy**: load averages between 77 and 107, from other work. An idle Mac may be faster.
On WASM that is about 11 frames a second, on WebGL more than a camera's 30. WebGL's first frame
compiles its shaders, so a reader waits up to a few seconds once. On 180 frames both backends gave the
same points to within 0.02 pixels, so the verdict, measured on WASM, should hold on WebGL.
The timed part covers neither the camera nor the plate's own drawing.

### What the second trial does not show

- **At most 21 more people**, and ten frames of one clip are not independent. The side view has 23
  pairs for the direction, 12 of them from two gym rows by one uploader.
- **Skin tone**: four people from the side with two pairs is still too little to compare. The group
  was sorted by eye. Five of the seven closer clips come from one uploader.
- **An open elbow seen from closer**: only 6 of 108 angles there are over 90°.
- **Arms pointing at the camera**: no frame met the 35 % rule, so this trial says nothing about them.
  `mah` hints that an arm folded in front of the shoulder reads badly.
- **No phone and no live camera.** The clips are recorded 480-pixel video, and the times are of one
  fast Mac. A phone's GPU and heat are unmeasured.
- **Annotation error is part of every figure** (1.5° at the median, 7.7° at the 90th percentile), from
  one annotator that is an AI agent. The angle is the one in the picture, not in space.
