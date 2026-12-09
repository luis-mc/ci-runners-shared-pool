# LOOK241 report: Allow <permission> row action in Doctor

Status: started. Plan:
1. Controller: github.app.permissions finding carries action open_url + permission + installation page url.
2. OpenAPI + generated Go/TS.
3. Console: row action "Allow <permission>", opens GitHub in a new tab, then "Check again".
4. Tests (go, vitest), doctor e2e wording only where needed.
5. Docs: doctor spec + change note.
6. Remove docs/work, run branch gate.

Note: LOOK234 (#942, RELEASE-135) is not on main yet; row-action model is read from origin/LOOK234-doctor-issues-parity.
