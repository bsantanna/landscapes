# Hybrid camera presets

| ID | Purpose | Composition |
| --- | --- | --- |
| `hero` | Ground-level establishing shot | Natural eye height, near detail, subject in the middle distance, horizon with atmospheric falloff |
| `detail` | Eye-level material and scale check | Close foreground, readable surface texture, no empty foreground |
| `wide` | Elevated landscape composition | Broad landform and sky relationship while retaining near/middle/far detail |
| `away` | Reverse-light and shadow check | Look away from the sun; verify coherent shadows and fill light |
| `motion` | Optional animation check | Stable framing with visible motion at 0.25× time scale |

Each preset defines `position`, `target`, and `fov`. Place ground-level cameras relative to terrain height, not an arbitrary absolute altitude. Use `setTimeScale` only when the project's animation loop honors it.

The generated valley registers all five presets. Custom projects should register only the views needed for the brief, using strict IDs from the approved set or another validated slug.
