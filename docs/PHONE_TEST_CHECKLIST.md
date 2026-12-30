# Phone test checklist

For version 0.6.0. These are the tests that are still open on a real phone. Alarms that ring over the lock screen and the six basic missions were already tested, so they are not repeated here.

**How to use it:** do one row at a time. Write "Pass" or "Fail" in the Result column. If something fails, write what you saw and the time in the Problems table at the end, then go on with the next row.

**Safety:** until all of Part A passes, always set a second alarm on another device when you must wake up.

| Phone model | Android version | WakeUp version | Date |
|---|---|---|---|
| Xiaomi 2409BRN2CY | 16 | 0.6.0 | 2026-12-30 |
| Xiaomi 2409BRN2CY | 16 | 0.7.0, from D1 on | 2026-12-30 |

## Before you start

- [ ] Copy `android/app/build/outputs/apk/debug/app-arm64-v8a-debug.apk` to the phone and open it to install.
- [ ] Install it over the old app. **Do not uninstall the old app first**, because that deletes your alarms.
- [ ] Open WakeUp. Settings shows version 0.6.0, and your old alarms and missions are still there.
- [ ] In Settings, look at "Will my alarm ring?". Notifications, Lock screen, Exact time and Alarm volume are all fine. On a Xiaomi phone, Autostart is on.
- [ ] Never use "Force stop" in the phone settings during a test. Android then blocks every alarm until you open the app again. This is normal and not a bug.

Unless a row says something else, use an alarm without missions.

## Part A: Alarms (Phase 3)

### Short tests

| No. | Do this | This should happen | Result |
|---|---|---|---|
| A1 | Set an alarm for 3 minutes from now. Swipe WakeUp away from the recent apps. Lock the phone. | It rings on time, and the ringing screen opens over the lock screen. | Autostart on: Pass two times (1.5 and 1.2 seconds late). Autostart off: **Fail**, see Problems |
| A2 | Set an alarm for 10 minutes from now. Restart the phone and unlock it. Do not open WakeUp. | It rings on time. | Pass with Autostart on (2.2 seconds late) |
| A3 | Set an alarm for 5 minutes from now. Restart the phone and **do not unlock it**. | It rings. A notification has Snooze and Stop, maybe behind a small arrow. Stop works. | Pass with Autostart on (1.2 seconds late, before the first swipe; full screen, Stop worked). This phone has no PIN, so a restart with a PIN is **not tested** |
| A4 | Turn Vibration on and let an alarm ring. Press the power button to turn the screen off. | Sound and vibration both go on. | Pass |
| A5 | Set Volume to 100% and "Get louder slowly" to Off. Set the phone's alarm volume to the highest. Let it ring, and go to the next room. | You hear it clearly in the next room. | Pass |
| A6 | Keep "Get louder slowly" at 30 seconds. Let an alarm ring. | It starts quietly and gets louder for 30 seconds. | Pass (measured: full volume after 30 seconds) |
| A7 | Give the alarm a name. Turn on "Say it aloud". Let it ring. | The phone says the time and the name, and you can understand it. | First **Fail** (too fast and too quiet, see Problems). After the fix: Pass at 14:56, understood and loud enough at alarm volume 9 of 15 |
| A8 | Under "Alarm sound", tap "Add your own audio" and choose a song. Let the alarm ring. | Your song plays. | |
| A9 | Let an alarm ring. Ask someone to call you, and answer. Then end the call. | During the call the alarm is much quieter and does not vibrate. After the call it is loud again. | |
| A10 | Set an alarm for 3 minutes from now. Start a call before it rings. | You notice the alarm during the call, but it is quiet. After the call it is loud. | |
| A11 | Turn battery saver on. Turn Wi-Fi and mobile data off. Set an alarm for 10 minutes from now and lock the phone. | It rings on time. | Pass in two parts: without internet (2.9 and 2.7 seconds late) and with battery saver on (0.04 seconds late). Both at the same time is not tested |
| A12 | Turn notifications for WakeUp off in the phone settings. Let an alarm ring, then open WakeUp. **Turn notifications on again after this test.** | You hear the sound. Home shows a warning. The open app shows the ringing screen, and Stop works. | Pass (measured: the sound played, Home warned, ringing screen and Stop worked) |
| A13 | Set the phone's alarm volume to zero, if the phone allows it. Open WakeUp. **Turn the volume up again after this test.** | WakeUp warns that you will hear nothing. | Not possible on this phone: the lowest alarm volume is 1 of 15. See Problems |
| A14 | Set an alarm for 1 hour and 10 minutes from now. Change the phone's time zone to a place where it is one hour later. **Change it back after this test.** | The alarm keeps its clock time, so it rings in about 10 minutes. | Pass (Dhaka to Bangkok: the alarm kept its clock time and rang 0.1 seconds late) |

