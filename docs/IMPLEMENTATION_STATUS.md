# Implementation status

Last update: 2026-12-30 (version 0.7.1)

| Phase | State |
|---|---|
| 1 Foundation | Done |
| 2 Room and alarm CRUD | Done |
| 3 Alarm engine | Built. Rings on one real phone. **Not finished: some real phone tests are open** |
| 4 Basic missions | Done. The owner tested all six missions on one real phone |
| 5 Advanced missions | Built and tested on the emulator. Steps and Walking work on one real phone. **Squats and item hunt not tested there** |
| 6 Sleep assistant | Built and tested on the emulator. **Not tested on a real phone; no real night was tested** |
| 7 Statistics and wake-up check | Built and tested on the emulator. The wake-up check works on one real phone, **but the owner did not hear the sound of the question** |
| 8 AdMob | Not started |
| 9 Backup and settings | Not started |
| 10 Testing and release | Not started |

## Working

- Onboarding, Home, alarm list, Sleep, Settings.
- Create, edit, duplicate, delete, and turn alarms on or off. One-time and weekly alarms.
- Alarms ring at the exact time, also when the app is closed, the phone sleeps or was restarted.
- Ringing screen over the lock screen. Snooze and Stop there and in the notification.
- Sounds: the phone's alarm sound, WakeUp bells, own audio files. Preview, volume, slow volume increase, vibration.
- "Say it aloud", "Stop by itself after", and a test alarm after 10 seconds.
- Missed and unanswered alarms are reported.
- Statistics (new in 0.7.0), for 7 or 30 days: alarms stopped, average time to stop, snoozes, missions, a chart with one bar for each day, average sleep, and the list of recent alarms.
- Wake-up check (new in 0.7.0): some minutes after the stop the phone asks "Are you awake?". Without an answer the alarm rings again. It is off for every alarm until the user turns it on. See [ALARM_ENGINE.md](ALARM_ENGINE.md).
- Settings shows what could stop an alarm; Home warns about it. On Xiaomi phones this includes Autostart.
- Missions: math, memory, typing, shake, photo, QR or barcode, steps, walking, squats, item hunt. Several per alarm, "Try it now", emergency stop. Snooze needs the first mission, Stop needs all. See [MISSION_ENGINE.md](MISSION_ENGINE.md).
- Sleep (new in 0.6.0): six sounds with a timer, bedtime reminder, tracking of the night by movement, optional listening for snoring, and a report for each night. All results are estimates. See [SLEEP_ASSISTANT.md](SLEEP_ASSISTANT.md).
- New look in 0.4.2: soft colours and glass cards (light), black and yellow (dark), round mission icons. Home shows the missions of every alarm.
- Start screen in the theme colour with the WakeUp sun. It stays until the settings and alarms are read, at most 5 seconds.
- Times are shown with AM and PM everywhere, also while an alarm or the bedtime is edited. The clock that opens is Android's own and follows the phone's 12 or 24-hour setting.
- Light, dark and system theme. English and Bangla, also in notifications.

## Checks

All run on 2026-12-30 with 0.7.0, except the model tests and the real phone tests.

| Check | Result |
|---|---|
| `npm run lint` | Pass |
| JavaScript tests | 202 of 202 pass |
| Kotlin tests (Robolectric, Android 16) | 131 of 131 pass. In one earlier run the same day, one alarm test failed because Robolectric could not load its database library |
| Model tests on the emulator | Photo 2 of 2 (0.4.x), item hunt 1 of 1 (0.5.0) pass. Snoring: see the measurements in [SLEEP_ASSISTANT.md](SLEEP_ASSISTANT.md) |
| Android lint | 0 errors, 33 warnings (mostly code style, unused files, constants from newer Android versions, icons) |
| `gradlew assembleDebug` | Pass |
| Real phone | Alarms with 0.3.0, missions with 0.4.0. snooze with a mission and the new look with 0.4.2. Tests A1 to A7, A11, A12 and A14 with 0.6.0: all pass with Autostart on (A7, speech, after a fix). A1 failed with Autostart off. **Item hunt and most of Phase 6 not tested; squats skipped by the owner** |

