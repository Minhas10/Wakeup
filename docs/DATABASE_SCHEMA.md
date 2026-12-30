# Database schema

**State:** version 6 is built and has all tables below. Version 5 added the two sleep tables, version 6 the two columns for the wake-up check. The exported schema is in `android/app/schemas`.

| Table | Columns |
|---|---|
| `alarms` | id, hour, minute, label, enabled, repeatMask, oneShotDate, timeZoneId, soundRef, volume, fadeDuration, vibration, snoozeMinutes, snoozeLimit, voiceLabel, autoDismissMinutes, createdAt, updatedAt, armedFor, wakeCheckMinutes |
| `alarm_missions` | id, alarmId, missionType, sortOrder, configJson, enabled |
| `alarm_occurrences` | id, alarmId, scheduledAt, startedAt, stoppedAt, outcome, snoozeCount, ringingDurationMs, createdAt, label, ringAt, isTest, checkCount |
| `mission_attempts` | id, occurrenceId, missionId, missionType, status, attempts, score, startedAt, completedAt, round |
| `sleep_sessions` | id, startedAt, endedAt, estimatedSleepMs, sleepLatencyMs, awakeDurationMs, sleepScore, trackingMode, audioEnabled, lastSeenAt |
| `sleep_events` | id, sessionId, eventType, occurredAt, durationMs, confidence, localFileRef |
| `media_assets` | id, assetType, displayName, relativePath, checksum, createdAt |

## Rules

- `alarm_occurrences` has a unique index on (`alarmId`, `scheduledAt`). A repeated broadcast cannot start a second ringing session.
- Deleting an alarm deletes its missions but keeps its history: `alarmId` in occurrences becomes null.
- `armedFor` is the time given to Android. When it has passed, the alarm is due or missed.
- `outcome` is `ringing`, `snoozed`, `checking`, `stopped`, `emergency`, `timedOut` or `missed`. `ringAt` is the next ringing time of a snoozed or test alarm, or the time of the wake-up check. `label` is a copy, so history survives a changed or deleted alarm.
- `mission_attempts.round` is `snoozeCount` plus `checkCount` at that time. A mission has at most one row in each round.
- `mission_attempts.status` is `started`, `completed` or `replaced`. Rows go with their occurrence; a deleted mission keeps its `missionType` here.
- At most one row in `sleep_sessions` has no `endedAt`; it is the running night. `lastSeenAt` is the last minute with data, so a gap is found after a crash. `trackingMode` is `movement` or `time` (no sensor). Values that could not be estimated are null.
- `sleep_events.eventType` is `movement`, `awake`, `snore` or `gap`. `localFileRef` is always null, because no sound is stored. Events go with their session.
- `soundRef` is `default`, `builtin` or `media:<id>`. Deleting a sound sets its alarms back to `default`.
- `repeatMask` uses bit 0 for Monday to bit 6 for Sunday. Zero means a one-time alarm.
- Instants are UTC milliseconds. `hour` and `minute` are local wall-clock values.
- An alarm and its missions are saved in one transaction.
- The file is `wakeup.db` in device-protected storage, so it can be read after a restart before the first unlock. Android still encrypts it, but not with the user's PIN.
- `oneShotDate` is set when a one-time alarm is saved or turned on, and is null in every other case.
- `timeZoneId` records the zone at the last save. Ringing times always use the phone's current zone.
- Every version change has a tested migration. Destructive migration is never enabled.
- Images and audio are files; the database stores only relative paths.
