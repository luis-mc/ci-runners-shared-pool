READY

# LOOK187 report (port plan P34, images and caches)

Base origin/CRSP682-integration (4bfd15e9). Branch LOOK187-images-caches.

## Built
- `screens/images/ImagesPage.tsx`: one page, no tab row. Breadcrumbs (Shared services), header, Needs you (failed builds, Build again), Images grouped by system beside Caches (Clear, ask first), four folds: Image for each repository, Cache use (CacheHub), Registry, Downloads.
- `screens/registry/RegistryPage.tsx`: Image registry page (crumbs, lead, existing RegistryTab).
- Q-S7: recommendation followed (per machine, grouped by system); no owner answer seen.
- Docs: caches spec R5.84, change note, content.md words, CHANGES entry.
- e2e: `docs/work/LOOK187-e2e.patch` (not committed under e2e/); applies to runners-images-doctor.spec.ts and registry.spec.ts, new addresses.

## Not done / for the join
- Routes `/setup/shared/images` and `/setup/shared/registry` and old page removal: P38.
- Old ImagesAndCaches, ImageDetail, BuiltImages kept (P38 deletes).
- Parity pairs (prototype vs console at 1300 and 393, presets, 16-layout smoke) not run here; needs routes and a browser.
- Draft PR call refused in this session; the session opens it.
- Mac image "built N days ago" and "Import from a folder": no backend (gap.md MISSING); not built.

## Tests
vitest screens/images, registry, dependencies: 84 pass; tsc and eslint clean; docs_check --strict 0 errors 0 warnings.