## Phase 7 on the emulator (0.7.0)

| Situation | Result |
|---|---|
| Update from 0.6.0, database version 5 to 6 | Alarm, history, missions and nights kept |
| Statistics for 7 and 30 days with made-up records, light and dark, English and Bangla | Numbers and chart shown; touching the chart shows the day |
| Wake-up check, screen off | Rang on time. After the stop the question came after the set 1 minute. Without an answer the alarm rang again 2 minutes later. After the second stop the question came again, and "I'm awake" ended it |
| Settings: a tap on an option moved the whole app up with the bottom menu | Seen in 0.6.0 with real taps (101 points). Fixed: it no longer moves, and no page can be scrolled that way |

On the real phone the update from 0.6.0 kept all alarms and records, and Statistics opens. The wake-up check asked after 3 minutes, rang again 2 minutes later without an answer, and "I'm awake" ended it (D3, D4). The owner did not hear the sound of the question. D2 and D5 in [PHONE_TEST_CHECKLIST.md](PHONE_TEST_CHECKLIST.md) are open.

## Phase 6 (0.6.0)

[SLEEP_ASSISTANT.md](SLEEP_ASSISTANT.md) says that the sleep assistant was tested on the emulator. The single results were not written down here.

Not tested: a whole real night, the sounds by ear on a phone, and snoring in a real bedroom. The estimates were not compared with another device.

## Phase 5 on the emulator (0.5.0)

| Situation | Result |
|---|---|
| Update from 0.4.1 | Alarm and its missions kept |
| Steps, with made-up movement values | 13 steps finish a target of 10; standing still counts nothing |
| Walking, with made-up movement values | Time runs only while walking; then the alarm ends |
| Squats, with a photo of a standing and of a squatting person in front of the virtual camera | Two squats finish a target of 2; standing alone does not count |
| Item hunt, with photos in front of the virtual camera | Clock refused when a toilet is wanted; toilet accepted; no photo kept |
| Barcode, photo, snooze with missions, camera refused | Pass |

The emulator has no step sensor, so the step sensor and its permission question were not tested. The front camera was not tested with squats. Real movement was not tested.

## Missions on the emulator (0.4.0 and 0.4.1)

Repeated with the new look of 0.4.2: math, memory (pattern), photo, QR code, snooze with missions, PIN lock with a crash, and the update from 0.4.1. Typing and shake were not repeated.

| Situation | Result |
|---|---|
| Each of the six missions alone, with a wrong answer first where that is possible | Pass |
| Barcode mission over the PIN lock screen, app closed before | Pass; the lock screen comes back |
| App killed between two missions | Rings again, continues with the next mission |
| Snooze, then missions done early | Pass |
| Snooze after the first mission, also over the PIN lock screen; all missions needed again at the next ring | Pass |
| Emergency stop in the app and in the notification | Pass |
| Camera refused; mission swapped after 60 seconds | Math instead, stored as replaced |
| Restart: Stop before the first unlock, missions after it | Pass |
| Update from 0.2.0 and from 0.4.0; database version 2 to 3 | Alarms, missions and history kept |

## Real phone

### 0.6.0, 2026-12-30

Xiaomi 2409BRN2CY, Android 16. The details are in [PHONE_TEST_CHECKLIST.md](PHONE_TEST_CHECKLIST.md).

