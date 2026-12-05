# Parity difference list

{{SUMMARY}}

Fill this in for the pull request body (owner rule for every UI task): one row for each detail that differs between the
prototype (left) and the console (right) on a pair. A task is READY only when the list is empty, or every gap is an owner
question. A pair with the status `missing` is a console page that does not exist yet: it is listed, not a failure.

| Pair | Status | Detail that differs (layout, order, words, states, busy or disabled, empty state, action) | Fix, or owner question | Prototype file and line |
| ---- | ------ | ----------------------------------------------------------------------------------------- | ---------------------- | ----------------------- |
{{ROWS}}

## Checks before READY

- [ ] Radar, every preset, 1300 and 393 px: no row left with a difference.
- [ ] Terminal (`current`) and Bulletin, default preset, 1300 and 393 px.
- [ ] 16 layouts at 1300 px, smoke.
- [ ] Each remaining gap is an owner question in the pull request body.
