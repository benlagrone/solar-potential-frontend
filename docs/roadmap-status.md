# Solar Buddy Roadmap Status Mirror

Updated: July 24, 2026

This file mirrors the shipped Garden Buddy status from the shared workspace roadmap so the
release status is versioned with the canonical frontend repository.

## Release 5 / v0.6.0: Garden Buddy Beta

Status:

- in progress

Already shipped in this release:

- saved plans tied to a property
- better property layers through first-pass building footprint and terrain context
- plant guidance tied to saved exposure classes and climate context
- recent saved-plan reopening from the shared property library
- persisted zone-aware crop catalog and frost-window planting windows tied to the active property climate snapshot
- yard-scale map framing and clearer bed-scale drawing behavior so smaller properties can be mapped as real garden plans instead of neighborhood slices
- plant photo helper with local photo previews, structured trait matching, best-zone ranking, and saved plant observations on the property record

Still open in this release:

- better property layers where available, such as parcel, canopy, or stronger elevation context
- stronger visualization of sun exposure across zones
- use better building, terrain, and canopy context to improve zone scoring and identify more plausible plantable ground
- deepen layout recommendations, exports, reminders, and season-to-season planning depth beyond the current first-pass plant placement helper
- optional premium shade-data path for higher-value properties or reports