| Situation | Result |
|---|---|
| Update from 0.5.0 | Alarm, mission and history kept |
| App swiped away, Autostart on | Rang two times, 1.5 and 1.2 seconds late |
| App swiped away, Autostart off | **Failed** in the one test: the phone did not start WakeUp. It rang 69 seconds late, after the app was opened by hand |
| Restart and unlock, Autostart on | Rang 2.2 seconds late |
| Restart without unlock, Autostart on | Rang 1.2 seconds late, before the first swipe, and Stop worked. This phone has no PIN; a restart with a PIN was tested only on the emulator |
| Time zone changed to one hour later | The alarm kept its clock time and rang 0.1 seconds late |
| No internet, phone locked | Rang two times, 2.9 and 2.7 seconds late |
| Battery saver on, phone locked | Rang 0.04 seconds late |
| Notifications off | The alarm sounds, Home warns, the opened app shows the ringing screen, Stop works |
| Screen turned off while ringing | Sound and vibration go on |
| Loudness, "Get louder slowly" | Heard in the next room; full volume after 30 seconds |
| Steps, Walking | Both missions counted with the step sensor and ended the alarm. Standing still was not checked for long enough |
| Emergency stop | Ended the alarm; Statistics shows it |
| Sleep sound and alarm together | The sound stopped and the alarm rang in the same second |
| Bedtime reminder | A notification came on time, no alarm |
| Speech | First too fast and too quiet. The app uses the speed from the phone settings, which is more than twice the normal speed on this phone. Fixed on the same day: the owner understands it, and it is loud enough |
| Autostart check | Read correctly while it is on. The warning while it is off was not looked at on the phone yet |
| Start of the app | No white page any more; Home shows after about 3.5 seconds |

Not tested yet: restart with Autostart off, own sound, phone calls, a whole night, the rest of Part B, and Part C.

### Older versions

With 0.4.0 the owner reported that all missions work, and with 0.4.2 that everything is fine.

The rest was tested with 0.3.0.
One Xiaomi phone, Android 16. A real alarm rang 0.3 seconds late over the lock screen, and vibration ran. Test alarms rang with the app process killed and Autostart off. Vibration stopped when the screen was turned off; this is fixed since 0.3.1 and was checked with 0.6.0.

## Alarm engine on the emulator (Phase 3)

Android 16. All of these passed:

| Situation | Result |
|---|---|
| App closed, screen off, PIN lock, deep sleep | Rings |
| Restart, nobody unlocks, alarm time passes during the restart | Rings about 10 seconds after the start. Stop works before the first unlock |
| Phone unlocked while that alarm rings | The alarm comes to the screen |
| Two alarms at once | The second takes over after the first is stopped |
| App crashes while ringing | Rings again by itself; 11.5 seconds of silence measured |
| Update from 0.2.0, update while ringing | Alarms kept, ringing goes on |
| Notifications off | Sounds; the open app shows the ringing screen; Home warns |
| Own sound, original file deleted | Rings with the app's copy |
| Alarm 30 minutes late | Not rung, reported as missed |
| Time-zone change, all Phase 2 checks | Pass |

Not tested anywhere: phone calls while ringing, Bluetooth, battery limits of phone brands other than Xiaomi, Android 7 to 15. The hint about the arrow on the lock screen has an automatic test but was not looked at on a screen.

## Known issues

- The question of the wake-up check is easy to miss. It uses the notification sound of the phone, once. On the real phone the log shows the sound, but the owner did not hear it; not fixed yet.
- While a sleep sound plays with "Stop after" set, a new volume, time or sound stops it. `SleepAudioService` treats the normal cancel of the old timer as an error. Seen once in the phone log after a second play request; not fixed yet.
- On the Xiaomi test phone with Autostart off, an alarm did not ring on time after the app was swiped away. The app cannot change this setting. Home and Settings warn while it is off.
- WakeUp warns only when the phone's alarm volume is zero. The Xiaomi test phone cannot go below 1 of 15, which is almost silent, so there is no warning there.
- With the phone on its side, the keyboard leaves little room for the typing mission. Upright it fits.
- The debug APK for most phones is about 65 MB because of the camera and model libraries. There is one APK per processor type.
- The item hunt does not offer shoes, because the model does not know them. It makes mistakes; see the measurements in [MISSION_ENGINE.md](MISSION_ENGINE.md).
- Before the first unlock after a restart, Android folds the alarm up. Snooze and Stop are behind the small arrow; the text says so.
- On an old WebView the status bar stays light above the blue ringing screen.
- The launcher icon is still the Capacitor default.
- The Bangla text needs a check by a native speaker.

Differences from the first plan are listed in [ALARM_ENGINE.md](ALARM_ENGINE.md).

## Needed from the owner

- The open real phone tests of Phases 3, 5 and 6. Use [PHONE_TEST_CHECKLIST.md](PHONE_TEST_CHECKLIST.md).
- AdMob App ID and ad unit IDs before release.
