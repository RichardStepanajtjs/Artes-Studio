---
description: Wijzigingen van de huidige taak committen op een feature-branch
argument-hint: [optionele toelichting]
---

Commit het werk van de huidige taak. $ARGUMENTS

1. `git status` en `git diff`. Sta je op `main`, maak dan eerst een branch
   (`feature/…`, `fix/…` of `chore/…`) en neem de wijzigingen mee.
2. Voer `/check` uit als dat sinds de laatste wijziging niet gebeurd is. Commit niet bij falende checks.
3. Stage alleen de bestanden van deze taak, bij naam. Nooit `.env`, `Traefik/certs/`, `dist/`
   of `node_modules/`. Twijfel je of een wijziging erbij hoort, vraag het.
4. Splits in meerdere commits als er meerdere logische wijzigingen zijn.
5. Bericht: `<type>(<scope>): <summary>` in het Engels, gebiedende wijs, max. 72 tekens;
   daaronder indien nuttig een korte body over het waarom.
6. Toon na afloop `git log --oneline -5`. Push niet.
