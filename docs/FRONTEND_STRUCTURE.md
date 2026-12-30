# Frontend structure

| Folder | Content |
|---|---|
| `src/app` | App start, routes, layouts, theme and language providers |
| `src/components` | Shared interface parts |
| `src/features` | One folder per product area |
| `src/hooks` | Shared React hooks |
| `src/services` | All storage and native access |
| `src/store` | Zustand stores |
| `src/locales` | English and Bangla text |
| `src/styles` | Tailwind entry, colour variables, animation |
| `tests` | `unit` and `integration` tests |

Folders holding only `.gitkeep` are reserved for later phases.

## Conventions

- JavaScript only; no TypeScript files.
- No visible text in components. Add a key to both translation files; a test checks that they match.
- Use the colour names in `tailwind.config.js` (`canvas`, `surface`, `ink`, `muted`, `accent`, `on-primary`), so both themes work. The light theme has soft colours with violet to orange. The dark theme is black with yellow.
- `src/styles/index.css` has four ready looks: `card` (glass box), `brand-fill` (main button), `page-fill` (page background) and `orb` (round icon).
- Give an element only one background. Two `bg-` classes fight, and the winner depends on the CSS file, not on the order in the class text.
- Text on `brand-fill` or `bg-primary` is `text-on-primary`: white in the light theme, black in the dark theme.
- `MissionIcon` draws the round icon of a mission. Its colour is `tone` in `missionRegistry.js`.
- Touch targets are at least 48 px high.
- `main` and `label` are `position: relative` in `index.css`. Hidden inputs (`sr-only`) need this. Without it, a touch scrolls the whole app with the bottom menu.
- `RootLayout` decides between onboarding and the main app. While an alarm rings, `RingingScreen` covers everything; the page below stays as it was.
- A new mission needs an entry in `features/mission/missionRegistry.js` and its allowed values in `services/mission/missionConfig.js`.
- Kotlin decides whether an alarm rings. `ringStore` only shows it.
