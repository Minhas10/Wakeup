# Permissions

**State:** `INTERNET` (Capacitor template) and the rows of Phases 3 to 6 are declared. Each other permission is added in the phase that uses it.

| Permission | Why | Asked | Phase |
|---|---|---|---|
| `USE_EXACT_ALARM` (Android 13+) | Exact alarms in an alarm clock app | Granted at install | 3 |
| `SCHEDULE_EXACT_ALARM` (`maxSdkVersion` 32) | Exact alarms on Android 12 | Settings screen if turned off | 3 |
| `POST_NOTIFICATIONS` | Show the alarm | After an alarm is saved, if missing | 3 |
| `USE_FULL_SCREEN_INTENT` | Alarm over the lock screen | Checked; settings screen if off | 3 |
| `RECEIVE_BOOT_COMPLETED` | Restore alarms after restart | At install | 3 |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK` | Alarm sound | At install | 3 |
| `WAKE_LOCK` | Keep the phone awake while an alarm rings | At install | 3 |
| `VIBRATE` | Vibration | At install | 3 |
| `CAMERA` | Photo, barcode, squat and item hunt | After "Open the camera" in such a mission, never while an alarm rings | 4 |
| `ACTIVITY_RECOGNITION` | Exact step sensor. Without it the app uses the accelerometer | After "Allow the step sensor" in the settings of a step mission, never while an alarm rings | 5 |
| `RECORD_AUDIO`, `FOREGROUND_SERVICE_MICROPHONE` | Optional snore detection | When the user turns on "Listen for snoring". Refused: tracking works without it | 6 |
| `FOREGROUND_SERVICE_HEALTH`, `HIGH_SAMPLING_RATE_SENSORS` | Sleep tracking with the screen off (Android 14+ needs the type `health` and one matching permission; the app reads the sensor at normal speed) | At install | 6 |
| `ACCESS_NETWORK_STATE` | Ads | At install | 8 |

Google Play limits `USE_EXACT_ALARM` to apps such as alarm clocks. Check the policy again before release. Permission state is checked before every scheduling, because the user can change it. Settings shows the state of each one under "Will my alarm ring?".

A `<queries>` entry for text-to-speech lets the app find the phone's speech engine. It is not a permission. A second entry finds the Xiaomi page for "Autostart".

**Autostart (Xiaomi)** is not an Android permission. There is no official way to read it, so `Autostart.kt` asks Android for Xiaomi's own number of this setting. If that fails, the app says that it does not know. On other phones the row is not shown.
 The app does not use Accessibility Services.
