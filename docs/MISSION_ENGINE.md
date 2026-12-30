# Mission engine

**State:** ten missions are built and tested on an Android 16 emulator. The owner tested the six missions of Phase 4 on one real phone. Steps, walking, squats and item hunt (Phase 5, version 0.5.0) are not tested on a real phone yet.

| Mission | Checked by | Phase |
|---|---|---|
| Math, memory, typing | JavaScript, `src/services/mission` | 4 |
| Shake | Accelerometer, `ShakeDetector.kt` | 4 |
| QR or barcode | ML Kit, model inside the app, `BarcodeAnalyzer.kt` | 4 |
| Photo | Small neural network, `PhotoMatcher.kt` | 4 |
| Steps, walking | Step sensor, or the accelerometer with `StepDetector.kt` | 5 |
| Squats | ML Kit pose detection, model inside the app, `PoseAnalyzer.kt`, `SquatCounter.kt` | 5 |
| Item hunt | Object detection model inside the app, `ItemFinder.kt` | 5 |

`missionRegistry.js` lists the screens and settings. `missionConfig.js` holds the allowed values.

## Rules

- Missions run in `sortOrder`. The sound keeps playing until the last one is done.
- Kotlin decides. It refuses a normal Stop while missions are open. The last finished mission ends the alarm.
- Snooze needs the first mission, and Stop needs all of them. If the first mission is already done, Snooze works at once.
- After every snooze all missions are open again. `mission_attempts.round` counts these rounds.
- Each finished mission is stored in `mission_attempts`. After a crash or restart the user continues with the next one. An unfinished mission starts from its beginning, and the user chooses Snooze or Stop again.
- Missions of a snoozed alarm can be done early. They also count for the next ring.
- The notification has a Snooze button only when no mission is needed for it. Tapping the notification opens the alarm.
- Before the first unlock after a restart no app screen can open, so plain Snooze and Stop work there.
- While the shake mission runs, the screen direction stays fixed.

## Emergency stop

It always works and is stored with its own outcome, `emergency`. The user must wait 10 seconds, so a half-asleep tap does not skip the missions. The notification has the same button without React: "Emergency stop", 10 seconds, then "Stop without missions" for 30 seconds. If Android refuses the sound service, the backup notification has the second button at once.

## When a mission cannot work

No camera permission, no camera, no sensor, a lost photo, or damaged settings: the screen says why and gives three medium math questions instead. After 60 seconds without progress a camera or movement mission can also be swapped for math. Both are stored as `replaced`.

## Photo comparison

| | |
|---|---|
| Model | MobileNet V3 small image embedder by Google (MediaPipe), `assets/models/photo_embedder.tflite` |
| Source | `https://storage.googleapis.com/mediapipe-models/image_embedder/mobilenet_v3_small/float32/latest/mobilenet_v3_small.tflite` |
| Licence | Apache 2.0, stated in the model's own metadata |
| Size, SHA-256 | 4,117,670 bytes, `bbbb4c51a55a53905af1daec995ca1aae355046f8839bb8c9f5ce9271394bc40` |

The model turns each photo into 1024 numbers. The cosine similarity of two lists is the result, from 0 to 1. The new photo is tried in four directions.

Measured on 2026-12-25 with 42 pictures of 10 things (Google Objectron, not part of the app):

| Pairs | Count | Lowest | Middle | Highest |
|---|---|---|---|---|
| Same thing, similar place | 64 | 0.41 | 0.75 | 0.88 |
| Same thing, other side | 78 | 0.35 | 0.59 | 0.86 |
| Same kind, other thing (two cups, two laptops) | 130 | 0.04 | 0.29 | 0.39 |
| Different things | 1450 | -0.08 | 0.08 | 0.34 |

| Setting | Limit | Accepts, similar place | Accepts, darker picture | Accepts wrong pairs |
|---|---|---|---|---|
| A little | 0.45 | 97% | 97% | 0% |
| Normal | 0.5 | 97% | 93% | 0% |
| Very | 0.6 | 80% | 72% | 0% |

The darker pictures were made by a computer, and in an almost dark picture only 69% pass with "Normal". The set is small. Two very similar places, such as two white walls, may still be confused. To measure again, put pictures named `thing-number.jpg` into the app folder `files/photo-measure` and run `PhotoMatcherDeviceTest`.

## Steps and walking

The phone's step sensor counts if it exists and `ACTIVITY_RECOGNITION` is allowed. Android asks for it only from the mission settings, never while an alarm rings. Otherwise the accelerometer is used, which is less exact: four steps in a steady rhythm (0.28 to 1.5 seconds apart) must follow each other, then all four count at once.

Walking counts time between steps. A pause longer than 2.5 seconds is not counted.

Known weakness: moving the phone up and down in a walking rhythm can look like steps, mainly without the step sensor.

## Squats

The rule compares heights in the picture: distance from hip to knee, divided by distance from knee to ankle. Below 0.6 is down, above 0.82 is standing. A squat counts after standing, going down for at least 0.3 seconds and standing again. The camera must see one side of the body from shoulder to ankle. No picture is kept.

Measured on 2026-12-25 with 105 photos of people from COCO val2017 (not part of the app):

| Photos | Right | Between the limits | Not seen | Wrong |
|---|---|---|---|---|
| Down (45) | 36 | 4 | 3 | 2 |
| Standing (60) | 50 | 5 | 3 | 2 |

This tests single photos, not real squats. Known weakness: sitting down on a chair and standing up may count.

## Item hunt

| | |
|---|---|
| Model | EfficientDet-Lite2 by Google, `assets/models/item_finder.tflite` |
| Source | `https://storage.googleapis.com/download.tensorflow.org/models/tflite/task_library/object_detection/android/lite-model_efficientdet_lite2_detection_metadata_1.tflite` |
| Licence | Apache 2.0, stated in the model's own metadata |
| Size, SHA-256 | 7,557,887 bytes, `6fd32c84ab1eb0f7e7f3a7a20a20d7df1530daa8378728f7c79571096286bd52` |

Measured on 2026-12-25 with 397 photos from COCO val2017 (not part of the app). "Found" are photos where the thing is there and the model says so. "False" are photos without it where the model says it is there.

| Thing | Limit | Found | False |
|---|---|---|---|
| Bottle | 0.40 | 70% | 1.8% |
| Cup | 0.40 | 88% | 1.5% |
| Chair | 0.35 | 78% | 1.8% |
| Table | 0.40 | 65% | 4.1% |
| Sink | 0.30 | 86% | 0% |
| Book | 0.30 | 65% | 0.6% |
| Toothbrush (only 7 photos) | 0.30 | 86% | 0.5% |
| Backpack | 0.30 | 67% | 0.5% |
| Clock | 0.35 | 100% | 0.3% |
| Toilet | 0.30 | 95% | 0% |
| Fridge | 0.30 | 72% | 0.3% |
| Scissors | 0.30 | 88% | 0% |
| Umbrella | 0.30 | 83% | 0.3% |
| Bowl | 0.40 | 83% | 1.2% |

The limits were chosen with the same photos, so real results can be worse. The settings page therefore has "Test a thing".

**Shoe is not offered**, although it was planned: the model does not know shoes. Spoon, remote control and sofa were also tried and are too weak or not useful.

Known weakness: a photo of the thing, for example on a screen, can also be accepted.

To measure again, see `ItemAndBodyDeviceTest`.

## Privacy

Photos and codes stay on the phone. No picture or body data is kept by the squat and item missions. ML Kit may send device and usage information to Google, but no pictures or codes. This must be stated in the privacy policy and in the Play data form.
