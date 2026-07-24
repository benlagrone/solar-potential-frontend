function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum);
}

export const gardenIdentificationTraitFields = [
  {
    id: "growthHabit",
    label: "Growth habit",
    options: [
      { value: "upright", label: "Upright stem" },
      { value: "trailing-or-mounded", label: "Trailing or mounded" },
      { value: "twining-vine", label: "Twining vine" },
      { value: "climbing-or-trailing", label: "Climbing or trailing" },
    ],
  },
  {
    id: "leafShape",
    label: "Leaf shape",
    options: [
      { value: "pointed", label: "Pointed or lance-shaped" },
      { value: "round-peltate", label: "Round, stalk near center" },
      { value: "heart-shaped", label: "Heart-shaped" },
      { value: "broad-lobed", label: "Broad and lobed" },
    ],
  },
  {
    id: "leafArrangement",
    label: "Leaf arrangement",
    options: [
      { value: "opposite", label: "Opposite pairs" },
      { value: "alternate", label: "Alternating on the stem" },
    ],
  },
  {
    id: "flowerShape",
    label: "Flower shape",
    options: [
      { value: "daisy-like", label: "Daisy-like head" },
      { value: "five-petaled", label: "Five separate petals" },
      { value: "funnel-shaped", label: "Funnel or trumpet" },
      { value: "yellow-five-petaled", label: "Small yellow, five-petaled" },
      { value: "none-visible", label: "No flower visible" },
    ],
  },
];

const identificationTraitLabels = new Map(
  gardenIdentificationTraitFields.flatMap((field) =>
    field.options.map((option) => [`${field.id}:${option.value}`, option.label]),
  ),
);

function normalizeTraitValues(value) {
  if (Array.isArray(value)) {
    return value;
  }

  return value ? [value] : [];
}

function getIdentificationMatchLabel(matches, conflicts, selectedCount) {
  if (selectedCount >= 3 && matches === selectedCount && conflicts === 0) {
    return "Strong trait match";
  }

  if (matches >= 2 && matches > conflicts) {
    return "Possible trait match";
  }

  return "Early clue";
}

function getSunFit(crop, sunClassId) {
  if (crop?.sun?.primary?.includes(sunClassId)) {
    return "primary";
  }

  if (crop?.sun?.secondary?.includes(sunClassId)) {
    return "secondary";
  }

  return "poor";
}

function getConfidenceScore(confidenceLabel) {
  if (confidenceLabel === "Moderate") {
    return 8;
  }

  if (confidenceLabel === "Early") {
    return 4;
  }

  return 0;
}

function getPurposeScore(crop, zonePurposeId) {
  if (
    ["flower", "edible-flower", "ornamental-vine"].includes(crop?.category) &&
    zonePurposeId === "pollinator-cutting"
  ) {
    return 7;
  }

  if (
    ["fruiting", "vegetable", "root", "leafy"].includes(crop?.category) &&
    zonePurposeId === "production-bed"
  ) {
    return 5;
  }

  if (crop?.lifecycle === "perennial" && zonePurposeId === "perennial-border") {
    return 6;
  }

  return 0;
}

function buildZoneReason(crop, zone, sunFit) {
  const sunLabel = zone.analysis?.sunClass?.label?.toLowerCase() || "unclassified light";
  const sunHours = Number(zone.analysis?.growingSeasonAverageSunHours || 0);
  const sitingLabel = zone.analysis?.parcelPlacement?.label?.toLowerCase();
  const parts = [];

  if (sunFit === "primary") {
    parts.push(`${sunLabel} is a primary light fit`);
  } else if (sunFit === "secondary") {
    parts.push(`${sunLabel} is workable, though not the plant's strongest light fit`);
  } else {
    parts.push(`${sunLabel} is outside the cataloged light fit`);
  }

  if (sunHours) {
    parts.push(`about ${sunHours.toFixed(1)} modeled growing-season sun hrs/day`);
  }

  if (sitingLabel) {
    parts.push(sitingLabel);
  }

  const minimumArea = Number(crop?.placement?.minimumAreaSquareFeet || 0);
  if (minimumArea && Number(zone.areaSquareFeet || 0) < minimumArea) {
    parts.push(`smaller than the suggested ${minimumArea} sq ft footprint`);
  }

  return `${parts.join(" · ")}.`;
}

