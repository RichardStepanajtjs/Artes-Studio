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
| `docker-compose.yml` | frontend, backend, database, mongo-express | |

Routing via Traefik:

- `https://artesstudio.traefik.me` → frontend (nginx, poort 4200)
- `https://artesstudio.traefik.me/api/*` → backend (poort 3000). Traefik **stript `/api`**:
  de frontend roept `/api/commissions` aan, de Nest-controller heet `commissions`.
- `https://database.traefik.me` → mongo-express
- `https://dashboard.traefik.me` → Traefik-dashboard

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

- Backend: `CommissionsController` en `UsersController` zijn leeg, er zijn nog geen endpoints.
  `UsersService` is leeg; login/signup/JWT bestaat nog niet.
- Backend: controllerpad is `comissions` (typfout), de frontend verwacht `commissions`.
- Backend: `main.ts` heeft geen globale `ValidationPipe`, dus de DTO-validatie is niet actief.
- Backend: de MongoDB-URL staat hardcoded in `app.module.ts`.
- Backend: `User.commissions` verwijst naar `ref: 'Commissions'`, het model heet `Commission`.
- Frontend: `models/commission.model.ts` gebruikt andere veldnamen (`client_name`, `piece_type`,
  `status`, …) dan het backend-schema (`name`, `pieceType`, geen `status`).
- Frontend: twee auth-services naast elkaar (`AuthService` met een boolean in localStorage en
  `LoginService` met JWT in sessionStorage). `LoginService` is de bedoelde richting.
- Frontend: guards sturen naar `/login`, de route is `/auth/login`; na admin-login wordt naar
  `/dashboard` genavigeerd, die route bestaat niet (wel `/admin`).
- Infra: `Backend/init-mongo.js` is een lege map in plaats van een script.
