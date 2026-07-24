# Solar Buddy Frontend Roadmap

Last updated: July 24, 2026

This repository is the canonical frontend for the Solar Buddy product family. The
workspace-level roadmap at `/Users/benjaminlagrone/Documents/projects/solar-potential/ROADMAP.md`
is not inside a publishable git repository, so shipped frontend feature status is
recorded here for the GitHub-published frontend repo.

## Current Release Line

### Release 5 / v0.6.0: Garden Buddy Beta

Status:

- in progress

Recently shipped:

- `Garden Buddy plant photo placement helper`: published
  - Frontend commit: `e6dc696` (`Add Garden Buddy plant photo placement helper`)
  - Backend support commit: `085f9ce` (`Persist Garden Buddy plant observations`)
  - User status: available in code on `origin/master`
  - Product status: first-pass plant photo/trait helper with local photo previews, tentative or confirmed catalog candidate selection, zone ranking from existing light/siting/area analysis, and saved plant observations on the property record

Still open:

- connect a real plant-identification service or local model when privacy and accuracy expectations are defined
- add export/share surfaces for saved garden observations
- deepen season-to-season planning and reminder workflows
- continue improving parcel, canopy, and regional sun-model data before treating placement as high-confidence

## Related Feature Tracks

### Space Weather

Status:

- published

Recently shipped:

- `Space Weather live + history surface`: published
  - Frontend commit: `92974c1` (`Add space weather history filters`)
  - Backend support commit: `d7ab865` (`Ship parcel roof sizing and space weather history filters`)
  - User status: available in code on `origin/master`
  - Product status: dedicated `Space Weather` page with live `Now` and bounded `History` modes, manual refresh and polling, NOAA OVATION aurora reach, `D-RAP` and `GloTEC` local relevance cards, and `7`/`30`/`90` day flare or geomagnetic event filtering for the selected property

Still open:

- tighten `watch` and `alert` explanations so false positives are easier to defend
- deepen `/api/surface-irradiance` with building, terrain, and later canopy-aware obstruction context
- decide whether repeated history queries should persist in SQLite instead of remaining cache-only
- keep sponsor routing and outbound alerts out of scope until engagement and false-positive rates are measured

### Release Management

Status:

- published in repo roadmap policy
- not yet enforced by build, image-tag, or runtime metadata automation

Shipped policy:

- every development commit should use `MAJOR.MINOR.PATCH-dev.N`
- every stable release should drop the prerelease suffix, such as `0.6.0-dev.5` to `0.6.0`
- current roadmap releases stay on the `0.x` line until the shared property workflow is stable enough to justify `1.0.0`

Still open:

- apply the same semver string consistently to release notes, image tags, and any user-visible runtime version surface

### Shared Property Intelligence

Status:

- in progress

Shipped foundation:

- shared property context loads across Solar Buddy, Garden Buddy, and Space Weather map surfaces
- Garden Buddy uses cloud-adjusted sunlight, mapped canopy/building context, terrain cues, and garden patch geometry for zone sunlight classes
- Solar Buddy uses roof geometry, matched footprint context, terrain/canopy/building losses, and PVWatts/NASA fallback production modeling

Next development step:

- feed `parcel_intelligence.primary_structure_confidence_score` into Solar Buddy estimate confidence and user-facing estimate explanation
