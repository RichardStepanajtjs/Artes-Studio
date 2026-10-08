---
description: Bouw een feature van plan tot commit-klare branch (backend + frontend)
argument-hint: <beschrijving van de feature>
---

Feature: $ARGUMENTS

Werk in deze volgorde en stop na stap 2 tot ik akkoord geef.

1. **Onderzoek.** Lees de relevante code in `Backend/src` en `Frontend/src/app` en de sectie
   "Huidige staat" in `CLAUDE.md`. Wijzig nog niets.
2. **Plan.** Leg een plan voor met: welke bestanden je wijzigt of aanmaakt, de API-vorm
   (route, methode, request- en response-velden), wat er aan beide kanten moet gebeuren, hoe je
   het test, en open vragen. Wacht op akkoord.
3. **Branch.** Controleer met `git status` dat je niet op `main` staat; maak anders
   `feature/<korte-naam>` aan. Staan er wijzigingen die niet bij deze feature horen, meld dat eerst.
4. **Backend.** Schema → DTO → service → controller → `.spec.ts`. Volg `Backend/CLAUDE.md`.
5. **Frontend.** Model → service → component (html/css/ts) met en/nl-teksten en CSS-variabelen.
   Volg `Frontend/CLAUDE.md`.
6. **Controle.** Voer `/check` uit en los op wat faalt.
7. **Afronden.** Werk "Huidige staat" in `CLAUDE.md` bij als je een punt hebt opgelost. Vat samen
   wat er veranderd is en stel een commitbericht voor. Commit pas als ik het vraag.
