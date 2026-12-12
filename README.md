# Artes Studio

B2B website for a jewellery CAD service. Jewellers and goldsmiths submit a design request
(a *commission*) through a form, follow its status in their portal, and upload reference files.
An admin manages all commissions. The site is bilingual (English/Dutch).

| Part | Stack |
|---|---|
| `Backend/` | NestJS 12, Mongoose, MongoDB, JWT auth, Nodemailer |
| `Frontend/` | Angular 20 (standalone components, signals), three.js |
| `Traefik/` | Reverse proxy; local TLS for `*.traefik.me`, Let's Encrypt in production |
| `mongo/` | MongoDB init script (production app user) |
| `scripts/` | Operational scripts (backups) |
| `docs/` | `ROADMAP.md` (phases), `DEPLOY.md` (production) |

## Prerequisites

- Docker Desktop (or Docker Engine + compose plugin)
- Node.js 24 and npm, for running tests and builds outside Docker
- A TLS certificate for `*.traefik.me` in `Traefik/certs/local.crt` and `Traefik/certs/local.key`
  (for example the wildcard certificate published on https://traefik.me, or one made with
  `mkcert`). This folder is git-ignored; never commit it.

`*.traefik.me` resolves to `127.0.0.1`, so no hosts-file changes are needed.

## Getting started

```bash
cp .env.example .env          # fill in the values, see "Configuration"
docker compose -f Traefik/traefik.yml up -d    # first: creates the "gateway" network
docker compose up -d --build                   # then the app
docker compose logs -f backend
```

| URL | What |
|---|---|
| https://artesstudio.traefik.me | the site |
| https://artesstudio.traefik.me/api/health | backend health check |
| https://mail.traefik.me | Mailpit: every e-mail the app sends locally ends up here |
| https://database.traefik.me | mongo-express |
| https://dashboard.traefik.me | Traefik dashboard |

The containers run a production build, not watch mode: after a code change, rebuild the service
with `docker compose up -d --build <frontend|backend>`. For fast iteration on the frontend,
`npm start` in `Frontend/` serves on http://localhost:4200, but `/api` calls only work through
Traefik.

### Accounts

- **Admin:** created on backend start-up from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`, if
  that account does not exist yet. Changing the values later does not update the account; use
  "forgot password" (the mail arrives in Mailpit).
- **Client:** sign up on `/auth/login`.

After login, admins land on `/admin` and clients on `/portal`; the nav shows *Clients* or
*Commissions* accordingly.

## Configuration

All configuration comes from environment variables in `.env` (template: `.env.example`).
The backend validates them at start-up and refuses to start when something required is missing.

| Variable | Required | Notes |
|---|---|---|
| `MONGODB_URI` | yes | `mongodb://...` |
| `JWT_SECRET` | yes | at least 32 characters |
| `JWT_EXPIRES_IN` | no | default `8h`, at most `24h`; a number without unit means seconds |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | no | set both or neither; password 12–72 characters |
| `UPLOAD_DIR` | no | set to `/data/uploads` (a Docker volume) by compose |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | no | without `SMTP_HOST` no mail is sent; locally Mailpit (`mailpit:1025`) |
| `MAIL_FROM`, `ADMIN_NOTIFY_EMAIL`, `APP_URL` | no | sender, admin notification address, base URL for links; with `NODE_ENV=production`, `MAIL_FROM` and an `https://` `APP_URL` are required |
| `MAIL_REPLY_TO` | no | Reply-To on all mails (e.g. the contact inbox); without it replies go to `MAIL_FROM` |
| `MAX_OPEN_COMMISSIONS_PER_USER` | no | default `10`; commissions not yet `complete` per client (admins unlimited) |
| `MAX_UPLOAD_MB_PER_USER` | no | default `500`; total size of a client's reference files |

Production adds `DOMAIN`, `ACME_EMAIL`, `MONGO_INITDB_ROOT_*` and `MONGO_APP_*`; see
[`docs/DEPLOY.md`](docs/DEPLOY.md).

## API overview

Traefik strips `/api`: the frontend calls `/api/commissions`, the Nest controller is `commissions`.

| Method and path | Who |
|---|---|
| `GET /health` | anyone |
| `POST /users/signup`, `POST /users/login` | anyone (rate limited) |
| `GET /users/me` | logged in |
| `POST /users/reset-password`, `POST /users/set-new-password` | anyone (rate limited) |
| `POST /commissions`, `GET /commissions?status=` | logged in (clients see their own) |
| `GET /commissions/:id` | owner or admin |
| `PATCH /commissions/:id/status`, `DELETE /commissions/:id` | admin |
| `POST /commissions/:id/files`, `GET /commissions/:id/files/:fileId` | owner (upload), owner or admin (download) |

## Tests and checks

```bash
cd Backend  && npm run lint && npm test && npm run test:e2e && npm run build
cd Frontend && npx ng test --watch=false --browsers=ChromeHeadless && npm run build
```

GitHub Actions (`.github/workflows/ci.yml`) runs the same checks on every push and pull request,
runs the e2e tests against MongoDB, builds both Docker images, and starts the built backend
against MongoDB to check `/health`. The e2e specs except `app.e2e-spec.ts` use mocked services and
also run locally without a database.

## Conventions

- Detailed conventions per side: [`Backend/CLAUDE.md`](Backend/CLAUDE.md),
  [`Frontend/CLAUDE.md`](Frontend/CLAUDE.md); project-wide rules in [`CLAUDE.md`](CLAUDE.md).
- Every visible text has an English and a Dutch translation.
- An API change touches both sides: schema + DTO + controller in the backend, model + service
  in the frontend, with matching field names.
- Branches: `feature/…`, `fix/…`, `chore/…`; never commit to `main`, open a pull request.
- Commit messages: `<type>(<scope>): <summary>`, e.g. `feat(backend): add commission endpoints`.
- Never commit `.env` or `Traefik/certs/`.

## Production

See [`docs/DEPLOY.md`](docs/DEPLOY.md).