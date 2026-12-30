# AdMob

**State:** design only. Built in Phase 8 with the Google Mobile Ads Next-Gen SDK and the UMP consent SDK.

- Consent information is updated at every launch. No ad is requested before consent is handled.
- Debug builds use Google's official test ad units only.
- Real IDs come from a Gradle property or `admob.properties`, which Git ignores.

| Place | Ad |
|---|---|
| Home | Small adaptive banner in its own reserved space |
| Statistics | Optional banner |
| After a non-critical activity | Occasional interstitial |

Interstitial limits, saved on the device: at least 10 minutes apart, at most 3 per calendar day, never at launch or right after saving an alarm.

No ads during ringing, missions, alarm editing, camera or microphone use, sleep sounds, sleep tracking, emergency dismissal or permission setup. If an ad fails to load, nothing changes for the user.

**Needed from the owner:** AdMob App ID and ad unit IDs.