If your phone has an "Autostart" setting (for example Xiaomi), do A1, A2 and A3 with Autostart **off** first. If one fails, turn Autostart on and try again. Write down both results.

### Night test

| No. | Do this | This should happen | Result |
|---|---|---|---|
| A15 | Set your morning alarm. **No charger, and do not tap "Start sleep".** Leave the phone alone all night. | It rings on time in the morning. | |

A15 must be a separate night. Sleep tracking keeps the phone awake, so a night with tracking does not show if the alarm works when the phone sleeps deeply.

## Part B: New missions (Phase 5)

For each mission, first tap "Try it now" in the mission settings. Then test it with a ringing alarm. The alarm should go on ringing until the mission is done.

### Steps and walking

Do B1 before B2. It must be done before you allow the step sensor.

| No. | Do this | This should happen | Result |
|---|---|---|---|
| B1 | Add the Steps mission with 20 steps. Tap "Allow the step sensor", then **refuse**. Try the mission. | The app says it is less exact. The mission still works. | |
| B2 | Now allow the sensor (in the phone settings, if Android does not ask again). Let an alarm ring, and walk 20 steps while you count. | The number is close to your own count. The first steps show a little late. The alarm ends. | Pass, except for the own count: the step sensor counted 20 steps in 12 seconds and the alarm went on to the next mission. The owner did not say how many steps they counted |
| B3 | Start the mission and stand still for 20 seconds. | No steps are counted. | |
| B4 | Add the Walking mission with 30 seconds. Let an alarm ring. Walk, stop for 10 seconds, then walk again. | The time stops when you stop. The alarm ends after 30 seconds of walking. | Partly: 30 seconds of walking ended the alarm (62 steps). The stop of 10 seconds was not tried |

### Squats

Put the phone against a wall at knee height. Stand about 2 metres away, with the light on. **Skip these tests if squats hurt you.**

| No. | Do this | This should happen | Result |
|---|---|---|---|
| B5 | Choose 3 squats and the **front** camera. Let an alarm ring and do the squats. | Each squat counts once. The alarm ends after 3. | Skipped by the owner, **not tested** |
| B6 | Do the same with the **back** camera. | Same as B5. | Skipped by the owner, **not tested** |
| B7 | Stand in front of the camera and move your arms, but do no squat. | Nothing is counted. | Skipped by the owner, **not tested** |

### Item hunt

| No. | Do this | This should happen | Result |
|---|---|---|---|
| B8 | In the mission settings, use "Test a thing" for each thing you want to use. Do it in morning light. | The app names the right thing. Write the result in the table below. | |
| B9 | Let an alarm ring. First take a photo of a **wrong** thing. | The app does not accept it, and the alarm goes on. | |
| B10 | Now take a photo of the right thing. | The app accepts it, and the alarm ends. | |

The app can make mistakes with some things. Leave a thing out of your alarm if it fails here.

| Thing | Found? | Thing | Found? |
|---|---|---|---|
| Bottle | | Backpack | |
| Cup | | Clock | |
| Chair | | Toilet | |
| Table | | Fridge | |
| Sink | | Scissors | |
| Book | | Umbrella | |
| Toothbrush | | Bowl | |

### Way out

| No. | Do this | This should happen | Result |
|---|---|---|---|
| B11 | Let an alarm with the Squats mission ring. Tap "Emergency stop", wait 10 seconds, then tap "Stop without missions". | The alarm ends. Statistics shows "Emergency stop". | Pass, done with the Steps mission: the alarm ended, and Statistics shows "Emergency stop" |

## Part C: Sleep assistant (Phase 6)

### Short tests

