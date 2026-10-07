---
description: Huidige branch pushen en een pull request openen
---

1. Controleer dat de huidige branch niet `main` is en dat er geen ongecommitte wijzigingen zijn.
2. Bekijk `git log main..HEAD --oneline` en `git diff main...HEAD --stat`.
3. `git push -u origin <branch>`.
4. `gh pr create --base main` met een Engelse titel in commitformaat en een body met:
   **What** (wat verandert er), **Why**, **How to test** (concrete stappen) en **Notes**
   (bekende beperkingen, vervolgwerk).
5. Geef de PR-link terug. Merge niet zelf.

Ontbreekt `gh` of ben je niet ingelogd, stop dan en meld dat `gh auth login` nodig is.
