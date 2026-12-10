---
id: 0009-theme-is-css
title: A Theme is a Layout plus a Colour scheme, both only CSS on the page root, with one frame for every layout
status: accepted
date: 2026-12-09
supersedes:
superseded_by:
type: explanation
---
# A Theme is a Layout plus a Colour scheme, both only CSS on the page root, with one frame for every layout

Owner decision D442, with D458 to D461 and D466 to D475 (LOOK240, LOOK258, LOOK260). Requirements: web console 4.0, 4.6 and 4.9a.

## Context and problem

Each of the ten layouts owned a React frame and some owned whole screens and pictures.
So a layout could change the words, the steps and the views of a page, and each layout had its own header, tests and CSS for the same promise.
The LOOK240 prototype mounted one frame and drew all ten looks in CSS keyed on the page root.

## Options considered

1. **Keep a frame per layout.** Pros: a layout may rearrange the page freely. Cons: ten DOMs to keep equal, drift between layouts, and layout-only pictures that other layouts cannot show.
2. **One frame, layouts as CSS on the root (the prototype).** Pros: one DOM, one set of words, one test per promise, every picture in every layout. Cons: the CSS of ten looks loads in one place; a layout cannot add DOM.

## Decision

Option 2.
A Theme is `{layout, scheme}`; both are attributes on the page root (`data-layout` and a `layout-<x>` class; `data-theme-id`, `data-theme-name`, `data-pal`) written by one function.
The console mounts one frame; a layout's CSS keys only on the root and on shared classes.
A colour scheme is free of the layout.
The layout-only pictures become views of Pool > Runs and Jobs in every layout (D458).
The default is Terminal with Terminal Dracula (D469); saved choices reset once (D461).
Layout CSS stays in per-layout chunks loaded on pick (D471).

## Consequences

- The nine other frames, the per-layout switches (`numberKeys`, `statTile`, `headerNeeds`, the Jobs flags and `screens`) and the unmounted Overview templates are deleted by the port (D467); tests move to the shared frame, never dropped.
- Design system rule UX-120 holds the promise; UX-121 and UX-122 hold the page start.
- One release carries the whole port (D460).
