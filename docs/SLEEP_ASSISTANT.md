# Sleep assistant

**State:** built in 0.6.0. Tested on the emulator. **No real night was tested, and the estimates were not compared with a sleep laboratory or another device.**

All results are estimates from movement. They are not medical measurements, and the report says so. The app never shows sleep stages.

## Pages

| Address | Content |
|---|---|
| `/sleep` | Start and end the night, sounds, bedtime reminder, finished nights |
| `/sleep/sounds` | Six sounds, volume, timer |
| `/sleep/bedtime` | Reminder on or off, time, days |
| `/sleep/:id` | Report of one night, delete |

In a browser these pages say that they work only in the Android app.

## Tracking

The phone lies on the bed. `SleepTrackingService` reads the accelerometer and saves one row for each minute with movement. It holds a wake lock, because Android stops the sensor when the phone sleeps. The notification stays as long as the tracking runs and has the button "I'm awake".

- A second counts as movement if the phone is moved with more than 0.15 m/s² (`MovementMeter`). Gravity is removed first.
- A night ends with "I'm awake", with the notification button, or when the user stops an alarm at least 60 minutes after the start. A snooze, a test alarm and an unanswered alarm do not end it. After 16 hours it ends by itself.
- Less than 10 minutes are not kept.
- If the phone stopped the app, the tracking goes on when Android restarts the service or when the app is opened. More than 3 minutes without data are saved as a gap. The report shows gaps and never fills them.
- Without an accelerometer only the time in bed is shown.

## Estimate (`SleepEstimator`)

| Value | Rule |
|---|---|
| Restless minute | At least 5 moving seconds, with the two minutes before and after counted in part |
| Asleep | The first 10 calm minutes in a row |
| Awake in the night | Restless time of at least 3 minutes |
| No values | Less than half of the night was tracked, or almost no movement was felt (the phone was not on the bed) |
| Score | Only if at least 80% was tracked. Up to 50 points for 7 hours of sleep, 20 for falling asleep within 20 minutes, 30 for being awake less than 5% |

These limits are our own simple choices. Somebody who lies awake without moving looks asleep. A second person or an animal in the bed also moves the phone.

## Snoring

Off until the user turns it on; then the app explains it and asks for the microphone. The microphone starts only while the app is visible, never from a restart. If Android starts the service again by itself without the microphone, the tracking goes on without it and the page and notification say so.

The sound is checked on the phone and dropped at once. **No sound is stored or sent.** Only the time, the length and the certainty of possible snoring are saved.

- Model: YAMNet (TensorFlow Lite task library version), `assets/models/sound_names.tflite`, 4,126,810 bytes, SHA-256 `10c95ea3eb9a7bb4cb8bddf6feb023250381008177ac162ce169694d05c317de`, licence Apache 2.0.
- One second counts if the class "Snoring" has at least 0.3. Three such seconds with pauses under one minute are one event.

Measured with 229 recordings of 5 seconds from the ESC-50 data set on the emulator (the recordings are not part of the app):

| Sounds | At least one second over 0.3 |
|---|---|
| Snoring | 39 of 40 |
| Breathing | 4 of 8 |
| 24 other kinds, such as rain, wind, cat, dog, coughing, laughing, engine, clock | 0 of 181 |

So loud breathing can be reported as snoring; the app says "possible snoring". The limits 0.1 to 0.5 gave almost the same result. The recordings are short and clear. A quiet snorer far from the phone was not measured.

## Sounds

`NoiseMaker` calculates rain, ocean, wind, white noise, deep noise and soft tones on the phone, so there are no audio files and no licences. Each is a loop of 40 seconds without a click. `SleepAudioService` plays them with the media volume, also with the screen off. The timer fades the sound out over the last 30 seconds. A ringing alarm, another player or pulled-out headphones stop it.

## Bedtime reminder

A normal notification, not an alarm. It uses the exact alarm of Android, is restored after a restart, and names the next alarm. It does not come while a night is tracked or when it is more than an hour late.

## Ads

Never on these pages, during tracking or during sleep sounds (Phase 8).
