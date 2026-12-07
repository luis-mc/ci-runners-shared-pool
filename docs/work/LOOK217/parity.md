# LOOK217 parity: Image registry spec -> prototype page

Source: `docs/features/registry/spec.md` on origin/main (sections 1 to 5) and `apps/controller-console/src/screens/registry/*` on origin/main.
Page: `/pool/shared/registry` (Setup > Shared services > Image registry), file `apps/ci-run-prototype/src/services217.tsx`, model `registry217.ts`.

| Spec | Feature | Where it lands |
|---|---|---|
| REG1 R5.1 | Distribution v3 core, filesystem storage | Status line (software + version); Settings facts "Software"; Settings row Storage folder |
| REG1 R5.2, R5.67 | Private LAN only | Settings fact "Address ..., private network only"; status line address (fake `crsp-home.lan`) |
| REG1 R5.3, R5.10, R5.11 | Tokens, 10 min, scopes, no people | Settings fact "Access" |
| REG1 R5.4 | Names std/custom/incoming | Images table name (short), full name in row expand |
| REG1 R5.5, R5.29 | Promotion, states staged/refused/current/variant/superseded | Images State column; refused/staged in next cleanup list |
| REG1 R5.6, R5.9 | Immutable tags, pull by digest | Settings fact "Pinning" |
| REG1 R5.8, R5.50 | Push refused over budget | Lead message "budget near full" with Clean up now |
| REG1 R5.12 | Engine CA on machines | Settings fact "TLS: Controller CA, fingerprint pinned; on 5 of 5 machines" |
| REG1 R5.81 | No telemetry | Settings fact "Telemetry: none" |
| REG2 R5.17, R5.36 | Pull progress, pulls in flight | Status line "pulling linux-base to GameRoomPC, x of y GB" (live from sim) |
| REG3 R5.21 | Content key, 6 chars in lists | Images Key column (6 chars + arch); full key in expand |
| REG3 R5.24, R5.25 | Pointers; update-of detection opens replace | Used by column; lead "has a new image ... until you say yes" + Replace |
| REG3 R5.26 | Branch variants | State `variant` with branch note in expand |
| REG3 R5.28 | Similar images | Not shown (info only on the console image page) — left out to stay dense |
| REG4 R5.30 | Pull counts | Pulls 7 d column; pulls today in status line (live) |
| REG4 R5.31 | Layer accounting, unique bytes | Expand: "Only here"; layers table with "Images that hold it"; budgets used per kind |
| REG4 R5.33 | Overview: budgets, last 7 days, recommendations | Status line + Retention facts + lead messages |
| REG4 R5.35 | Image page: lineage, layers, pulls, machines, pointers, scan | Row expand: name, key, profile/arch/kind, state note (lineage), repositories, jobs, runners now, SBOM, vulnerabilities, layers. Pulls-per-day chart: not shown (Pulls 7 d + last pulled instead) |
| REG5 R5.40 | Delete only behind a question card | Delete in row expand -> shared Dialog naming repositories and bytes freed; locked when a runner uses it (R5.46) |
| REG6 R5.41 | Two budgets, max half free disk | Retention SettingRows with defaults 40/30 GB, error at > 90 GB |
| REG6 R5.42 | Folder, unused days, keep-old days, variant days, cleanup time | Retention + Settings SettingRows |
| REG6 R5.43, R5.44 | What crsp removes alone vs waits for yes | Retention "Next cleanup removes alone" and "Waits for your yes" |
| REG6 R5.48 | Clean up now, read-only window | Retention "Clean up now" (also in budget message); status line says "read-only, cleaning up" while it runs |
| REG6 R5.51 | Audit entry | Every action writes an audit line (`log`) |
| REG7 R5.53 to R5.56 | Replace and roll back | Row action Replace (update waiting) / Roll back (inside keep days); keep date from Keep-a-replaced-image days. The 4-step Replace wizard (Compare, Review, Replacing, Done) is not rebuilt: one press, busy, done |
| REG8 R5.59 to R5.61 | SBOM + vulnerability scan, "not scanned yet" | Scan column; Scans tab (counts by severity, table severity/id/package/fixed in/images, tools); failed scan leads with Scan again |
| REG8 R5.62 | Pinned tools | Scans fact "Tools: Syft, Trivy (pinned)" |
| REG9 R5.63 | Pull-through mirror per upstream | Mirror tab: table of upstreams with cached, hit rate, pulls, saved, on/off Switch |
| REG9 R5.64 | Mirror folder and budget | Settings SettingRows; Mirror fact "cached x of budget" |
| REG9 R5.65 | Engines pointed at the mirror | Mirror on/off SettingRow (off: engines pull upstream) |
| REG9 R5.66 | Tag re-check minutes (partly built) | Settings SettingRow "Re-check a mirrored tag after" |
| IMG1 R5.68 to R5.72 | Build truth | Images page (Setup > Shared services > Images, part B) |
| IMG3 R5.77 to R5.80 | Image profiles | Images table Profile in expand; Images page Profiles tab (part B) |

Owner asks not in the spec: "keep last N" — the spec has keep-old days and unused days instead, shown as such. "Delete a tag" as a row action — the spec puts delete behind a question card (R5.40), so Delete sits in the row expand with the shared Dialog.
