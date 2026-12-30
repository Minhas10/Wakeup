# Alarm engine

**State:** built in Phase 3. Tested on an Android 16 emulator and partly on one real phone, see [PHONE_TEST_CHECKLIST.md](PHONE_TEST_CHECKLIST.md).

The database holds the truth. Every event ends in one step, `AlarmEngine.sync()`, which makes AlarmManager, sound, notifications and screens match the database. Running it twice changes nothing, so it is also the recovery after a crash.

```text
Save, alarm time, restart, clock change, app start, app update, button
-> AlarmEngine.sync()
   -> AlarmOccurrenceManager: which alarms are due, missed, snoozed?  (Room transaction)
   -> AlarmScheduler:         AlarmManager.setAlarmClock() for the next times
   -> AlarmPlaybackService:   sound, vibration, notification
   -> state -> React ringing screen
```

| Class | Work |
|---|---|
| `AlarmEngine` | Runs changes one after another and applies the result |
| `AlarmOccurrenceManager` | Rules for ringing, snooze, stop, missed. Writes the history |
| `AlarmScheduler` | Only class that talks to AlarmManager |
| `AlarmPlaybackService` | Foreground service that rings while the engine says so |
| `AlarmPlayer` | Own file, then the phone's alarm sound, then the built-in tone |
| `AlarmNotificationManager` | Notifications. Stop and Snooze work without React |
| `AlarmReceiver`, `BootReceiver`, `TimeChangeReceiver`, `PackageUpdateReceiver` | Pass system events to the engine |

## Rules

- `setAlarmClock()` is used because it is exact and works in Doze.
- A repeating alarm is one row. Only its next time is scheduled. `alarms.armedFor` holds that time.
- An alarm up to 10 minutes late still rings. A later one is recorded as missed, and a notification says so.
- One alarm time creates one session: (`alarmId`, `scheduledAt`) is unique, so a repeated broadcast does nothing.
- While an alarm rings, Android checks it every 15 seconds. If the app crashes, the alarm rings again.
- At most 100 alarms are given to Android at once, the nearest first. Android allows 500 per app.
- When a clock change skips an alarm time, the alarm rings at the first valid moment after it. When a time happens twice, it rings once.
- Editing or deleting an alarm ends its snooze.
- Test alarms ring after 10 seconds and are not in the history.
- An alarm with open missions cannot be stopped with Stop, and Snooze needs the first mission. See [MISSION_ENGINE.md](MISSION_ENGINE.md).
- While the ringing page is visible, the notification stays in the list without a banner, because the banner covered the page. The banner comes back when the user leaves the page.
- Vibration goes on after the screen is turned off.
- "Say it aloud" speaks after 5 seconds and then every 20 seconds, at 90% of the normal speed. The speed in the phone settings is not used, because it can be far too fast. The alarm sound goes down to 4% during the speech, for at most 12 seconds each time. If the voice hangs, the alarm goes on without it.
- The app never changes the phone's volume. `volume` is a part of the phone's own alarm volume.

## Wake-up check

Each alarm can have a wake-up check (`wakeCheckMinutes`, 0 is off). It helps against falling asleep again after the stop.

1. The user stops the alarm. The session becomes `checking`, and a quiet notification shows the time of the check.
2. At that time a notification asks "Are you awake?" with a soft sound of 10 seconds (`wake_check.ogg`). The opened app shows the same question on the whole screen. If nobody answers for 1 minute, the sound comes once more.
3. "I'm awake" ends the session. It does nothing before the question, so nobody can answer it half asleep in advance.
4. Without an answer in 2 minutes the alarm rings again. All missions are needed again, and the next stop starts a new check. There are at most 3 checks for one alarm.

- The sound uses the phone's alarm volume, so it also comes when the phone is silent. The `volume` of the alarm does not change it. It stops as soon as the notification goes away. The channel is `alarm_question`; version 0.7.0 used `alarm_check` with the notification sound of the phone.
- Swiping the question away is no answer.
- Emergency stop, test alarms, and editing or deleting the alarm end it without a check.
- If the phone was off and the time for ringing again passed more than 10 minutes ago, the session ends quietly as stopped.
- A tracked night ends at the stop, not at the answer.
- In the history the end is the last stop, not the answer. If nobody stops the second ring, the outcome is `timedOut`.

## Restart

Android forgets all alarms when it restarts. `LOCKED_BOOT_COMPLETED` restores them before the first unlock, because the database is in device-protected storage.

- Android 15 and newer do not let a restart broadcast start alarm sound. The receiver therefore asks for an alarm one second later, and that alarm may start it.
- Before the first unlock the app's screens cannot open. The alarm shows as a notification with Snooze and Stop. The lock screen folds it up, so its text says that the buttons are behind the arrow. The service shows it again when the user unlocks the phone.

## If something is not allowed

| Problem | Result |
|---|---|
| Notifications off | Sound still plays. The ringing screen shows when the app is opened. Home warns |
| Full-screen permission off | Sound and notification, but no screen over the lock screen |
| Autostart off (Xiaomi) | The phone may not start the closed app, so the alarm may not ring. Home and Settings warn |
| Android refuses the sound service | A notification plays the alarm sound |
| Own sound file is damaged | Phone's alarm sound, then the built-in tone |

## What Android does not allow

Alarms cannot ring while the phone is off or after the user force-stops the app. Force-stop lasts until the user opens the app again.

## Different from the first plan

- No JavaScript methods for scheduling, listing scheduled alarms or saving history. Saving an alarm schedules it, and Kotlin writes the history. JavaScript cannot forget a step.
- No separate `AlarmRecoveryManager`; `sync()` is the recovery.
- The ringing screen covers the app instead of being a route, so a half-filled form is not lost.
- An "extra loud" effect is not built.
- No `saveMissions` method. Missions are saved together with the alarm, so an alarm can never exist without its missions.
