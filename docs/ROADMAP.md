# Roadmap

Every phase is its own branch and pull request. Check a box once the PR is merged into `main`.
Phase details live in the sections below; update them when plans change.

## Overview

- [x] **Phase 0 — Repo hygiene** (`chore/repo-hygiene`)
- [x] **Phase 1 — Backend foundation** (`fix/backend-foundation`)
- [x] **Phase 2 — Authentication** (`feature/auth`)
- [x] **Phase 3 — Commissions API** (`feature/commissions-api`)
- [x] **Phase 4 — Reference file uploads** (`feature/reference-uploads`)
- [x] **Phase 5 — E-mail** (`feature/email`)
- [x] **Phase 6 — Production deployment** (`chore/production-deploy`)
- [ ] **Phase 7 — Finishing** (`chore/finish`)
- [ ] **Phase 8 — Styling** (`feature/styling`)
- [ ] **Phase 9 — Security review** (`chore/security-review`)

## Phase 0 — Repo hygiene

- [x] Stop tracking `Traefik/certs/` and `tsconfig.build.tsbuildinfo`; extend `.gitignore`
- [x] Remove the empty `Backend/init-mongo.js` directory and its compose mount
- [x] Route `/api/*` through Traefik with a strip-prefix middleware
- [x] Frontend services use relative `/api/...` URLs
- [x] `.env.example` with every variable
- [x] This roadmap

## Phase 1 — Backend foundation

- [x] `@nestjs/config` with validated env (`MONGODB_URI`, `JWT_SECRET` ≥ 32 chars); `MongooseModule.forRootAsync`
- [x] Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`), `helmet`, `trust proxy`, shutdown hooks
- [x] Fix controller path `comissions` → `commissions` and `ref: 'Commissions'` → `'Commission'`
- [x] `GET /health` for Docker healthchecks
- [x] Existing specs pass with mocked models

## Phase 2 — Authentication

Backend
- [x] `User`: `role` (`user` | `admin`), `passwordHash` with `select: false`, drop `commissions` array
- [x] `POST /users/signup`, `POST /users/login` (`{ success, message, token, data: { id, email, role } }`), `GET /users/me`
- [x] bcrypt (cost 12), generic "Invalid credentials", 409 on duplicate e-mail
- [x] `JwtAuthGuard`, `RolesGuard`, `@Roles()`, `@CurrentUser()`; `JWT_EXPIRES_IN`
- [x] Rate limit on login/signup (`@nestjs/throttler`)
- [x] Seed admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`

Frontend
- [x] Remove `AuthService`; use `LoginService` everywhere
- [x] `authInterceptor` (Bearer token, logout on 401)
- [x] Guards redirect to `/auth/login`; admin → `/admin`, user → `/portal`
- [x] Admin page loses its mock login form
- [x] Signup via `LoginService.signup`, password min. 8, errors in en/nl

## Phase 3 — Commissions API

- [x] Schema/DTO: `owner` (ref `User`), `status` enum `received | in_progress | awaiting_approval | complete | on_hold`
- [x] `POST /commissions` (user), `GET /commissions?status=` (own / all for admin), `GET /commissions/:id` (owner/admin)
- [x] `PATCH /commissions/:id/status`, `DELETE /commissions/:id` (admin)
- [x] Specs for access rules
- [x] Frontend model matches backend field names; home form, portal and admin use the real API; status labels en/nl

## Phase 4 — Reference file uploads

- [x] `POST /commissions/:id/files` (owner, multipart, max 10 × 20 MB, whitelist jpg/png/webp/pdf/stl/3dm/obj)
- [x] Stored under `UPLOAD_DIR` with random names; `GET /commissions/:id/files/:fileId` streams as attachment
- [x] Files removed when a commission is deleted
- [x] Frontend uploads with `FormData`, downloads as blob

## Phase 5 — E-mail

- [x] `MailModule` (nodemailer, SMTP from env); failures are logged, never fail the request
- [x] Password reset: `POST /users/reset-password`, `POST /users/set-new-password` (hashed token, 1 h expiry)
- [x] Notify admin on new commission, client on status change (en + nl in one mail)
- [x] Mailpit service in local `docker-compose.yml`
- [x] Frontend recovery mode reads `?reset=<token>`

## Phase 6 — Production deployment

- [x] Backend Dockerfile: multi-stage `node:24-slim`, `npm ci`, prune dev deps, non-root, healthcheck
- [x] Frontend: `npm ci`, unprivileged nginx, gzip, caching, security headers / CSP
- [x] MongoDB pinned, root + least-privilege app user via `mongo/init-mongo.js`, internal network only
- [x] `docker-compose.prod.yml` + `Traefik/traefik.prod.yml` (Let's Encrypt, HSTS, rate limit, no public dashboard, no mongo-express)
- [x] `scripts/backup-mongo.sh` (database + uploads, 14-day retention)
- [x] GitHub Actions CI: backend lint/test/build, frontend build, Docker builds
- [x] CI smoke test: start the built backend against a MongoDB service and check `/health` (unit tests missed an ESM import crash in phase 3)
- [x] `docs/DEPLOY.md`: VPS setup, firewall, DNS, secrets, deploy, backup/restore, updates
- [X] Add the production variables to `.env.example` (`DOMAIN`, `ACME_EMAIL`, `MONGO_INITDB_ROOT_*`, `MONGO_APP_*`); the file is blocked for Claude, so done by hand

## Phase 7 — Finishing

- [x] Remaining hardcoded English texts to en/nl (admin page, commission form, pricing, nav)
- [x] Root `README.md` (developer guide, added in phase 6)
- [x] Clean up "Huidige staat" in `CLAUDE.md`

## Phase 8 — Styling

To be defined. Known content gaps:
- [x] Real portfolio and before/after images (now placeholders under `portfolio/`)
- [x] Real contact address instead of `you@yourstudio.com` on the homepage
- [x] Input blocks (like show password) needs to keep having the same style as all the other input blocks. It currently returns to default style (no style).
- [x] Right hand sided navigation (the house icon with buttons below it) need to be highlighted depending on which part of the home page you are on
- [x] Admin dashboard: remove the duplicate log-out button (the nav has one)
- [x] Order number per commission (`AS-2026-0001`), shown to client and admin and in the e-mails
- [x] Commission cards in portal and admin: collapsible, with grouped details (client, piece, description, notes, files)
- [x] Clients/klanten instead of customers

## Phase 9 — Security review

Last phase, so it also covers the styling changes.

- [ ] Security review of the whole codebase: auth and roles, ownership checks, uploads/downloads,
      password reset, mail HTML escaping, CSP/nginx, compose/Traefik, CI permissions
- [ ] Report findings with severity; fix the approved ones
