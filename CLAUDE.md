# ARTES STUDIO

B2B-website voor een jewellery CAD-service. Juweliers en goudsmeden sturen een ontwerpaanvraag
(commission) in via een formulier en zien in hun account (portal) de geschiedenis en status van
hun commissions. Een admin beheert alle commissions.

## Taal

- Antwoord in het Nederlands.
- Code, identifiers, commentaar en commitberichten in het Engels.
- De site zelf is tweetalig (en/nl): elke zichtbare tekst krijgt beide vertalingen.

## Structuur

| Map | Wat | Details |
|---|---|---|
| `Backend/` | NestJS 12 API, Mongoose, MongoDB | zie `Backend/CLAUDE.md` |
| `Frontend/` | Angular 20 SPA, three.js | zie `Frontend/CLAUDE.md` |
| `Traefik/` | Reverse proxy met lokale TLS-certificaten | eigen compose-bestand |
| `docker-compose.yml` | frontend, backend, database, mongo-express, mailpit | lokaal |
| `docker-compose.prod.yml` | frontend, backend, database | productie, zie `docs/DEPLOY.md` |
| `mongo/`, `scripts/` | init-script app-gebruiker, backup-script | |

Routing via Traefik:

- `https://artesstudio.traefik.me` → frontend (nginx, poort 4200)
- `https://artesstudio.traefik.me/api/*` → backend (poort 3000). Traefik **stript `/api`**:
  de frontend roept `/api/commissions` aan, de Nest-controller heet `commissions`.
- `https://database.traefik.me` → mongo-express
- `https://dashboard.traefik.me` → Traefik-dashboard
- `https://mail.traefik.me` → Mailpit (lokale inbox voor alle uitgaande e-mail)

## Starten

```bash
docker compose -f Traefik/traefik.yml up -d    # eerst: maakt het netwerk "gateway" aan
docker compose up -d --build                   # daarna de app
docker compose logs -f backend
```

De containers draaien een build, geen watch-modus: na een codewijziging opnieuw
`docker compose up -d --build <service>`.

## Controleren voor je klaar bent

```bash
cd Backend  && npm run lint && npm test && npm run build
cd Frontend && npm run build
```

Draai alleen de checks van de kant die je gewijzigd hebt. Meld eerlijk wat faalt; pas geen
tests aan om ze groen te krijgen.

## Werkwijze

- Alles wat meer dan één bestand raakt: eerst een plan voorleggen (plan mode), pas na akkoord bouwen.
- Een feature die de API raakt, wijzig je aan beide kanten: schema + DTO + controller in de
  backend, en model + service in de frontend. Veldnamen moeten overeenkomen.
- Kleine, gerichte wijzigingen. Geen refactors of nieuwe dependencies die niet gevraagd zijn.

## Git

- Werk nooit rechtstreeks op `main`. Maak per taak een branch: `feature/<korte-naam>`,
  `fix/<korte-naam>` of `chore/<korte-naam>`.
- Commit alleen als erom gevraagd wordt. Eén logische wijziging per commit.
- Commitbericht: Engels, gebiedende wijs, formaat `<type>(<scope>): <summary>` met
  type `feat|fix|refactor|test|docs|chore` en scope `backend|frontend|infra`.
  Voorbeeld: `feat(backend): add commission endpoints`.
- Stage bestanden bij naam, nooit `git add -A`. Commit geen wijzigingen die niet bij de taak horen.
- Nooit `--force` pushen en nooit naar `main` pushen; open een pull request met `gh pr create`.
- Remote: `origin` = github.com/RichardStepanajtjs/Artes-Studio

## Geheimen

- `.env` en `Traefik/certs/` nooit lezen, tonen of committen. De huidige waarden zijn lokale
  testgegevens; er komen later echte.
- Nieuwe configuratie gaat via environment-variabelen, niet hardcoded in de code.

## Huidige staat (bijwerken als iets verandert)

Korte referentie van wat er staat; de volledige API-tabel en env-variabelen staan in `README.md`,
de planning in `docs/ROADMAP.md`. Controleer in de code voor je erop bouwt.

- Config: de backend valideert `.env` bij het starten (`src/config/env.validation.ts`) en start
  niet zonder `MONGODB_URI` en `JWT_SECRET` (min. 32 tekens). Healthcheck: `GET /health`.
- Auth: JWT via `POST /users/login`. Beveilig routes met `@UseGuards(JwtAuthGuard, RolesGuard)`,
  `@Roles('admin')` en `@CurrentUser()` uit `src/auth/`. `JwtAuthGuard` leest per request de
  gebruiker uit de database: de rol komt uit de database, en een token met een oude
  `tokenVersion` (`ver`) wordt geweigerd. Een wachtwoord-reset verhoogt `tokenVersion` en logt zo
  overal uit. Elke module met die guard registreert het `User`-model. Admin-account wordt aangemaakt uit
  `ADMIN_EMAIL`/`ADMIN_PASSWORD` als het nog niet bestaat. Frontend: `LoginService` +
  `authInterceptor`; de nav toont admins "Clients" (`/admin`), anderen "Commissions" (`/portal`).
- Commissions: eigenaar of admin mag lezen (anders 404), alleen admin wijzigt status of
  verwijdert. Referentiebestanden: regels en limieten in `src/commissions/reference-files.ts`,
  opslag in `UPLOAD_DIR` (Docker-volume `uploads`, eigendom van de `node`-gebruiker).
  Limieten per klant (admins niet): `MAX_OPEN_COMMISSIONS_PER_USER` (403) en
  `MAX_UPLOAD_MB_PER_USER` (400). Ordernummer `AS-<jaar>-<volgnr>` wordt bij aanmaken gezet via de `counters`-collectie
  (`schemas/counter.schema.ts`); oudere commissions hebben er geen.
- Stuktype en metaal: opgeslagen als Engelse string, vertaald via `PIECE_TYPE_LABELS` /
  `METAL_LABELS` in `Frontend/src/app/models/commission.model.ts`.
- E-mail: `MailService` (`src/mail/`) via SMTP uit `.env` (productie: Hetzner-mailbox `noreply@`), afzender
  `MAIL_FROM`, optioneel Reply-To `MAIL_REPLY_TO`; fouten worden gelogd en laten de
  request nooit falen. Lokaal vangt Mailpit alles op. Mails zijn tweetalig
  (`src/mail/mail.templates.ts`): wachtwoord-reset (token 1 uur, alleen de hash in de database),
  nieuwe commission naar `ADMIN_NOTIFY_EMAIL`, statuswijziging naar het accountadres van de
  eigenaar (niet het vrije e-mailveld). De resetlink zet het token in het fragment
  (`/auth/login#reset=`), zodat het niet in serverlogs komt.
- Productie: `docker-compose.prod.yml` + `Traefik/traefik.prod.yml`, non-root images, CSP in
  `Frontend/nginx.conf`, CI in `.github/workflows/ci.yml`. Elke container krijgt alleen zijn eigen
  variabelen (expliciete `environment:`-lijsten, geen `env_file`); Traefik leest Docker via een
  read-only socket-proxy. Domein `artesdesign.be`. Zie `docs/DEPLOY.md`.
- Fonts worden zelf gehost via `@fontsource` (geen Google Fonts, CSP zonder externe hosts).
- Tests: backend vitest (`npm test`, e2e `npm run test:e2e`), frontend Karma (`npx ng test
  --watch=false --browsers=ChromeHeadless`). `translations.spec.ts` controleert dat elk `PT`-
  woordenboek dezelfde sleutels heeft in en en nl.
