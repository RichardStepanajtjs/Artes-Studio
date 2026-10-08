---
description: Lint, tests en build draaien voor de gewijzigde kant(en)
---

Bepaal met `git status` en `git diff --stat` welke kanten gewijzigd zijn en draai alleen die checks:

- `Backend/` gewijzigd: in `Backend/` → `npm run lint`, `npm test`, `npm run build`
- `Frontend/` gewijzigd: in `Frontend/` → `npm run build`
- `docker-compose.yml` of `Traefik/` gewijzigd: `docker compose config --quiet`

Rapporteer per check geslaagd of gefaald, met de relevante foutregels. Los fouten op die door de
huidige wijzigingen komen. Fouten die er al waren meld je alleen; pas geen tests aan om ze te
laten slagen.