| No. | Do this | This should happen | Result |
|---|---|---|---|
| C1 | Open Sleep, then "Sleep sounds". Play all six sounds, each for about one minute. | Each one sounds pleasant, with no clicks or sudden stops. | |
| C2 | Play a sound with "Stop after" at 15 minutes. Turn the screen off. | It goes on with the screen off. It gets quieter and stops after 15 minutes. | Not finished: "Stop sound" was tapped early. The phone log showed a mistake: with "Stop after" set, changing the time stops the sound |
| C3 | Play a sound and let an alarm ring. | The sleep sound stops, and the alarm rings normally. | Pass: the rain stopped and the alarm rang in the same second |
| C4 | Turn on the bedtime reminder. Set it for 3 minutes from now and choose today. | A notification comes. It does not ring like an alarm. | Pass: a notification came on time, and no alarm rang |
| C5 | Tap "Start sleep". Put the phone on the bed and lie next to it for 15 minutes. Then tap "I'm awake" and "End the night". | A sleep report opens. It is fine if it has no score. | |

### Night tests

Put the phone on the bed next to your pillow. Do not cover it. Connect the charger.

| No. | Do this | This should happen | Result |
|---|---|---|---|
| C6 | Set your morning alarm. Tap "Start sleep" and turn the screen off. Stop the alarm in the morning. | The alarm rings. The night ends by itself. The report has no "Not tracked" parts, and the times look right to you. | |
| C7 | On another night, do the same with "Listen for snoring" on. | The alarm rings. The report shows the night. It shows "Possible snoring" only if someone snored or breathed loudly. | |

## Part D: Statistics and wake-up check (Phase 7)

These tests need version 0.7.0.

| No. | What to do | What should happen | Result |
|---|---|---|---|
| D1 | Update from 0.6.0. Open WakeUp. | Your alarms, missions and old records are still there. | Pass: 2 alarms, 1 mission and 22 old records kept |
| D2 | Open Statistics. Choose 7 days, then 30 days. Touch the chart. | The numbers fit your alarms. The text under the chart shows the day. | |
| D3 | Set "Wake-up check" to 3 minutes in an alarm. Let it ring, stop it and lock the phone. Tap "I'm awake" when the phone asks. | The question comes with a sound after 3 minutes. After your answer nothing more rings. | Partly: the question came after 3 minutes and "I'm awake" ended it. **The owner did not hear a sound.** The phone log shows that the phone played its short notification sound once |
| D4 | Do the same, but do not answer. | The alarm rings again 2 minutes after the question. | Pass: rang again 2 minutes after the question |
| D5 | In Settings, change the theme and the language several times. | The page and the bottom menu stay in place. | |

## A good order

| Day | Tests | Night |
|---|---|---|
| 1 | Before you start, A1 to A8 | A15 |
| 2 | A9 to A14, B1 to B4 | C6 (after C5) |
| 3 | B5 to B11, C1 to C4 | C7 |

Do C5 in the evening of day 2, before C6. If A1, A2, A3 or A15 fails, stop and fix that first. These are the most important tests.

## Problems

A screenshot helps, too.

| No. | Date and time | What happened | Does it happen every time? |
|---|---|---|---|
| A1 | 2026-12-30, 11:19 | Autostart off, WakeUp swiped away, phone locked. Android sent the alarm at 11:19:00, but the phone did not start WakeUp. It rang only at 11:20:09, after the app was opened by hand. The phone log says "proc frequent died" at 11:19:00. The app had been swiped away twice in the 8 minutes before | With Autostart on it rang at 11:41, and also at 11:46 after WakeUp was closed 4 times in one minute. With Autostart off it was tested once. WakeUp cannot change this setting, but it now warns on Home and in Settings |
| A7 | 2026-12-30, 12:02 | Alarm volume 15 of 15, WakeUp volume 100%. The phone said the time and the name 3 times, but too fast to understand well, and the voice was not loud enough. The alarm sound did get quieter during the speech | All 3 times in one test. The app now sets its own speed and makes the alarm sound much quieter during the speech. Measured at 13:21: the voice plays at full strength and the alarm sound is 28 dB quieter. Fixed: at 14:56 the owner understood the time and the name |
| A13 | 2026-12-30, 13:22 | The phone does not allow alarm volume zero, but it allows 1 of 15. That is almost silent, and WakeUp still shows the volume as fine, because it only warns at zero | Always, from the code |
| | | | |

## Finished?

- [ ] All rows in Part A pass: Phase 3 is done.
- [ ] All rows in Part B pass: Phase 5 is done.
- [ ] All rows in Part C pass: Phase 6 is done.
- [ ] Write the results in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).
