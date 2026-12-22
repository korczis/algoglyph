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

Not run yet.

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
