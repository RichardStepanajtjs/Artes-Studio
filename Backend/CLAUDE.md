# Backend (NestJS 12 + Mongoose)

Zie ook `../CLAUDE.md`.

## Commando's (uitvoeren in `Backend/`)

| Doel | Commando |
|---|---|
| Dev-server met watch | `npm run start:dev` |
| Lint | `npm run lint` (oxlint) |
| Formatteren | `npm run format` (prettier) |
| Unit tests | `npm test` (vitest, `**/*.spec.ts`) |
| Eén testbestand | `npx vitest run src/commissions/commissions.service.spec.ts` |
| E2E tests | `npm run test:e2e` |
| Build | `npm run build` |

## Conventies

- Het pakket is **ESM** (`"type": "module"`): relatieve imports eindigen op `.js`,
  ook vanuit `.ts`-bestanden (`import { X } from './x.service.js'`).
- Eén map per domein onder `src/`: `<naam>.module.ts`, `<naam>.controller.ts`,
  `<naam>.service.ts`, `dto/`, `schemas/`, met een `.spec.ts` naast controller en service.
- Controller is dun: routing en DTO's. Logica en databasetoegang in de service.
- Elke request-body heeft een DTO met `class-validator`-decorators. Houd DTO en Mongoose-schema
  gelijk (zelfde velden, zelfde enum-waarden).
- Schema's met `@Schema({ timestamps: true })`. Sla wachtwoorden alleen gehasht op
  (`passwordHash`) en stuur dat veld nooit terug in een response.
- Controllerpaden zonder `/api`-prefix: Traefik stript die al.
- Mongoose-imports: de ESM-build exporteert niet alles als named export (`Connection`,
  `ConnectionStates` ontbreken). Gebruik `import type` voor types en de default-export
  (`mongoose.ConnectionStates`) voor de rest. vitest merkt dit niet op: test na `npm run build`
  ook of `node dist/main` opstart.
- Stijl: prettier (`singleQuote`, `trailingComma: all`), 2 spaties. Tests met vitest
  (`globals: true`), niet jest.

## Database

MongoDB draait als service `database` in Docker, database `artes`. De backend bereikt hem alleen
binnen het Docker-netwerk `backend`; lokaal buiten Docker starten vraagt een eigen MongoDB-URL.
