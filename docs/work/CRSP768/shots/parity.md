# CRSP768 parity: prototype (Radar, origin/LOOK145-review-1207) vs console (/pool/shared/images?tab=...)

Shots: `proto-<tab>-<w>.png`, `console-<tab>-<w>.png`, tabs images/builds/profiles/caches/mirror/retention/scans/settings, widths 1300/393/360, full page, height 900.
Both sides in Radar, dark. Data differs (prototype demo data; console = e2e mock plus my own builds/profiles/caches/hub/store rows), so only structure and words are compared, not values.
Mock artefacts, not defects: console shows a "Note: Live updates paused" banner and a Problem banner (my mock has one failed machine image); "456 h 42 min" build time (mock dates are 19 Nov, clock is 8 Dec).

## Findings that apply to every tab
- Sideways scroll (documentElement.scrollWidth > clientWidth): none, on all 24 console shots and all 24 prototype shots.
- Console errors: none besides mock 404s (GET /api/v1/github/app-health, /api/v1/events) from the shell, plus 404 GET /api/v1/repositories/7/extra-packages on the profiles tab (not in the e2e mock). No page errors.
- Same: page title "Images", tab row labels and order (Images, Builds, Profiles, Caches, Mirror, Retention, Scans, Settings), `?tab=` ids, "Needs you" Message, breadcrumb Setup > Shared services > Images.
- Different: header summary line. Proto "4 of 6 images up to date" and console "0 of 2 images up to date · 1 failed" (same pattern). Breadcrumb last item is lowercase "images" in console, "Images" in proto. Console has extra shell parts (top status line, path/command bar, key-hint footer); proto has review-app bar and footer.
- Different: at 360 and 393 the console tab row is one clipped row ("Mi" cut off, scrolls inside); the proto wraps the tabs on two rows.
- Different: Needs-you text. Proto: "<repo> has a new image <key> (Update of <old>: <files> changed). Its runners stay on <old> until you say yes." with a "Replace" button. Console: "<Profile> <key> is a newer version of an image the registry holds." with a "Review the newer image" button (placed below the banner at the bottom on 1300 as a footer bar). Console also shows a separate Problem banner "Build failed ... No good image exists yet." + "Build again" (data driven).

## Images
Same: columns Image, Key, State, Size, Pulls 7 d, Used by, Build, Scan; sortable headers; state words (current, superseded/variant vs console current, newer one found, unused N days); build cell "building, step n of 6" / "build failed"; scan cell; Replace action on the newer row.
Different: row action is "Layers" on every row in proto (plus "Replace" as a second button on the old version) and "Open" (Replace on the newer row, replacing the button) in console. Proto Image column shows the repo/profile name (linux-base, moobable/node22); console shows the profile title. Pulls cell: proto "212, last 2 min ago"; console "12, last 2026-11-18 09:00 (20 d ago)" (absolute date plus age). Scan cell: proto counts by severity ("1 high", "3 medium", "not scanned yet"); console "scanned". Proto shows 8 rows including superseded and variant states; console only what the registry list gives.

## Builds
Same: columns Image, State, Step, Time, Machine, Reason, Failure class, When; Details on every row; Build again on done rows; Sort button on narrow widths.
Different: proto reason words are raw ids (base_changed, not_in_registry); console uses words ("layers changed"). Proto Time "56s typical 7m 12s"; console "19 min" / "x, typical 20 min". Proto When "5 d ago", console absolute date plus age. Console adds a second table "Image of each machine" (State, Base, Size, Built, Rebuild now) that proto does not have on this tab. Console failed row has Build again, proto sample has no failed row.

## Profiles
Same: Profile table with Layers, Toolchains, Used by, Details.
Different: proto has Base and Labels columns; console has Kind (standard/custom) instead and no Base or Labels. Proto section "Image profile per repository" (one pane per repo, choose Let crsp decide / linux-base / ..., "Default: Let crsp decide", "Same as default", 9 repos); console section "Image for each repository" with one repository picker, "Detected: the layers in the workflows of ..." and an Extra packages text area. Toolchain words: proto "Node 22, pnpm 10"; console "go 1.24, node 26".

## Caches
Same: Caches table with Cache, Size, Entries; Wipe/Clear per row.
Different: proto leads with facts "Used 14.0 GB of 60 GB" and "cache hit rate 93%" and a "Cache budget 60 GB" setting row, then one flat table (Actions cache, pnpm store, Go build cache, Docker layers, Git mirrors, Tool cache) with columns Hits / misses, 24 h and Last eviction, action "Wipe". Console has "Shared cache" panes: facts Hit rate, Served, Used, Warm machines; "One budget" pane (50 GiB); a card per cache kind (Actions cache, Repository mirrors, Registry mirror, Package proxy) with On/Off, Entries, Size, Last hit, Wipe; "Warmth by repository" table; "Caches of each machine" table (Size, State, Entries, Machine, Last cleared, action "Clear"). Console has no hits/misses 24 h or Last eviction columns; no pnpm store, Go build cache, Docker layers or Tool cache rows (tool cache is only in the per-machine table).

## Mirror
Same: Downloads section (Actions runner packages, version, size, state, Import).
Different: proto leads with facts (Hit rate, Cached 10.6 GB of 25 GB, Saved 7 d), an On switch with "Default: on / Same as default", and an Upstream table (State, Cached, Hit rate, Pulls 7 d, Saved 7 d, per-row On/Off). Console has a "Mirror upstream images" on/off, Folder, Disk used, Settings (Upstreams comma list, Budget, Check a tag again after); no per-upstream table and no hit/saved facts. Downloads: proto one table (Download, Version, Size, State, Import); console three groups (Installers, Runner packages, Agent packages) with State, Version, From, Kept, Download now / Import a file.

## Retention
Same: standard and custom budgets, unused-image rule, keep a replaced image, "Clean up now", next cleanup.
Different: proto facts "Standard 20.1 GB of 40 GB", "Custom 16.3 GB of 30 GB", Last cleanup (with freed), Next cleanup; setting rows with "Default: ..."/"Same as default"; extra rules "Branch images, after merge" and "Branch images, unused"; panes "Next cleanup removes alone" (image/size list) and "Waits for your yes". Console: two "Disk used now" cards with Images and Shared layers, a Budgets pane, Cleanup rules pane (unused days, keep days), Folder, Next cleanup, and a Recommendations table (Frees, Decided by, Open). No Last cleanup, no branch-image rules, no "removes alone" list in console; no "Default:" rows.

## Scans
Same: severity/state facts ("Not scanned yet", "Scan failed").
Different: proto shows counts critical/high/medium/low, Tools line (Syft, Trivy pinned) and a vulnerability table (Severity, Vulnerability, Package, Fixed in, In images). Console shows only "Scanned / Not scanned yet / Scan failed" counts and a per-image table (Image, Key, Scan, Pushed, Open); no severity counts, no CVE table, no tools line.

## Settings
Different: proto "Software" facts (Distribution 3.1.2, Address, TLS, Access, Pinning, Telemetry) and setting rows: Storage folder, Cleanup day (Monday..Sunday), Cleanup time (hour/minute steppers), Mirror folder, Mirror budget, Re-check a mirrored tag, each with "Default: ... / Same as default". Console: "Where it runs" (Machine, Folder, State), Weekly cleanup, Next cleanup, "Last 7 days" (Pulls, Builds avoided, Time saved, Pulled from the internet). No Software facts, no editable cleanup day/time or mirror folder rows here, no Default / Same as default.
