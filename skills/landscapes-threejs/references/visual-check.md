# Visual check

The checker produces a fresh run directory containing raw shots, `contact-sheet.png`, `report.json`, and `report.md`. JSON retains raw diagnostics; Markdown escapes browser-derived text.

## Automatic signals

- Missing canvas or page errors are must-fix items.
- Nearly flat frames and low contrast need inspection.
- Missing reference images produce a warning.
- Console errors and failed requests are recorded for investigation.

Numbers do not prove realism. Open the contact sheet and compare each view with its closest reference.

## Manual review

Check for:

- Flat light, grey shadows, or contradictory sun directions
- Clipped whites, crushed blacks, or excessive bloom
- Plastic water, repeating materials, or floating props
- Uniform vegetation color or obvious placement grids
- Empty foregrounds, excessive camera height, or weak scale contrast
- Frozen or sliding motion at 0.25× time scale

Write down the largest observable difference, fix it, and capture again. Limit yourself to two fix rounds per system. If the result still fails, change technique rather than continuing the same loop.
