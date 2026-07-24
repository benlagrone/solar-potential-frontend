import test from "node:test";
import assert from "node:assert/strict";

import {
  gardenIdentificationTraitFields,
  getCatalogPlant,
  getPhotoHelperPlantOptions,
  rankPlantsByObservedTraits,
  rankGardenZonesForPlant,
} from "./gardenPlantPlacement.js";

const catalog = {
  crops: [
    {
      id: "nasturtium",
      name: "Nasturtiums",
      category: "edible-flower",
      sun: {
        primary: ["part-sun"],
        secondary: ["full-sun", "part-shade"],
      },
      placement: {
        minimumAreaSquareFeet: 4,
        preferredEdge: "bed-edge",
        support: "Let it trail.",
      },
      identification: {
        traits: {
          growthHabit: "trailing-or-mounded",
          leafShape: "round-peltate",
          leafArrangement: "alternate",
          flowerShape: "five-petaled",
        },
      },
    },
    {
      id: "zinnia",
      name: "Zinnias",
      category: "flower",
      sun: {
        primary: ["full-sun"],
        secondary: ["part-sun"],
      },
      identification: {
        traits: {
          growthHabit: "upright",
          leafShape: "pointed",
          leafArrangement: "opposite",
          flowerShape: "daisy-like",
        },
      },
    },
    {
      id: "morning-glory",
      name: "Morning glories",
      category: "ornamental-vine",
      sun: {
        primary: ["full-sun"],
        secondary: ["part-sun"],
      },
      identification: {
        traits: {
          growthHabit: "twining-vine",
          leafShape: "heart-shaped",
          leafArrangement: "alternate",
          flowerShape: "funnel-shaped",
        },
      },
    },
  ],
};

const zones = [
  {
    id: "bright",
    name: "Bright bed",
    areaSquareFeet: 30,
    zonePurposeId: "production-bed",
    analysis: {
      sunClass: { id: "full-sun", label: "Full sun" },
      growingSeasonAverageSunHours: 7.2,
      confidence: { label: "Moderate" },
      parcelPlacement: { label: "Inside planning core", coreCoverageRatio: 0.9 },
    },
  },
  {
    id: "gentle",
    name: "Gentle edge",
    areaSquareFeet: 12,
    zonePurposeId: "pollinator-cutting",
    analysis: {
      sunClass: { id: "part-sun", label: "Part sun" },
      growingSeasonAverageSunHours: 4.8,
      confidence: { label: "Early" },
      parcelPlacement: { label: "Edge watch", coreCoverageRatio: 0.6 },
    },
  },
];

test("finds and sorts catalog plants", () => {
  assert.equal(getCatalogPlant(catalog, "zinnia")?.name, "Zinnias");
  assert.deepEqual(
    getPhotoHelperPlantOptions(catalog).map((crop) => crop.id),
    ["morning-glory", "nasturtium", "zinnia"],
  );
});

test("ranks a plant from multiple visible traits and explains the match", () => {
  const results = rankPlantsByObservedTraits(catalog, {
    growthHabit: "upright",
    leafShape: "pointed",
    leafArrangement: "opposite",
    flowerShape: "daisy-like",
  });

  assert.equal(results[0].crop.id, "zinnia");
  assert.equal(results[0].matchLabel, "Strong trait match");
  assert.equal(results[0].matchedTraits.length, 4);
  assert.equal(results[0].conflictingTraits.length, 0);
});

test("keeps a partial trait result explicitly tentative", () => {
  const results = rankPlantsByObservedTraits(catalog, {
    leafShape: "heart-shaped",
    leafArrangement: "alternate",
  });

  assert.equal(results[0].crop.id, "morning-glory");
  assert.equal(results[0].matchLabel, "Possible trait match");
  assert.deepEqual(
    results[0].matchedTraits.map((trait) => trait.label),
    ["Heart-shaped", "Alternating on the stem"],
  );
});

test("returns no plant ranking without observed traits", () => {
  assert.equal(gardenIdentificationTraitFields.length, 4);
  assert.deepEqual(rankPlantsByObservedTraits(catalog, {}), []);
});

test("ranks a primary light fit above a brighter secondary fit", () => {
  const results = rankGardenZonesForPlant(getCatalogPlant(catalog, "nasturtium"), zones);

  assert.equal(results[0].zoneId, "gentle");
  assert.equal(results[0].matchLabel, "Best light fit");
  assert.match(results[0].reason, /4.8 modeled growing-season sun hrs\/day/);
  assert.match(results[0].instructions.join(" "), /bed edge/);
});

test("returns no recommendations without a confirmed plant or drawn zones", () => {
  assert.deepEqual(rankGardenZonesForPlant(null, zones), []);
  assert.deepEqual(rankGardenZonesForPlant(catalog.crops[0], []), []);
});
