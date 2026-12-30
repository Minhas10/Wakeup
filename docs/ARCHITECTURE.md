# Architecture

```text
React screens -> services (src/services) -> Capacitor bridge -> Kotlin plugins -> Android system
                                                                     |
                                            Room database <- receivers and services
```

## Rules

1. Kotlin owns alarms. JavaScript never schedules or times one.
2. Room is the only alarm database on Android. Receivers read it directly, with no WebView running.
3. React reaches native code only through `src/services`, never from a component.
4. Kotlin validates every value that crosses the bridge.
5. Ringing audio can always be stopped by native controls, even if the WebView is broken.
6. In a browser preview, an IndexedDB adapter implements the same repository interface. It is for development only.

## Decisions

| Decision | Reason |
|---|---|
| Capacitor 8, not 9 | The project specification requires 8.x |
| Tailwind 4 through PostCSS, with `tailwind.config.js` loaded by `@config` | Current version, while keeping the specified config files |
| A small translation function, not an i18n library | Two languages and plain keys do not need one |
| `capacitor.config.js` exports the name `module.exports` | The Capacitor 8 CLI loads it with `require()` |
| `allowBackup="false"` | Otherwise Android may copy app data to the user's cloud backup |
| No `native/` folder | Kotlin lives only in `android/`, so there is one source of truth |
| No `AuthLayout` | The app has no accounts |

## Main risks

- Some manufacturers stop background apps. This needs real-device tests and user guidance.
- Tailwind 4 needs a modern WebView (Chrome 111+). An old Android 7 phone that never updates its WebView may show broken styles.
- Photo matching and the AI item hunt need a suitable licensed model, which is not chosen yet.
