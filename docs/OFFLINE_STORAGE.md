# Offline storage

| Data | Place | State |
|---|---|---|
| Theme, language, onboarding finished | Capacitor Preferences, key `settings.v1` | Working |
| Alarms, missions, alarm history | Room (`wakeup.db`) | Working |
| Imported sounds (up to 30 MB each) | Private app files, device-protected | Working |
| Sleep | Room | Phase 6 |
| Mission photos (up to 640 px) | Private app files `photos`, readable after the first unlock | Working |
| Ad limits | Native preferences | Phase 8 |

Settings are checked when read. Unknown or damaged values become defaults, so bad data cannot stop the app from opening. A failed read or save shows a message in Settings.

`allowBackup` is `false`, so Android does not copy app data to cloud backup. The user's own export will be the way to move data.
