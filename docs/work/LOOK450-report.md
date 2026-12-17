# LOOK450 report

Motion setting (D793, prototype LOOK415). Status: code, tests, docs done; branch gate running.

- [x] motion module `packages/ui/src/motion.ts` (+ useReducedMotion, setMotion, useMotionChoice), exported from the ui index
- [x] 28 CSS blocks `prefers-reduced-motion` -> `:root[data-motion='off']` (components, tokens, layouts, pickers); apps/web kit.css left (not the console, never sets data-motion)
- [x] matchMedia callers (Live.tsx, OrbitMotion.tsx) -> useReducedMotion
- [x] Motion row in Look > Display, wired in Settings.tsx
- [x] design-system next-version content/components/CHANGES; UX-106 unchanged (same as snapshot); feature spec + change note
- [x] tests updated and added; e2e ux-caret.spec.ts updated
