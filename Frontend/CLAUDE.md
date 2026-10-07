# Frontend (Angular 20)

Zie ook `../CLAUDE.md`.

## Commando's (uitvoeren in `Frontend/`)

| Doel | Commando |
|---|---|
| Dev-server | `npm start` (http://localhost:4200) |
| Build | `npm run build` (uitvoer in `dist/artes-studio/browser`) |
| Tests, eenmalig | `npx ng test --watch=false --browsers=ChromeHeadless` |

Er is geen linter of prettier-pakket geïnstalleerd in de frontend; volg `.editorconfig`
(2 spaties, single quotes, max. 100 tekens).

## Conventies

- Standalone components, geen NgModules. Dependency injection met `inject()`, state met
  `signal()` / `computed()` / `effect()`.
- Eén map per pagina onder `src/app/`: `<naam>.ts`, `<naam>.html`, `<naam>.css`, `<naam>.spec.ts`.
  Bestandsnamen zonder `.component`, klassenamen met `Component` (`PortalComponent`).
- Routes in `app.routes.ts`, afgeschermd met de guards in `guards/`.
- HTTP alleen via services in `services/`, met relatieve URL's (`/api/...`).
  Interfaces in `models/` volgen de veldnamen van de backend.
- **Tweetalig:** elk component heeft een eigen woordenboek `PT = { en: {...}, nl: {...} } as const`
  en `t = computed(() => this.PT[this.langService.lang()])`. Geen hardcoded tekst in templates.
- **Thema:** donker is standaard, licht via `body.theme-light`. Gebruik alleen de CSS-variabelen
  uit `src/styles.css` (`--ink`, `--ivory`, `--gold`, `--status-*`, …), geen losse kleurcodes.
- Fonts: Space Grotesk (koppen), Inter (tekst), IBM Plex Mono (labels en cijfers).
- localStorage-sleutels beginnen met `av-`.
- three.js wordt gebruikt voor de 3D-weergave op de homepage; ruim renderers en listeners op
  bij het vernietigen van het component.