function buildPlacementInstruction(crop) {
  const placement = crop?.placement || {};
  const instructions = [];

  if (placement.preferredEdge === "north-edge") {
    instructions.push("Put the support on the north edge so the vine does not shade shorter plants.");
  } else if (placement.preferredEdge === "bed-edge") {
    instructions.push("Use a bed edge where trailing growth can spill without covering neighboring starts.");
  } else if (placement.preferredEdge === "open-center") {
    instructions.push("Use an open pocket with airflow rather than crowding it under taller plants.");
  }

  if (placement.support) {
    instructions.push(placement.support);
  }

  return instructions;
}

export function getCatalogPlant(catalogPayload, cropId) {
  return (catalogPayload?.crops || []).find((crop) => crop.id === cropId) || null;
}

export function getPhotoHelperPlantOptions(catalogPayload) {
  return [...(catalogPayload?.crops || [])].sort((left, right) =>
    left.name.localeCompare(right.name),
  );
}

export function rankPlantsByObservedTraits(catalogPayload, observedTraits) {
  const selectedTraits = gardenIdentificationTraitFields
    .map((field) => [field.id, observedTraits?.[field.id]])
    .filter(([, value]) => Boolean(value));

  if (!selectedTraits.length) {
    return [];
  }

  return (catalogPayload?.crops || [])
    .flatMap((crop) => {
      const catalogTraits = crop.identification?.traits;
      if (!catalogTraits) {
        return [];
      }

      const matchedTraits = [];
      const conflictingTraits = [];
      selectedTraits.forEach(([traitId, observedValue]) => {
        const expectedValues = normalizeTraitValues(catalogTraits[traitId]);
        if (!expectedValues.length) {
          return;
        }

        const trait = {
          id: traitId,
          observedValue,
          label:
            identificationTraitLabels.get(`${traitId}:${observedValue}`) || observedValue,
        };
        if (expectedValues.includes(observedValue)) {
          matchedTraits.push(trait);
        } else {
          conflictingTraits.push(trait);
        }
      });

      if (!matchedTraits.length) {
        return [];
      }

      const score = matchedTraits.length * 25 - conflictingTraits.length * 10;
      return [
        {
          crop,
          score,
          matchedTraits,
          conflictingTraits,
          selectedCount: selectedTraits.length,
          matchLabel: getIdentificationMatchLabel(
            matchedTraits.length,
            conflictingTraits.length,
            selectedTraits.length,
          ),
        },
      ];
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        right.matchedTraits.length - left.matchedTraits.length ||
        left.crop.name.localeCompare(right.crop.name),
    );
}

export function rankGardenZonesForPlant(crop, zones) {
  if (!crop || !Array.isArray(zones) || !zones.length) {
    return [];
  }

  return zones
    .map((zone) => {
      const sunFit = getSunFit(crop, zone.analysis?.sunClass?.id);
      const minimumArea = Number(crop?.placement?.minimumAreaSquareFeet || 0);
      const area = Number(zone.areaSquareFeet || 0);
      const coreCoverage = clamp(
        Number(zone.analysis?.parcelPlacement?.coreCoverageRatio || 0),
        0,
        1,
      );
      const areaScore =
        minimumArea > 0 ? clamp(area / minimumArea, 0, 1) * 8 : clamp(area / 30, 0, 1) * 5;
      const score =
        (sunFit === "primary" ? 60 : sunFit === "secondary" ? 36 : 4) +
        coreCoverage * 14 +
        areaScore +
        getConfidenceScore(zone.analysis?.confidence?.label) +
        getPurposeScore(crop, zone.zonePurposeId);

      return {
        zoneId: zone.id,
        zoneName: zone.name,
        score: Math.round(score),
        sunFit,
        matchLabel:
          sunFit === "primary" ? "Best light fit" : sunFit === "secondary" ? "Workable light" : "Poor light fit",
        reason: buildZoneReason(crop, zone, sunFit),
        instructions: buildPlacementInstruction(crop),
      };
    })
    .sort((left, right) => right.score - left.score || left.zoneName.localeCompare(right.zoneName));
}
