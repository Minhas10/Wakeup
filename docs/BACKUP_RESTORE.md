# Backup and restore

**State:** design only. Built in Phase 9.

- The user picks the file place with Android's own file picker. No storage permission is needed.
- The file holds a format version, a checksum, and alarms, missions, history, sleep records and settings.
- Restore checks everything first, then writes in one transaction. A bad file changes nothing.
- The user chooses merge or replace. Merge skips an alarm that has the same time, days, label and missions.
- Files can be protected with a password chosen by the user. A key kept only in Android Keystore would make the backup useless on a new phone.
- All alarms are scheduled again after a restore.
