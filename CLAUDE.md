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

## Huidige staat (bijwerken als iets opgelost is)

Stand bij het aanmaken van dit bestand; controleer in de code voor je erop bouwt.

- Backend: vereist `MONGODB_URI` en `JWT_SECRET` (min. 32 tekens) in `.env`, anders start de
  app niet (zie `.env.example`). Healthcheck: `GET /health`.
- Auth: `POST /users/signup`, `POST /users/login` (JWT), `GET /users/me`. Beveilig routes met
  `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles('admin')` en `@CurrentUser()` uit `src/auth/`.
  Admin-account via `ADMIN_EMAIL`/`ADMIN_PASSWORD` in `.env`. Frontend: alleen `LoginService`,
  token via `authInterceptor`.
- Commissions: `POST/GET /commissions`, `GET /commissions/:id` (eigenaar of admin, anders 404),
  `PATCH /commissions/:id/status` en `DELETE /commissions/:id` (admin). Frontend-model volgt
  het backend-schema; home-formulier, portal en admin gebruiken de API.
- Referentiebestanden: `POST /commissions/:id/files` (multipart `files`, eigenaar) en
  `GET /commissions/:id/files/:fileId` (download). Regels en limieten in
  `src/commissions/reference-files.ts`; opslag in `UPLOAD_DIR` (Docker-volume `uploads`).
- E-mail: `MailService` (`src/mail/`, global) verstuurt via SMTP uit `.env`; fouten worden gelogd
  en laten de request nooit falen, zonder `SMTP_HOST` wordt niets verstuurd. Lokaal vangt Mailpit
  alles op (`https://mail.traefik.me`). Mails zijn tweetalig (`src/mail/mail.templates.ts`).
- Wachtwoord-reset: `POST /users/reset-password` (altijd hetzelfde antwoord) en
  `POST /users/set-new-password`; token 1 uur geldig, alleen de sha256-hash staat in de database.
  Link: `${APP_URL}/auth/login?reset=<token>`.
- Notificaties: nieuwe commission → `ADMIN_NOTIFY_EMAIL` (anders `ADMIN_EMAIL`); statuswijziging →
  het e-mailadres op de commission.
- Frontend: admin-pagina en formulierlabels op de homepage zijn nog alleen Engels (fase 7).
- Productie: `docker-compose.prod.yml` + `Traefik/traefik.prod.yml` (Let's Encrypt, HSTS,
  rate limit), images draaien als non-root, CSP in `Frontend/nginx.conf`. CI in
  `.github/workflows/ci.yml`. Developer-README in `README.md`, deploy in `docs/DEPLOY.md`.
