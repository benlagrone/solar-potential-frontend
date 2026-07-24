import { apiBaseUrl, demoMode } from "./config.js";

const demoPropertyRecords = new Map();
const MONTH_DAY_COUNTS = {
  "01": 31,
  "02": 28,
  "03": 31,
  "04": 30,
  "05": 31,
  "06": 30,
  "07": 31,
  "08": 31,
  "09": 30,
  "10": 31,
  "11": 30,
  "12": 31,
};
const ROOF_COVERAGE_FACTOR = 0.565;

function getDeviceType() {
  const userAgent = navigator.userAgent.toLowerCase();

  if (/tablet|ipad/.test(userAgent)) {
    return "tablet";
  }

  if (/mobi|android/.test(userAgent)) {
    return "mobile";
  }

  return "desktop";
}

function getBrowserData() {
  return {
    userAgent: navigator.userAgent,
    screenResolution: `${window.screen.width}x${window.screen.height}`,
    languagePreference: navigator.language,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    referrerUrl: document.referrer,
    deviceType: getDeviceType(),
  };
}

async function request(path, payload) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.detail || "Request failed");
  }

  return data;
}

function buildAddressLabel(address) {
  return `${address.street}, ${address.city}, ${address.state} ${address.zip}, ${address.country}`;
}

function normalizeAddressPart(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function buildAddressLookupKey(address) {
  return ["street", "city", "state", "zip", "country"]
    .map((field) => normalizeAddressPart(address?.[field]))
    .join("|");
}

function getDemoRadiation(address) {
  const seed = `${address.street}|${address.city}|${address.state}|${address.zip}`
    .split("")
    .reduce((total, character) => total + character.charCodeAt(0), 0);

  return 4.2 + (seed % 16) / 10;
}

function buildMonthlyProfile(baseRadiation) {
  const multipliers = {
    "01": 0.67,
    "02": 0.76,
    "03": 0.91,
    "04": 1.02,
    "05": 1.12,
    "06": 1.18,
    "07": 1.19,
    "08": 1.11,
    "09": 0.98,
    "10": 0.86,
    "11": 0.71,
    "12": 0.63,
  };

  return Object.fromEntries(
    Object.entries(multipliers).map(([month, factor]) => [
      month,
      Number((baseRadiation * factor).toFixed(2)),
    ]),
  );
}

function createClientGuid() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `property-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function rememberDemoPropertyRecord(record) {
  if (!record?.guid) {
    return record;
  }

  demoPropertyRecords.delete(record.guid);
  demoPropertyRecords.set(record.guid, record);
  return record;
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function buildEstimatedHardinessLabel(averageAnnualExtremeMinF) {
  const bandIndex = Math.floor((Number(averageAnnualExtremeMinF || 0) + 60) / 5);
  const clampedIndex = clamp(bandIndex, 0, 25);
  const zoneNumber = Math.floor(clampedIndex / 2) + 1;
  const subzone = clampedIndex % 2 === 0 ? "a" : "b";
  const lowerBound = -60 + clampedIndex * 5;
  const upperBound = lowerBound + 5;

  return {
    label: `${zoneNumber}${subzone}`,
    range_f:
      clampedIndex === 0 && averageAnnualExtremeMinF < -60
        ? "Below -60°F"
        : clampedIndex === 25 && averageAnnualExtremeMinF >= 65
          ? "65°F and warmer"
          : `${lowerBound} to ${upperBound}°F`,
  };
}

function normalizePanelEfficiency(panelEfficiency) {
  return clamp(Number(panelEfficiency || 0.2), 0.15, 0.27);
}

function getRoofPlanes(roofSelection) {
  if (!roofSelection) {
    return [];
  }

  if (Array.isArray(roofSelection.planes) && roofSelection.planes.length) {
    return roofSelection.planes;
  }

  if (roofSelection.geometry) {
    return [roofSelection];
  }

  return [];
}

function calculateRoofBackedSystemSize(roofSelection, panelEfficiency) {
  if (!roofSelection) {
    return null;
  }

  const roofPlanes = getRoofPlanes(roofSelection);
  const usableAreaSquareMeters =
    roofPlanes.reduce((total, plane) => total + Number(plane.usableAreaSquareMeters || 0), 0) ||
    Number(roofSelection.usableAreaSquareMeters || roofSelection.areaSquareMeters || 0);

  if (usableAreaSquareMeters) {
    const systemSizeKw =
      usableAreaSquareMeters *
      normalizePanelEfficiency(panelEfficiency) *
      ROOF_COVERAGE_FACTOR;

    return Number(clamp(systemSizeKw, 1.5, 18).toFixed(2));
  }

  if (roofSelection.recommendedKw == null) {
    return null;
  }

  return Number(Number(roofSelection.recommendedKw).toFixed(2));
}

function resolveTemperatureFactor(avgAllSkyRadiation) {
  if (avgAllSkyRadiation >= 5.75) {
    return 0.9;
  }

  if (avgAllSkyRadiation >= 4.75) {
    return 0.92;
  }

  if (avgAllSkyRadiation >= 3.75) {
    return 0.94;
  }

  return 0.96;
}

function demoAspectToAzimuth(aspect) {
  const normalized = String(aspect || "").toLowerCase();

  if (normalized.includes("east")) {
    return 90;
  }

  if (normalized.includes("west")) {
    return 270;
  }

  if (normalized.includes("north")) {
    return 0;
  }

  return 180;
}

function normalizeAzimuth(value) {
  const normalized = Number(value) % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

function angularDistanceDegrees(left, right) {
  const difference = Math.abs(normalizeAzimuth(left) - normalizeAzimuth(right));
  return Math.min(difference, 360 - difference);
}

function roofFaceOrientationFactor(azimuth) {
  const difference = angularDistanceDegrees(azimuth, 180);
  return Number((0.82 + 0.18 * ((180 - difference) / 180)).toFixed(3));
}

function calculateRoofCapacityBackedSystemSize(propertyContext, panelEfficiency) {
  const roofCapacityContext = propertyContext?.roof_capacity_context;
  if (!roofCapacityContext?.available) {
    return null;
  }

  const usableRoofAreaSquareMeters = Number(
    roofCapacityContext.usable_roof_area_square_meters || 0,
  );
  if (usableRoofAreaSquareMeters > 0) {
    return Number(
      clamp(usableRoofAreaSquareMeters * normalizePanelEfficiency(panelEfficiency), 1.5, 18).toFixed(
        2,
      ),
    );
  }

  if (roofCapacityContext.recommended_system_size_kw == null) {
    return null;
  }

  return Number(Number(roofCapacityContext.recommended_system_size_kw).toFixed(2));
}

function buildDemoProductionModel({
  systemSizeKw,
  monthlyAllSky,
  avgAllSkyRadiation,
  panelEfficiency,
  electricityRate,
  roofSelection,
  propertyContext,
  sizingSource,
}) {
  const normalizedPanelEfficiency = normalizePanelEfficiency(panelEfficiency);
  const siteContextAvailable = Boolean(propertyContext);
  const roofCapacityContext = propertyContext?.roof_capacity_context || null;
  const roofPlanes = getRoofPlanes(roofSelection);
  const roofPlaneLayoutActive =
    sizingSource === "roof-geometry" &&
    roofPlanes.length > 0 &&
    (roofPlanes.length > 1 || roofPlanes.some((plane) => Number(plane.setbackAreaSquareFeet || 0) > 0));
  const obstructionRisk =
    propertyContext?.shade_context?.obstruction_risk ||
    propertyContext?.building_context?.obstruction_risk ||
    "low";
  const siteLossFactor = siteContextAvailable
    ? obstructionRisk === "high"
      ? 0.92
      : obstructionRisk === "moderate"
        ? 0.95
        : 0.98
    : 1;
  const terrainAspect = propertyContext?.terrain_context?.dominant_aspect;
  const terrainSlope = Number(propertyContext?.terrain_context?.slope_percent || 0);
  const preferredAzimuth = demoAspectToAzimuth(terrainAspect);
  let assumedAzimuth = roofSelection ? 180 : preferredAzimuth;
  if (
    !roofSelection &&
    roofCapacityContext?.available &&
    roofCapacityContext.dominant_edge_bearing != null
  ) {
    const candidateA = normalizeAzimuth(Number(roofCapacityContext.dominant_edge_bearing) + 90);
    const candidateB = normalizeAzimuth(Number(roofCapacityContext.dominant_edge_bearing) - 90);
    assumedAzimuth =
      angularDistanceDegrees(candidateA, preferredAzimuth) <=
      angularDistanceDegrees(candidateB, preferredAzimuth)
        ? candidateA
        : candidateB;
  }
  const assumedTilt = Number(clamp(30 + Math.min(terrainSlope * 0.35, 5.5), 8, 45).toFixed(1));
  const modelId =
    sizingSource === "roof-geometry"
      ? "roof-backed-monthly-v2"
      : sizingSource === "roof-footprint"
        ? "parcel-roof-monthly-v1"
      : sizingSource === "address-context"
        ? "address-context-monthly-v1"
        : "manual-screening-monthly-v1";
  const modelLabel =
    sizingSource === "roof-geometry"
      ? "Roof-backed monthly model"
      : sizingSource === "roof-footprint"
        ? "Parcel roof monthly model"
      : sizingSource === "address-context"
        ? "Address-context monthly model"
        : "Manual screening monthly model";
  const modelDescription =
    sizingSource === "roof-geometry"
      ? roofPlaneLayoutActive
        ? "Uses month-by-month solar resource data, roof-plane DC sizing, per-plane facing assumptions, and first-pass site-context losses."
        : "Uses month-by-month solar resource data, roof-backed DC sizing, inferred roof-facing assumptions, and first-pass site-context losses."
      : sizingSource === "roof-footprint"
        ? "Uses month-by-month solar resource data, a matched building footprint to infer usable roof capacity, footprint-derived roof-facing assumptions, and first-pass site-context losses."
        : sizingSource === "address-context"
          ? "Uses month-by-month solar resource data, address-level orientation and site-context assumptions, and the current system-size input until a roof polygon is drawn."
          : "Uses month-by-month solar resource data, the current manual system-size input, and generic orientation and site-loss fallbacks until property context is saved.";
  const lossFactors = {
    inverter: 0.96,
    electrical: 0.98,
    soiling: 0.97,
    availability: 0.99,
    temperature: resolveTemperatureFactor(avgAllSkyRadiation),
    layout: roofPlaneLayoutActive ? 0.97 : roofSelection ? 0.96 : sizingSource === "roof-footprint" ? 0.93 : siteContextAvailable ? 0.92 : 0.9,
    site_context: siteLossFactor,
  };
  if (roofPlaneLayoutActive) {
    const orientationMixFactor = Number(
      (
        roofPlanes.reduce((total, plane) => {
          const planeWeight = Number(plane.usableAreaSquareMeters || plane.areaSquareMeters || 0) || 1;
          const assumedAzimuth = Number(plane.assumedAzimuth || 180);
          return total + roofFaceOrientationFactor(assumedAzimuth) * planeWeight;
        }, 0) /
        (roofPlanes.reduce(
          (total, plane) => total + (Number(plane.usableAreaSquareMeters || plane.areaSquareMeters || 0) || 1),
          0,
        ) || 1)
      ).toFixed(3),
    );
    lossFactors.orientation_mix = orientationMixFactor;
  }
  let performanceRatio = Number(
    Object.values(lossFactors)
      .reduce((total, factor) => total * factor, 1)
      .toFixed(3),
  );
  let monthlyProduction = {};
  if (roofPlaneLayoutActive) {
    const staticPerformanceRatio =
      lossFactors.inverter *
      lossFactors.electrical *
      lossFactors.soiling *
      lossFactors.availability *
      lossFactors.temperature *
      lossFactors.layout;
    const rawPlaneSystemSizes = roofPlanes.map(
      (plane) =>
        Number(plane.usableAreaSquareMeters || plane.areaSquareMeters || 0) *
        normalizedPanelEfficiency *
        ROOF_COVERAGE_FACTOR,
    );
    const rawTotalKw = rawPlaneSystemSizes.reduce((total, value) => total + value, 0);
    const scalingFactor = rawTotalKw > 0 ? systemSizeKw / rawTotalKw : 1;
    let weightedPlanePerformance = 0;
    monthlyProduction = Object.fromEntries(
      Object.entries(monthlyAllSky).map(([month, radiation]) => {
        const monthlyOutput = roofPlanes.reduce((total, plane, index) => {
          const planeSystemSizeKw = rawPlaneSystemSizes[index] * scalingFactor;
          const planePerformanceRatio =
            staticPerformanceRatio *
            siteLossFactor *
            roofFaceOrientationFactor(Number(plane.assumedAzimuth || 180));
          weightedPlanePerformance += planePerformanceRatio * planeSystemSizeKw;
          return (
            total +
            Number(radiation || 0) *
              planeSystemSizeKw *
              planePerformanceRatio *
              (MONTH_DAY_COUNTS[month] || 30)
          );
        }, 0);

        return [month, Number(monthlyOutput.toFixed(1))];
      }),
    );
    performanceRatio = Number(
      (
        weightedPlanePerformance / ((systemSizeKw || 1) * Math.max(Object.keys(monthlyAllSky).length, 1))
      ).toFixed(3),
    );
  } else {
    monthlyProduction = Object.fromEntries(
      Object.entries(monthlyAllSky).map(([month, radiation]) => {
        const monthlyOutput =
          Number(radiation || 0) * systemSizeKw * performanceRatio * (MONTH_DAY_COUNTS[month] || 30);
        return [month, Number(monthlyOutput.toFixed(1))];
      }),
    );
  }
  const monthlySavings = Object.fromEntries(
    Object.entries(monthlyProduction).map(([month, production]) => [
      month,
      Number((production * electricityRate).toFixed(2)),
    ]),
  );
  const annualProduction = Number(
    Object.values(monthlyProduction)
      .reduce((total, value) => total + value, 0)
      .toFixed(2),
  );
  const dailyProduction = Number((annualProduction / 365).toFixed(2));
  const specificYield = systemSizeKw ? Number((annualProduction / systemSizeKw).toFixed(2)) : 0;
  const capacityFactor = systemSizeKw
    ? Number((annualProduction / (systemSizeKw * 24 * 365)).toFixed(4))
    : 0;
  const [peakMonth, peakValue] =
    Object.entries(monthlyProduction).sort((left, right) => right[1] - left[1])[0] || [];
  const [lowestMonth, lowestValue] =
    Object.entries(monthlyProduction).sort((left, right) => left[1] - right[1])[0] || [];

  return {
    id: modelId,
    label: modelLabel,
    description: modelDescription,
    estimate_mode:
      sizingSource === "roof-geometry"
        ? "roof-backed"
        : sizingSource === "roof-footprint"
          ? "parcel-roof-estimate"
        : sizingSource === "address-context"
          ? "address-context"
          : "manual-screening",
    sizing_source: sizingSource,
    roof_coverage_factor: ROOF_COVERAGE_FACTOR,
    effective_panel_efficiency: normalizedPanelEfficiency,
    performance_ratio: performanceRatio,
    loss_factors: lossFactors,
    assumed_tilt: assumedTilt,
    assumed_azimuth: assumedAzimuth,
    tilt_source: siteContextAvailable
      ? "latitude baseline nudged by local terrain aspect"
      : "latitude fallback",
    azimuth_source: roofSelection
      ? "roof polygon dominant edge with solar-facing side selection"
      : roofCapacityContext?.available && roofCapacityContext.dominant_edge_bearing != null
        ? "matched building footprint dominant edge with terrain-aware side selection"
      : siteContextAvailable
        ? "terrain-aware fallback"
        : "south-facing fallback",
    site_context_available: siteContextAvailable,
    site_context_summary: propertyContext?.summary || null,
    site_context_label: propertyContext?.match_envelope?.label || null,
    site_context_source: propertyContext?.match_envelope?.source || null,
    obstruction_risk: obstructionRisk,
    canopy_count: propertyContext?.canopy_context?.canopy_count ?? null,
    nearest_canopy_distance_m: propertyContext?.canopy_context?.nearest_canopy?.distance_m ?? null,
    terrain_class: propertyContext?.terrain_context?.terrain_class || null,
    terrain_aspect: terrainAspect || null,
    terrain_bias: propertyContext?.shade_context?.terrain_bias || null,
    building_pressure_score: propertyContext?.shade_context?.building_pressure_score ?? null,
    canopy_pressure_score: propertyContext?.shade_context?.canopy_pressure_score ?? null,
    roof_capacity_available: Boolean(roofCapacityContext?.available),
    roof_capacity_confidence: roofCapacityContext?.confidence || null,
    estimated_roof_area_square_feet: roofCapacityContext?.usable_roof_area_square_feet ?? null,
    estimated_roof_area_square_meters: roofCapacityContext?.usable_roof_area_square_meters ?? null,
    modeled_site_losses_percent: Number(((1 - siteLossFactor) * 100).toFixed(1)),
    roof_plane_count: roofPlanes.length || (roofSelection ? 1 : 0),
    gross_roof_area_square_feet: roofSelection?.areaSquareFeet ?? null,
    gross_roof_area_square_meters: roofSelection?.areaSquareMeters ?? null,
    usable_roof_area_square_feet:
      roofSelection?.usableAreaSquareFeet ?? roofSelection?.areaSquareFeet ?? null,
    usable_roof_area_square_meters:
      roofSelection?.usableAreaSquareMeters ?? roofSelection?.areaSquareMeters ?? null,
    setback_area_square_feet: roofSelection?.setbackAreaSquareFeet ?? 0,
    setback_area_square_meters: roofSelection?.setbackAreaSquareMeters ?? 0,
    roof_planes: roofPlanes,
    monthly_production: monthlyProduction,
    monthly_savings: monthlySavings,
    annual_production: annualProduction,
    daily_production: dailyProduction,
    specific_yield: specificYield,
    capacity_factor: capacityFactor,
    peak_month: {
      month: peakMonth || null,
      value: peakValue ?? 0,
    },
    lowest_month: {
      month: lowestMonth || null,
      value: lowestValue ?? 0,
    },
  };
}

function buildDemoSolarAssumptions({
  systemSizeKw,
  sizingSource,
  roofSelection,
  panel_efficiency,
  electricity_rate,
  rate_assumption_source,
  installation_cost_per_watt,
  productionModel,
}) {
  const normalizedPanelEfficiency = normalizePanelEfficiency(panel_efficiency);
  const roofPlaneCount = Number(productionModel?.roof_plane_count || getRoofPlanes(roofSelection).length || 0);
  const usableRoofAreaSquareFeet = Number(
    productionModel?.usable_roof_area_square_feet ??
      roofSelection?.usableAreaSquareFeet ??
      roofSelection?.areaSquareFeet ??
      0,
  );
  const grossRoofAreaSquareFeet = Number(
    roofSelection?.areaSquareFeet ?? productionModel?.gross_roof_area_square_feet ?? 0,
  );

  return [
    sizingSource === "roof-geometry" && roofSelection
      ? `System size uses ${roofPlaneCount || 1} saved roof plane${roofPlaneCount === 1 ? "" : "s"}: ${systemSizeKw.toFixed(1)} kW from ${Math.round(
          usableRoofAreaSquareFeet,
        ).toLocaleString()} usable sq ft${usableRoofAreaSquareFeet < grossRoofAreaSquareFeet ? ` inside ${Math.round(
          grossRoofAreaSquareFeet,
        ).toLocaleString()} gross drawn sq ft` : ""}, ${(normalizedPanelEfficiency * 100).toFixed(0)}% panel efficiency, and a ${(
          ROOF_COVERAGE_FACTOR * 100
        ).toFixed(0)}% roof coverage allowance.`
      : sizingSource === "roof-footprint"
        ? `Parcel roof estimate uses a matched building footprint with about ${Math.round(
            productionModel?.estimated_roof_area_square_feet || 0,
          ).toLocaleString()} sq ft of inferred usable roof area, ${(normalizedPanelEfficiency * 100).toFixed(
            0,
          )}% panel efficiency, and a ${(ROOF_COVERAGE_FACTOR * 100).toFixed(
            0,
          )}% usable-roof allowance.`
      : sizingSource === "address-context"
        ? `Address-only estimate uses a ${systemSizeKw.toFixed(1)} kW system size input while saved property context refines orientation and site-loss assumptions. Roof area and roof capacity are still not measured until a roof polygon is drawn.`
        : `System size uses a manual input of ${systemSizeKw.toFixed(1)} kW.`,
    `Monthly production uses month-by-month solar irradiance with an estimated ${(
      (productionModel?.performance_ratio || 0) * 100
    ).toFixed(0)}% performance ratio.`,
    `Panel efficiency is assumed at ${(normalizedPanelEfficiency * 100).toFixed(0)}%.`,
    `Electricity rate is assumed at $${electricity_rate.toFixed(2)}/kWh from ${rate_assumption_source}.`,
    `Installed cost is assumed at $${installation_cost_per_watt.toFixed(2)}/W.`,
    "Solar resource data source is demo with high quality.",
    productionModel?.site_context_available
      ? `Nearby building, vegetation, and terrain context contribute about ${(
          productionModel.modeled_site_losses_percent || 0
        ).toFixed(1)}% extra modeled site losses in this planning pass.`
      : "Site-context losses still use a generic fallback because no saved property context is available yet.",
    "Utility tariff detail, parcel-certified roof pitch, and roof obstructions are not fully modeled yet.",
    "This is a stronger planning model, but it is still not an installer quote or permit-ready design.",
  ];
}

function buildDemoSolarConfidence({ matchQuality, sizingSource, roofSelection, productionModel }) {
  let score = 38;
  const factors = [];
  const roofPlaneCount = Number(productionModel?.roof_plane_count || getRoofPlanes(roofSelection).length || 0);

  if (sizingSource === "roof-geometry" && roofSelection) {
    score += 22;
    factors.push("System size is derived from the saved roof geometry and panel efficiency.");
    if (roofPlaneCount > 1) {
      score += 4;
      factors.push("Multiple roof planes are modeled separately instead of one blended roof bucket.");
    }
    if (Number(productionModel?.setback_area_square_feet || 0) > 0) {
      score += 2;
      factors.push("Roof setbacks reduce usable area before sizing and monthly production are calculated.");
    }
  } else if (sizingSource === "roof-footprint") {
    score += 18;
    factors.push("System size is derived from a matched building footprint and assumed usable roof coverage.");
  } else if (sizingSource === "address-context") {
    score += 14;
    factors.push("System size uses the current address-only kW input until roof geometry is drawn.");
  } else {
    score += 6;
    factors.push("System size is using a manual fallback instead of saved roof geometry.");
  }

  if (productionModel) {
    score += 8;
    factors.push("Production uses month-by-month solar resource data and explicit system-loss assumptions.");
    if (productionModel.site_context_available) {
      score += 5;
      factors.push(
        sizingSource === "roof-geometry" && roofPlaneCount > 1
          ? "Plane-by-plane roof-facing assumptions plus nearby building, vegetation, and terrain context temper the production model."
          : sizingSource === "roof-footprint"
          ? "Matched building footprint plus nearby building, vegetation, and terrain context temper the production model."
          : "Address-level building, vegetation, and terrain context temper the production model.",
      );
    }
  }

  if (matchQuality === "high") {
    score += 18;
    factors.push("Address match quality is strong for the current property.");
  } else if (matchQuality === "medium") {
    score += 10;
    factors.push("Address match quality is approximate, so parcel precision is lower.");
  } else {
    factors.push("Address match quality is loose, so location precision is limited.");
  }

  score += 18;
  factors.push("Solar resource data quality is high.");
  factors.push("Solar data came from the demo estimate path.");

  if ((roofSelection?.areaSquareFeet || 0) < 350) {
    score -= 4;
    factors.push("The selected roof area is small, so the estimate is more sensitive to drawing changes.");
  } else if ((productionModel?.estimated_roof_area_square_feet || 0) < 350 && sizingSource === "roof-footprint") {
    score -= 3;
    factors.push("The inferred usable roof area is small, so the estimate is more sensitive to roof-shape assumptions.");
  }

  if (sizingSource === "address-context") {
    score = Math.min(score, 78);
    factors.push("Drawing the roof area is the next step to graduate this from address-context to roof-backed sizing.");
  } else if (sizingSource === "roof-footprint") {
    score = Math.min(score, 84);
    factors.push("Drawing the roof area is the next step to replace the matched-footprint estimate with roof-backed sizing.");
  } else if (sizingSource !== "roof-geometry") {
    score = Math.min(score, 68);
  }

  score = Math.max(20, Math.min(95, score));

  if (score >= 80) {
    return {
      id: "high",
      label: "High",
      score,
      description:
        "Useful planning estimate with roof-backed sizing, monthly production modeling, and solid source inputs.",
      factors,
    };
  }

  if (score >= 60) {
    return {
      id: "medium",
      label: "Medium",
      score,
      description:
        "Useful planning estimate, but one or more source or property inputs are still approximate.",
      factors,
    };
  }

  return {
    id: "low",
    label: "Low",
    score,
    description: "Treat this as a rough screening estimate until the inputs are improved.",
    factors,
  };
}

function buildDemoUtilityContext(address) {
  const state = String(address?.state || "").trim().toUpperCase();
  const baseRateByState = {
    CA: 0.29,
    HI: 0.36,
    MA: 0.27,
    NY: 0.26,
    TX: 0.17,
    FL: 0.15,
    CO: 0.16,
    IL: 0.18,
  };
  const blendedRate = Number((baseRateByState[state] || 0.18).toFixed(3));

  return {
    utility_name: `${address?.city || "Local"} Electric`,
    rate_name: "Residential average retail price",
    rate_source: "Demo utility context",
    rate_effective_date: new Date().toISOString().slice(0, 7),
    blended_kwh_rate: blendedRate,
    tou_supported: false,
    export_compensation_type: "Net metering assumptions not modeled in demo mode",
    net_metering_status: "unknown",
    confidence: "medium",
    state_id: state || null,
    source_details: {
      demo: true,
    },
  };
}

function buildDemoEstimate(formValues) {
  const {
    guid,
    address,
    roofSelection,
    system_size,
    panel_efficiency,
    electricity_rate,
    electricity_rate_mode,
    installation_cost_per_watt,
  } = formValues;

  const effectiveRoofSelection =
    roofSelection || (guid ? demoPropertyRecords.get(guid)?.roof_selection : null);
  const effectivePropertyContext = guid ? demoPropertyRecords.get(guid)?.property_context : null;
  const matchQuality =
    (guid ? demoPropertyRecords.get(guid)?.property_preview?.match_quality : null) || "high";
  const sizingSource = effectiveRoofSelection
    ? "roof-geometry"
    : effectivePropertyContext?.roof_capacity_context?.available
      ? "roof-footprint"
    : effectivePropertyContext
      ? "address-context"
      : "manual";
  const systemSizeKw = Number(
    (calculateRoofBackedSystemSize(effectiveRoofSelection, panel_efficiency) ??
      calculateRoofCapacityBackedSystemSize(effectivePropertyContext, panel_efficiency) ??
      system_size ??
      0).toFixed(2),
  );
  const utilityContext = buildDemoUtilityContext(address);
  const rateMode = electricity_rate_mode === "manual" ? "manual" : "auto";
  const electricityRateUsed =
    rateMode === "auto"
      ? Number(utilityContext.blended_kwh_rate.toFixed(4))
      : Number(Number(electricity_rate).toFixed(4));
  const normalizedUtilityContext = {
    ...utilityContext,
    manual_rate_fallback: Number(Number(electricity_rate).toFixed(4)),
    applied_rate: rateMode === "auto",
    applied_rate_mode: rateMode === "auto" ? "utility-auto" : "manual-override",
  };
  const rateAssumptionSource =
    rateMode === "auto" ? utilityContext.rate_source : "manual input";

  if (!systemSizeKw) {
    throw new Error("Provide a system size or draw a roof area first.");
  }

  const avgAllSkyRadiation = Number(getDemoRadiation(address).toFixed(2));
  const avgClearSkyRadiation = Number((avgAllSkyRadiation + 1.15).toFixed(2));
  const monthlyAllSky = buildMonthlyProfile(avgAllSkyRadiation);
  const monthlyClearSky = buildMonthlyProfile(avgClearSkyRadiation);
  const productionModel = buildDemoProductionModel({
    systemSizeKw,
    monthlyAllSky,
    avgAllSkyRadiation,
    panelEfficiency: panel_efficiency,
    electricityRate: electricityRateUsed,
    roofSelection: effectiveRoofSelection,
    propertyContext: effectivePropertyContext,
    sizingSource,
  });
  const dailyProduction = productionModel.daily_production;
  const annualProduction = productionModel.annual_production;
  const annualSavings = Number((annualProduction * electricityRateUsed).toFixed(2));
  const systemCost = Number((systemSizeKw * 1000 * installation_cost_per_watt).toFixed(2));
  const paybackPeriod = annualSavings ? Number((systemCost / annualSavings).toFixed(2)) : null;
  const totalSavings = Number(
    Array.from({ length: 25 }, (_, year) => annualSavings * 1.02 ** year)
      .reduce((total, value) => total + value, 0)
      .toFixed(2),
  );
  const assumptions = buildDemoSolarAssumptions({
    systemSizeKw,
    sizingSource,
    roofSelection: effectiveRoofSelection,
    panel_efficiency,
    electricity_rate: electricityRateUsed,
    rate_assumption_source: rateAssumptionSource,
    installation_cost_per_watt,
    productionModel,
  });
  const confidence = buildDemoSolarConfidence({
    matchQuality,
    sizingSource,
    roofSelection: effectiveRoofSelection,
    productionModel,
  });

  return {
    address: buildAddressLabel(address),
    latitude: 30.2672,
    longitude: -97.7431,
    avg_all_sky_radiation: avgAllSkyRadiation,
    avg_clear_sky_radiation: avgClearSkyRadiation,
    all_sky_data_quality: 94,
    clear_sky_data_quality: 97,
    monthly_all_sky: monthlyAllSky,
    monthly_clear_sky: monthlyClearSky,
    best_all_sky: Math.max(...Object.values(monthlyAllSky)),
    worst_all_sky: Math.min(...Object.values(monthlyAllSky)),
    best_clear_sky: Math.max(...Object.values(monthlyClearSky)),
    worst_clear_sky: Math.min(...Object.values(monthlyClearSky)),
    monthly_production: productionModel.monthly_production,
    monthly_savings: productionModel.monthly_savings,
    unit: "kWh/m²/day",
    period: "demo annual profile",
    match_quality: matchQuality,
    system_size_kw: systemSizeKw,
    sizing_source: sizingSource,
    estimate_mode:
      sizingSource === "roof-geometry"
        ? "roof-backed"
        : sizingSource === "roof-footprint"
          ? "parcel-roof-estimate"
        : sizingSource === "address-context"
          ? "address-context"
          : "manual-screening",
    sizing_note:
      sizingSource === "roof-geometry"
        ? `System size is derived from ${productionModel.roof_plane_count || 1} saved roof plane${(productionModel.roof_plane_count || 1) === 1 ? "" : "s"}, about ${Math.round(
            productionModel.usable_roof_area_square_feet || effectiveRoofSelection?.usableAreaSquareFeet || 0,
          ).toLocaleString()} sq ft usable after setbacks, and the current panel-efficiency setting.`
        : sizingSource === "roof-footprint"
          ? `Parcel roof estimate uses a matched building footprint with about ${Math.round(
              effectivePropertyContext?.roof_capacity_context?.usable_roof_area_square_feet || 0,
            ).toLocaleString()} sq ft of inferred usable roof area and the current panel-efficiency setting.`
        : sizingSource === "address-context"
          ? `Address-only estimate uses a ${systemSizeKw.toFixed(1)} kW system size input while saved property context refines orientation and site-loss assumptions.`
          : `Manual screening estimate uses a ${systemSizeKw.toFixed(1)} kW system size input because no roof geometry or saved property context is available yet.`,
    next_input_needed:
      sizingSource === "roof-geometry"
        ? null
        : sizingSource === "roof-footprint"
          ? "Draw the usable roof area to replace the matched-footprint estimate with roof-backed geometry."
        : sizingSource === "address-context"
          ? "Draw the usable roof area to replace address-only sizing with roof-backed capacity."
          : "Locate the property context and draw the usable roof area to improve this estimate.",
    electricity_rate_mode: rateMode,
    electricity_rate_input: Number(Number(electricity_rate).toFixed(4)),
    electricity_rate_used: electricityRateUsed,
    rate_assumption_source: rateAssumptionSource,
    utility_context: normalizedUtilityContext,
    roof_area_square_feet:
      effectiveRoofSelection?.areaSquareFeet ??
      effectivePropertyContext?.roof_capacity_context?.usable_roof_area_square_feet ??
      null,
    roof_area_square_meters:
      effectiveRoofSelection?.areaSquareMeters ??
      effectivePropertyContext?.roof_capacity_context?.usable_roof_area_square_meters ??
      null,
    roof_capacity_context: effectivePropertyContext?.roof_capacity_context ?? null,
    assumptions,
    confidence,
    production_model: productionModel,
    daily_production: dailyProduction,
    annual_production: annualProduction,
    annual_savings: annualSavings,
    system_cost: systemCost,
    payback_period: paybackPeriod,
    total_savings_25_years: totalSavings,
    specific_yield: productionModel.specific_yield,
    capacity_factor: productionModel.capacity_factor,
    peak_month: productionModel.peak_month,
    lowest_month: productionModel.lowest_month,
    time_zone: "America/Chicago",
    data_source: "demo",
    data_provider: "demo",
    data_quality: "demo",
  };
}

function upsertDemoPropertyRecord({
  guid,
  address,
  propertyPreview,
  propertyContext,
  propertyClimate,
  roofSelection,
  gardenZones,
  gardenPlantObservations,
}) {
  const nextGuid = guid || createClientGuid();
  const existingRecord = demoPropertyRecords.get(nextGuid);
  const record = {
    guid: nextGuid,
    address: { ...address },
    property_preview: propertyPreview ?? existingRecord?.property_preview ?? null,
    property_context:
      propertyContext !== undefined ? propertyContext : existingRecord?.property_context ?? null,
    property_climate:
      propertyClimate !== undefined ? propertyClimate : existingRecord?.property_climate ?? null,
    roof_selection:
      roofSelection !== undefined ? roofSelection : existingRecord?.roof_selection ?? null,
    garden_zones: gardenZones ?? existingRecord?.garden_zones ?? [],
    garden_plant_observations:
      gardenPlantObservations ?? existingRecord?.garden_plant_observations ?? [],
    saved_solar_reports: existingRecord?.saved_solar_reports ?? [],
    stored_at: new Date().toISOString(),
  };

  return rememberDemoPropertyRecord(record);
}

function createDemoSolarReportName(address) {
  const street = address?.street || "Property";
  const timestamp = new Date().toLocaleString();
  return `${street} solar report · ${timestamp}`;
}

function buildDemoHomeownerQuote(address, report, existingQuote = null) {
  const timestamp = new Date().toISOString();
  const street = address?.street || "Property";
  const quoteId = existingQuote?.id || createClientGuid();
  const annualSavings = Math.round(report.annual_savings || 0);
  const annualProduction = Math.round(report.annual_production || 0);
  const hasRoofGeometry = report.sizing_source === "roof-geometry";
  const hasRoofFootprint = report.sizing_source === "roof-footprint";

  return {
    id: quoteId,
    headline: existingQuote?.headline || `${street} homeowner quote`,
    created_at: existingQuote?.created_at || timestamp,
    updated_at: timestamp,
    status: "share-ready",
    share_path: `/quote/${quoteId}`,
    summary: `${Number(report.system_size_kw || 0).toFixed(1)} kW, ${annualProduction.toLocaleString()} kWh/year, ${annualSavings.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })}/year savings.`,
    confidence_label: report.confidence?.label || "Planning",
    disclaimer:
      `${hasRoofGeometry ? "This is a shareable planning quote based on the saved roof geometry" : hasRoofFootprint ? "This is a shareable planning quote based on a matched building footprint" : "This is a shareable planning quote based on address-level context"} and current model assumptions. Final pricing, layout, and installer scope still require site review.`,
  };
}

function saveDemoSolarReport({
  guid,
  system_size,
  panel_efficiency,
  electricity_rate,
  electricity_rate_mode,
  installation_cost_per_watt,
  roofSelection,
  reportName,
}) {
  const record = guid ? demoPropertyRecords.get(guid) : null;

  if (!record) {
    throw new Error("Property record not found");
  }

  const estimate = buildDemoEstimate({
    guid,
    address: record.address,
    roofSelection: roofSelection ?? record.roof_selection,
    system_size: roofSelection?.recommendedKw ?? record.roof_selection?.recommendedKw ?? system_size ?? 7,
    panel_efficiency,
    electricity_rate,
    electricity_rate_mode,
    installation_cost_per_watt,
  });
  const report = {
    id: createClientGuid(),
    name: reportName || createDemoSolarReportName(record.address),
    created_at: new Date().toISOString(),
    address: estimate.address,
    system_size_kw: estimate.system_size_kw,
    estimate_mode: estimate.estimate_mode,
    sizing_source: estimate.sizing_source,
    sizing_note: estimate.sizing_note,
    next_input_needed: estimate.next_input_needed,
    annual_production: estimate.annual_production,
    annual_savings: estimate.annual_savings,
    system_cost: estimate.system_cost,
    payback_period: estimate.payback_period,
    confidence: estimate.confidence,
    data_source: estimate.data_source,
    data_provider: estimate.data_provider,
    data_quality: estimate.data_quality,
    electricity_rate_mode: estimate.electricity_rate_mode,
    electricity_rate_input: estimate.electricity_rate_input,
    electricity_rate_used: estimate.electricity_rate_used,
    rate_assumption_source: estimate.rate_assumption_source,
    utility_context: estimate.utility_context,
    roof_area_square_feet: estimate.roof_area_square_feet,
    roof_area_square_meters: estimate.roof_area_square_meters,
    roof_capacity_context: estimate.roof_capacity_context,
    production_model: estimate.production_model,
    monthly_production: estimate.monthly_production,
    monthly_savings: estimate.monthly_savings,
    specific_yield: estimate.specific_yield,
    capacity_factor: estimate.capacity_factor,
    assumptions: estimate.assumptions,
    summary: `${Math.round(estimate.annual_production).toLocaleString()} kWh/year, ${Math.round(
      estimate.annual_savings,
    ).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })}/year savings, ${estimate.confidence.label} confidence.`,
  };
  const reports = [report, ...(record.saved_solar_reports || [])].slice(0, 8);

  rememberDemoPropertyRecord({
    ...record,
    saved_solar_reports: reports,
    stored_at: new Date().toISOString(),
  });

  return { report, reports, estimate };
}

function createDemoSolarQuote({ guid, reportId }) {
  const record = guid ? demoPropertyRecords.get(guid) : null;

  if (!record) {
    throw new Error("Property record not found");
  }

  const reports = record.saved_solar_reports || [];
  const targetReport = reports.find((report) => report.id === reportId);

  if (!targetReport) {
    throw new Error("Saved solar report not found");
  }

  const quote = buildDemoHomeownerQuote(record.address, targetReport, targetReport.homeowner_quote);
  const nextReports = reports.map((report) =>
    report.id === reportId
      ? {
          ...report,
          homeowner_quote: quote,
        }
      : report,
  );
  const updatedReport = nextReports.find((report) => report.id === reportId) || null;

  rememberDemoPropertyRecord({
    ...record,
    saved_solar_reports: nextReports,
    stored_at: new Date().toISOString(),
  });

  return {
    quote,
    report: updatedReport,
    reports: nextReports,
  };
}

function fetchDemoSolarQuote(quoteId) {
  for (const record of demoPropertyRecords.values()) {
    const report = (record.saved_solar_reports || []).find(
      (candidate) => candidate.homeowner_quote?.id === quoteId,
    );

    if (!report) {
      continue;
    }

    return {
      quote: report.homeowner_quote,
      report,
      address: record.address,
      property_preview: record.property_preview ?? null,
    };
  }

  throw new Error("Solar quote not found");
}

function submitDemoSolarQuoteLead(quoteId, payload) {
  for (const [guid, record] of demoPropertyRecords.entries()) {
    const reports = record.saved_solar_reports || [];
    const report = reports.find((candidate) => candidate.homeowner_quote?.id === quoteId);
    if (!report) {
      continue;
    }

    const timestamp = new Date().toISOString();
    const lead = {
      id: createClientGuid(),
      quote_id: quoteId,
      property_guid: guid,
      report_id: report.id,
      created_at: timestamp,
      contact: {
        full_name: payload.full_name,
        email: String(payload.email || "").toLowerCase(),
        phone: payload.phone,
        preferred_contact: payload.preferred_contact || "phone",
      },
      qualification: {
        label:
          payload.monthly_bill_range === "200-plus" || payload.install_timeline === "asap"
            ? "Qualified"
            : "Needs review",
        monthly_bill_range: payload.monthly_bill_range || "unknown",
        install_timeline: payload.install_timeline || "unknown",
      },
      notes: payload.notes || "",
      consent_to_contact: Boolean(payload.consent_to_contact),
      handoff: {
        route_id: "demo-installer-review",
        route_label: "Demo installer review queue",
        partner_name: "Solar Buddy installer review",
        partner_email: null,
        delivery_channel: "manual-review",
        status: "queued",
        queued_at: timestamp,
        summary: "Queued for demo installer review via manual-review.",
      },
    };

    const nextQuote = {
      ...report.homeowner_quote,
      lead_capture: {
        enabled: true,
        route: {
          route_id: "demo-installer-review",
          route_label: "Demo installer review queue",
          partner_name: "Solar Buddy installer review",
          partner_email: null,
          delivery_channel: "manual-review",
        },
        lead_count: 1,
        latest_submitted_at: timestamp,
        latest_status: "queued",
        latest_qualification: lead.qualification.label,
        summary: lead.handoff.summary,
      },
    };
    const nextReports = reports.map((candidate) =>
      candidate.id === report.id
        ? {
            ...candidate,
            homeowner_quote: nextQuote,
          }
        : candidate,
    );

    rememberDemoPropertyRecord({
      ...record,
      saved_solar_reports: nextReports,
      stored_at: timestamp,
    });

    return {
      lead,
      quote: nextQuote,
      report: nextReports.find((candidate) => candidate.id === report.id) || report,
    };
  }

  throw new Error("Solar quote not found");
}

function findDemoPropertyRecordByAddress(address) {
  const lookupKey = buildAddressLookupKey(address);

  if (!lookupKey) {
    return null;
  }

  return (
    Array.from(demoPropertyRecords.values())
      .reverse()
      .find((record) => buildAddressLookupKey(record.address) === lookupKey) || null
  );
}

function listDemoPropertyRecords({ maxItems = 8, requireGardenZones = false } = {}) {
  return Array.from(demoPropertyRecords.values())
    .reverse()
    .filter((record) => !requireGardenZones || (record.garden_zones || []).length > 0)
    .slice(0, maxItems);
}

function buildDemoPropertyPreview(address) {
  const seed = `${address.street}|${address.city}|${address.state}|${address.zip}|${address.country}`
    .split("")
    .reduce((total, character) => total + character.charCodeAt(0), 0);

  const latitude = Number((30.2672 + ((seed % 9) - 4) * 0.0031).toFixed(6));
  const longitude = Number((-97.7431 + (((seed >> 3) % 9) - 4) * 0.0036).toFixed(6));

  return {
    query: buildAddressLabel(address),
    formatted_address: buildAddressLabel(address),
    latitude,
    longitude,
    bounds: {
      south: Number((latitude - 0.0015).toFixed(6)),
      north: Number((latitude + 0.0015).toFixed(6)),
      west: Number((longitude - 0.0019).toFixed(6)),
      east: Number((longitude + 0.0019).toFixed(6)),
    },
    source: "demo",
    match_quality: "high",
    match_score: null,
    address: { ...address },
  };
}

function buildDemoBrowserLocationPreview(coordinates) {
  const latitude = Number(coordinates.latitude.toFixed(6));
  const longitude = Number(coordinates.longitude.toFixed(6));

  return {
    query: `${latitude}, ${longitude}`,
    formatted_address: "Current browser location (demo)",
    latitude,
    longitude,
    bounds: {
      south: Number((latitude - 0.0015).toFixed(6)),
      north: Number((latitude + 0.0015).toFixed(6)),
      west: Number((longitude - 0.0019).toFixed(6)),
      east: Number((longitude + 0.0019).toFixed(6)),
    },
    source: "browser-location-demo",
    match_quality: "high",
    match_score: null,
    address: {
      street: "Current browser location",
      city: "Demo City",
      state: "TX",
      zip: "00000",
      country: "United States",
    },
  };
}

function buildDemoSpaceWeather(coordinates) {
  const now = new Date();
  const fetchedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + 60 * 1000).toISOString();
  const seed = Math.abs(
    Math.round((Number(coordinates.latitude || 0) + Number(coordinates.longitude || 0)) * 100),
  );
  const localHour = now.getHours();
  const isDaylight = localHour >= 6 && localHour < 18;
  const radioBlackoutScale = seed % 4 === 0 ? 2 : 0;
  const radiationStormScale = seed % 9 === 0 ? 1 : 0;
  const geomagneticStormScale = seed % 3;
  const alertLevel =
    radioBlackoutScale >= 2 && isDaylight
      ? "alert"
      : geomagneticStormScale >= 2 || radiationStormScale >= 1
        ? "watch"
        : "low";

  return {
    latitude: Number(coordinates.latitude.toFixed(6)),
    longitude: Number(coordinates.longitude.toFixed(6)),
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    observed_at: fetchedAt,
    global: {
      radio_blackout_scale: {
        scale: radioBlackoutScale,
        label: radioBlackoutScale >= 2 ? "moderate" : "none",
      },
      radiation_storm_scale: {
        scale: radiationStormScale,
        label: radiationStormScale >= 1 ? "minor" : "none",
      },
      geomagnetic_storm_scale: {
        scale: geomagneticStormScale,
        label: geomagneticStormScale >= 2 ? "moderate" : geomagneticStormScale >= 1 ? "minor" : "none",
      },
      solar_wind: {
        observed_at: fetchedAt,
        density_p_cm3: Number((2.2 + (seed % 7) * 0.4).toFixed(2)),
        speed_km_s: Number((405 + (seed % 6) * 18).toFixed(1)),
        temperature_k: 145000 + (seed % 5) * 12000,
      },
      current_xray_class: radioBlackoutScale >= 2 ? "M2.1" : "C3.4",
      peak_xray_24h_class: radioBlackoutScale >= 2 ? "M4.3" : "C5.0",
      lookahead: {
        day_1: {
          radio_blackout: { scale: radioBlackoutScale, label: radioBlackoutScale >= 2 ? "moderate" : "none" },
          radiation_storm: { scale: radiationStormScale, label: radiationStormScale >= 1 ? "minor" : "none" },
          geomagnetic_storm: { scale: geomagneticStormScale, label: geomagneticStormScale >= 2 ? "moderate" : geomagneticStormScale >= 1 ? "minor" : "none" },
        },
      },
    },
    local: {
      is_daylight: isDaylight,
      latitude_band: Math.abs(coordinates.latitude) >= 40 ? "mid" : "low",
      aurora_viewline: {
        source: "demo",
        forecast_status: "available",
        basis: "ovation-footprint-inference",
        local_aurora_value: !isDaylight && geomagneticStormScale >= 2 ? 6 : 0,
        distance_to_viewline_km:
          !isDaylight && geomagneticStormScale >= 2
            ? 420
            : Math.abs(coordinates.latitude) >= 45
              ? 820
              : 1680,
        southern_edge_latitude: Math.abs(coordinates.latitude) >= 45 ? 42 : 55,
        reach:
          !isDaylight && geomagneticStormScale >= 2
            ? "nearby-viewline"
            : Math.abs(coordinates.latitude) >= 45
              ? "distant-viewline"
              : "far",
        reach_label:
          !isDaylight && geomagneticStormScale >= 2
            ? "nearby viewline"
            : Math.abs(coordinates.latitude) >= 45
              ? "distant viewline"
              : "far",
        reach_tone: !isDaylight && geomagneticStormScale >= 2 ? "watch" : "low",
        visibility: !isDaylight && geomagneticStormScale >= 2 ? "possible" : "low",
        detail:
          !isDaylight && geomagneticStormScale >= 2
            ? "The NOAA-style aurora footprint sits close enough to this longitude band that darker skies could matter tonight."
            : "The current aurora footprint stays poleward of this property in demo mode.",
      },
      aurora_visibility_potential:
        !isDaylight && geomagneticStormScale >= 2 ? "possible" : "low",
      hf_radio_risk:
        radioBlackoutScale >= 2 && isDaylight ? "moderate" : "low",
      gnss_risk: geomagneticStormScale >= 2 ? "moderate" : "low",
      ground_radiation_note: "No elevated residential ground-level concern.",
    },
    alert_level: alertLevel,
    alert_count: radiationStormScale >= 1 ? 1 : 0,
    watch_count: geomagneticStormScale >= 2 ? 1 : 0,
    warning_count: radioBlackoutScale >= 2 ? 1 : 0,
    freshness: {
      status: "fresh",
      checked_at: fetchedAt,
      fetched_at: fetchedAt,
      latest_fetched_at: fetchedAt,
      expires_at: expiresAt,
      age_seconds: 0,
      seconds_until_expiry: 60,
      is_stale: false,
      refresh_failed: false,
      source_count: 1,
      sources: {
        demo: {
          source: "demo",
          status: "fresh",
          fetched_at: fetchedAt,
          expires_at: expiresAt,
          ttl_seconds: 60,
          age_seconds: 0,
          seconds_until_expiry: 60,
          is_stale: false,
          cache_hit: false,
          refresh_failed: false,
        },
      },
    },
    reasons: [
      {
        id: "daylight-side",
        label: isDaylight ? "Daylight side" : "Night side",
        tone: isDaylight && radioBlackoutScale >= 2 ? "moderate" : "neutral",
        detail: isDaylight
          ? "This property is on the daylight side, so flare-driven radio blackout effects matter more locally."
          : "This property is on the night side, so flare-driven radio blackout effects are muted locally.",
      },
      {
        id: "latitude-band",
        label: `Latitude ${Math.abs(coordinates.latitude) >= 40 ? "mid" : "low"}`,
        tone: geomagneticStormScale >= 2 ? "watch" : "neutral",
        detail:
          Math.abs(coordinates.latitude) >= 40
            ? "This latitude band can start to see aurora and GNSS relevance when geomagnetic activity rises."
            : "This latitude band usually needs stronger geomagnetic conditions before local effects matter.",
      },
      {
        id: "aurora-reach",
        label: !isDaylight && geomagneticStormScale >= 2 ? "Aurora possible" : "Aurora low",
        tone: !isDaylight && geomagneticStormScale >= 2 ? "possible" : "low",
        detail:
          !isDaylight && geomagneticStormScale >= 2
            ? "Nighttime geomagnetic conditions could support visible aurora farther south than usual."
            : "Aurora reach is not a strong local signal at the moment.",
      },
      {
        id: "gnss",
        label: geomagneticStormScale >= 2 ? "GNSS moderate" : "GNSS low",
        tone: geomagneticStormScale >= 2 ? "moderate" : "low",
        detail:
          geomagneticStormScale >= 2
            ? "Navigation and timing systems are the main local risk path under these geomagnetic conditions."
            : "Current geomagnetic conditions do not suggest meaningful local GNSS disruption.",
      },
    ],
    recent_headlines:
      alertLevel === "alert"
        ? ["WARNING: Radio blackout conditions are elevated on the sunlit side."]
        : ["WATCH: Geomagnetic activity may increase local aurora and GNSS effects."],
    recent_activity: {
      latest_flare_event: {
        class: radioBlackoutScale >= 2 ? "M4.3" : "C5.0",
        peak_time: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      },
      latest_geomagnetic_storm:
        geomagneticStormScale >= 1
          ? {
              start_time: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
              max_kp_index: Number((4.67 + geomagneticStormScale).toFixed(2)),
            }
          : null,
    },
    summary:
      alertLevel === "alert"
        ? "Space-weather conditions are elevated enough to matter locally, but this is still not a residential ground-level radiation alarm."
        : alertLevel === "watch"
          ? "Geomagnetic conditions are elevated, with moderate relevance to this location."
          : "Space-weather conditions are quiet to minor for this location right now.",
    sources: ["demo"],
  };
}

function normalizeDemoHistoryEventTypes(eventTypes) {
  if (!Array.isArray(eventTypes) || !eventTypes.length) {
    return ["flare", "geomagnetic_storm"];
  }

  const aliases = {
    flare: "flare",
    solar_flare: "flare",
    geomagnetic_storm: "geomagnetic_storm",
    "geomagnetic-storm": "geomagnetic_storm",
    storm: "geomagnetic_storm",
  };

  return Array.from(
    new Set(
      eventTypes
        .map((value) => aliases[String(value || "").trim().toLowerCase()] || null)
        .filter(Boolean),
    ),
  );
}

function normalizeDemoHistorySeverity(value) {
  const normalized = String(value || "low").trim().toLowerCase();
  if (normalized === "medium") {
    return "moderate";
  }

  return ["low", "moderate", "high", "extreme"].includes(normalized) ? normalized : "low";
}

function getDemoHistorySeverityRank(value) {
  return {
    low: 0,
    moderate: 1,
    high: 2,
    extreme: 3,
  }[String(value || "low").trim().toLowerCase()] ?? 0;
}

function getDemoFlareSeverity(classType) {
  const normalized = String(classType || "").trim().toUpperCase();
  const magnitude = Number(normalized.slice(1) || 0);

  if (normalized.startsWith("X")) {
    return magnitude >= 10 ? "extreme" : "high";
  }

  if (normalized.startsWith("M")) {
    return magnitude >= 5 ? "high" : "moderate";
  }

  if (normalized.startsWith("C")) {
    return magnitude >= 5 ? "moderate" : "low";
  }

  return "low";
}

function getDemoStormSeverity(kpValue) {
  if (kpValue >= 8) {
    return "extreme";
  }

  if (kpValue >= 6) {
    return "high";
  }

  if (kpValue >= 5) {
    return "moderate";
  }

  return "low";
}

function buildDemoSpaceWeatherHistory(
  coordinates,
  { days = 7, eventTypes, minSeverity = "low", limit = 100 } = {},
) {
  const normalizedDays = Math.max(1, Math.min(Number(days) || 7, 90));
  const normalizedEventTypes = normalizeDemoHistoryEventTypes(eventTypes);
  const normalizedMinSeverity = normalizeDemoHistorySeverity(minSeverity);
  const normalizedLimit = Math.max(1, Math.min(Number(limit) || 100, 200));
  const now = new Date();
  const startDate = new Date(now.getTime() - (normalizedDays - 1) * 24 * 60 * 60 * 1000);
  const fetchedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
  const seed = Math.abs(
    Math.round((Number(coordinates.latitude || 0) * 13 + Number(coordinates.longitude || 0) * 9) * 10),
  );
  const latitudeBand =
    Math.abs(Number(coordinates.latitude || 0)) >= 55
      ? "high"
      : Math.abs(Number(coordinates.latitude || 0)) >= 40
        ? "mid"
        : Math.abs(Number(coordinates.latitude || 0)) >= 25
          ? "low"
          : "equatorial";
  const events = [];

  for (let index = 0; index < normalizedDays; index += 6) {
    const eventDate = new Date(now.getTime() - index * 24 * 60 * 60 * 1000);
    const isMajor = (seed + index) % 3 === 0;
    const flareClass = isMajor
      ? `M${1 + ((seed + index) % 5)}.${(seed + index) % 9}`
      : `C${3 + ((seed + index) % 5)}.${(seed + index) % 9}`;
    const severity = getDemoFlareSeverity(flareClass);
    const localHour = 11 + ((seed + index) % 5);
    eventDate.setHours(localHour, 0, 0, 0);
    const localRelevance = flareClass.startsWith("M") ? "watch" : "low";
    events.push({
      id: `demo-flare-${index}`,
      event_type: "flare",
      severity,
      title: `${flareClass} flare`,
      source: "demo",
      source_id: `demo-flare-${index}`,
      local_relevance: localRelevance,
      relevance_reason: flareClass.startsWith("M")
        ? "This flare peaked during local daylight, so it has moderate local radio relevance in demo mode."
        : "This flare remained in the lower C-class range, so local daylight-side effects stay limited in demo mode.",
      location_context: {
        local_event_time: eventDate.toISOString(),
        is_daylight: true,
        latitude_band: latitudeBand,
        primary_effect: "hf_radio",
      },
      metadata: {
        class_type: flareClass,
        source_location: "Demo active region",
      },
      kind: "flare",
      label: flareClass,
      tone: severity,
      observed_at: eventDate.toISOString(),
      local_time: eventDate.toISOString(),
      detail: `${flareClass} flare from a demo active region.`,
      global_severity: {
        class: flareClass,
        severity,
      },
      local_relevance_legacy: {
        tone: localRelevance,
        label: "Daylight-side flare relevance",
        detail: flareClass.startsWith("M")
          ? "This flare peaked during local daylight, so it has moderate local radio relevance in demo mode."
          : "This flare remained in the lower C-class range, so local daylight-side effects stay limited in demo mode.",
      },
    });
  }

  for (let index = 3; index < normalizedDays; index += 11) {
    const eventDate = new Date(now.getTime() - index * 24 * 60 * 60 * 1000);
    const kpValue = Number((4.7 + ((seed + index) % 4) * 0.8).toFixed(1));
    const severity = getDemoStormSeverity(kpValue);
    eventDate.setHours(2 + ((seed + index) % 4), 0, 0, 0);
    const localRelevance =
      latitudeBand === "mid" && kpValue >= 5
        ? "watch"
        : latitudeBand === "low" && kpValue >= 7
          ? "watch"
          : kpValue >= 7 && latitudeBand === "high"
            ? "alert"
            : "low";
    events.push({
      id: `demo-storm-${index}`,
      event_type: "geomagnetic_storm",
      severity,
      title: `Kp ${kpValue.toFixed(1)} geomagnetic storm`,
      source: "demo",
      source_id: `demo-storm-${index}`,
      local_relevance: localRelevance,
      relevance_reason:
        latitudeBand === "mid" && kpValue >= 5
          ? "This latitude band starts to matter under stronger demo geomagnetic conditions."
          : latitudeBand === "high" && kpValue >= 7
            ? "This higher-latitude demo property would feel stronger aurora and GNSS relevance during this storm."
            : "This storm stays mostly poleward of the property in demo mode.",
      location_context: {
        local_event_time: eventDate.toISOString(),
        is_daylight: false,
        latitude_band: latitudeBand,
        primary_effect: kpValue >= 5 ? "aurora_gnss" : "geomagnetic_background",
        aurora_potential: kpValue >= 5 && latitudeBand !== "equatorial" ? "possible" : "low",
      },
      metadata: {
        max_kp_index: kpValue,
      },
      kind: "geomagnetic-storm",
      label: `Kp ${kpValue.toFixed(1)}`,
      tone: severity,
      observed_at: eventDate.toISOString(),
      local_time: eventDate.toISOString(),
      detail: `Geomagnetic storm interval with a demo peak near Kp ${kpValue.toFixed(1)}.`,
      global_severity: {
        max_kp_index: kpValue,
        start_time: eventDate.toISOString(),
        severity,
      },
      local_relevance_legacy: {
        tone: localRelevance,
        label: `${latitudeBand[0].toUpperCase()}${latitudeBand.slice(1)} latitude-band relevance`,
        detail:
          latitudeBand === "mid" && kpValue >= 5
            ? "This latitude band starts to matter under stronger demo geomagnetic conditions."
            : "This storm stays mostly poleward of the property in demo mode.",
      },
    });
  }

  const filteredEvents = events
    .filter(
      (event) =>
        normalizedEventTypes.includes(event.event_type) &&
        getDemoHistorySeverityRank(event.severity) >= getDemoHistorySeverityRank(normalizedMinSeverity),
    )
    .sort((left, right) => new Date(right.observed_at) - new Date(left.observed_at))
    .slice(0, normalizedLimit);

  const flareEvents = filteredEvents.filter((event) => event.event_type === "flare");
  const stormEvents = filteredEvents.filter((event) => event.event_type === "geomagnetic_storm");
  const strongestFlare = flareEvents.reduce((best, event) => {
    const bestClass = String(best?.global_severity?.class || "A0");
    const eventClass = String(event.global_severity?.class || "A0");
    const rank = { A: 0, B: 1, C: 2, M: 3, X: 4 };
    const bestScore = (rank[bestClass[0]] || 0) * 100 + Number(bestClass.slice(1) || 0);
    const eventScore = (rank[eventClass[0]] || 0) * 100 + Number(eventClass.slice(1) || 0);
    return eventScore > bestScore ? event : best;
  }, null);
  const strongestStorm = stormEvents.reduce(
    (best, event) =>
      (event.global_severity?.max_kp_index || 0) > (best?.global_severity?.max_kp_index || 0)
        ? event
        : best,
    null,
  );
  const localWatchCount = filteredEvents.filter((event) => event.local_relevance === "watch").length;
  const localAlertCount = filteredEvents.filter((event) => event.local_relevance === "alert").length;
  const summaryText =
    filteredEvents.length > 0
      ? `The last ${normalizedDays} days included ${flareEvents.length} flare events and ${stormEvents.length} geomagnetic storms for this ${latitudeBand} latitude band in demo mode.`
      : `No demo flare or geomagnetic storm events match the selected history filters for the last ${normalizedDays} days.`;

  return {
    latitude: Number(coordinates.latitude.toFixed(6)),
    longitude: Number(coordinates.longitude.toFixed(6)),
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    window: {
      start_date: startDate.toISOString().slice(0, 10),
      end_date: now.toISOString().slice(0, 10),
    },
    start_date: startDate.toISOString().slice(0, 10),
    end_date: now.toISOString().slice(0, 10),
    days: normalizedDays,
    latitude_band: latitudeBand,
    applied_filters: {
      event_types: normalizedEventTypes,
      min_severity: normalizedMinSeverity,
      limit: normalizedLimit,
    },
    summary: {
      event_count: filteredEvents.length,
      flare_count: flareEvents.length,
      geomagnetic_storm_count: stormEvents.length,
      local_watch_count: localWatchCount,
      local_alert_count: localAlertCount,
      strongest_flare_class: strongestFlare?.global_severity?.class || null,
      strongest_geomagnetic_kp: strongestStorm?.global_severity?.max_kp_index || null,
    },
    summary_text: summaryText,
    counts: {
      flare_events: flareEvents.length,
      geomagnetic_storms: stormEvents.length,
      total_events: filteredEvents.length,
      local_watch_events: localWatchCount,
      local_alert_events: localAlertCount,
    },
    strongest: {
      flare_class: strongestFlare?.global_severity?.class || null,
      geomagnetic_kp: strongestStorm?.global_severity?.max_kp_index || null,
    },
    events: filteredEvents,
    freshness: {
      status: "fresh",
      checked_at: fetchedAt,
      fetched_at: fetchedAt,
      latest_fetched_at: fetchedAt,
      expires_at: expiresAt,
      age_seconds: 0,
      seconds_until_expiry: 1800,
      is_stale: false,
      refresh_failed: false,
      source_count: 1,
      sources: {
        demo: {
          source: "demo",
          status: "fresh",
          fetched_at: fetchedAt,
          expires_at: expiresAt,
          ttl_seconds: 1800,
          age_seconds: 0,
          seconds_until_expiry: 1800,
          is_stale: false,
          cache_hit: false,
          refresh_failed: false,
        },
      },
    },
    sources: ["demo"],
  };
}

function buildDemoSurfaceSiteContext(guid) {
  const record = guid ? demoPropertyRecords.get(guid) : null;
  const propertyContext = record?.property_context;

  if (!propertyContext) {
    return {
      available: false,
      tone: "neutral",
      summary:
        "This remains an open-sky irradiance forecast because no saved parcel context is available in demo mode.",
    };
  }

  const buildingCount = Number(propertyContext.building_context?.building_count || 0);
  const canopyCount = Number(propertyContext.canopy_context?.canopy_count || 0);
  const obstructionRisk = propertyContext.shade_context?.obstruction_risk || "low";
  const terrainBias =
    propertyContext.shade_context?.terrain_bias ||
    propertyContext.terrain_context?.dominant_aspect ||
    "unknown";
  const directionalPressure = ["north", "south", "east", "west"].reduce((accumulator, direction) => {
    accumulator[direction] = Number(
      (
        Number(propertyContext.building_context?.directional_pressure?.[direction] || 0) +
        Number(propertyContext.canopy_context?.directional_pressure?.[direction] || 0)
      ).toFixed(2),
    );
    return accumulator;
  }, {});
  const [strongestDirection, strongestPressure] = Object.entries(directionalPressure).sort(
    (left, right) => right[1] - left[1],
  )[0] || [null, 0];

  return {
    available: true,
    tone: obstructionRisk === "high" ? "alert" : obstructionRisk === "moderate" ? "watch" : "low",
    obstruction_risk: obstructionRisk,
    building_count: buildingCount,
    canopy_count: canopyCount,
    terrain_bias: terrainBias,
    strongest_direction: strongestDirection,
    strongest_pressure: strongestPressure,
    directional_pressure: directionalPressure,
    summary: `Saved parcel context suggests ${obstructionRisk} obstruction pressure, strongest from the ${strongestDirection || "open"} side, from ${buildingCount} nearby buildings and ${canopyCount} canopy features in demo mode.`,
    model_note:
      "This still uses an open-sky irradiance forecast. Saved context only changes the interpretation layer in demo mode.",
  };
}

function buildDemoSurfaceIrradiance(coordinates) {
  const seed = Math.abs(
    Math.round((Number(coordinates.latitude || 0) * 11 + Number(coordinates.longitude || 0) * 7) * 10),
  );
  const now = new Date();
  const fetchedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
  const localHour = now.getHours();
  const isDaylight = localHour >= 6 && localHour < 19;
  const baseGhi = isDaylight ? 280 + (seed % 6) * 90 : 0;
  const currentGhi = Number(baseGhi.toFixed(1));
  const currentDni = Number((currentGhi * 0.82).toFixed(1));
  const nextHourGhi = Number((isDaylight ? currentGhi + ((seed % 3) - 1) * 120 : 0).toFixed(1));
  const peakHourOffset = isDaylight ? 2 : Math.max(1, 8 - localHour);
  const peakDate = new Date(now.getTime() + peakHourOffset * 60 * 60 * 1000);
  const peakGhi = Number((Math.max(currentGhi, 720 + (seed % 3) * 65)).toFixed(1));
  const spikeLevel = peakGhi >= 850 ? "alert" : peakGhi >= 700 ? "watch" : "low";
  const siteContext = buildDemoSurfaceSiteContext(coordinates.guid);
  const hourlyProfile = Array.from({ length: 24 }, (_, index) => {
    const hourDate = new Date(now.getTime() + index * 60 * 60 * 1000);
    const centerOffset = index - 6;
    const dayCurve = Math.max(0, 1 - Math.abs(centerOffset) / 8);
    const rawGhi = isDaylight
      ? Math.max(0, currentGhi * 0.35 + dayCurve * peakGhi * 0.75)
      : Math.max(0, dayCurve * peakGhi * 0.55);
    return {
      time: `${hourDate.getFullYear()}-${String(hourDate.getMonth() + 1).padStart(2, "0")}-${String(
        hourDate.getDate(),
      ).padStart(2, "0")}T${String(hourDate.getHours()).padStart(2, "0")}:00`,
      ghi_w_m2: Number(rawGhi.toFixed(1)),
      dni_w_m2: Number((rawGhi * 0.82).toFixed(1)),
    };
  });

  return {
    latitude: Number(coordinates.latitude.toFixed(6)),
    longitude: Number(coordinates.longitude.toFixed(6)),
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    observed_at: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate(),
    ).padStart(2, "0")}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
    source: "demo",
    is_daylight: isDaylight,
    current: {
      ghi_w_m2: currentGhi,
      dni_w_m2: currentDni,
      intensity_level: currentGhi >= 700 ? "high" : currentGhi >= 350 ? "moderate" : "low",
    },
    trend: {
      previous_hour_ghi_w_m2: Number((Math.max(0, currentGhi - 140)).toFixed(1)),
      change_from_previous_hour_w_m2: Number((140).toFixed(1)),
      next_hour_ghi_w_m2: nextHourGhi,
      change_to_next_hour_w_m2: Number((nextHourGhi - currentGhi).toFixed(1)),
      max_hourly_ramp_w_m2: Number((Math.abs(nextHourGhi - currentGhi) + 60).toFixed(1)),
      ramp_start_time: hourlyProfile[0]?.time || null,
      ramp_end_time: hourlyProfile[1]?.time || null,
    },
    next_peak: {
      time: `${peakDate.getFullYear()}-${String(peakDate.getMonth() + 1).padStart(2, "0")}-${String(
        peakDate.getDate(),
      ).padStart(2, "0")}T${String(peakDate.getHours()).padStart(2, "0")}:00`,
      ghi_w_m2: peakGhi,
      dni_w_m2: Number((peakGhi * 0.84).toFixed(1)),
    },
    spike_level: spikeLevel,
    freshness: {
      status: "fresh",
      checked_at: fetchedAt,
      fetched_at: fetchedAt,
      latest_fetched_at: fetchedAt,
      expires_at: expiresAt,
      age_seconds: 0,
      seconds_until_expiry: 600,
      is_stale: false,
      refresh_failed: false,
      source_count: 1,
      sources: {
        demo: {
          source: "demo",
          status: "fresh",
          fetched_at: fetchedAt,
          expires_at: expiresAt,
          ttl_seconds: 600,
          age_seconds: 0,
          seconds_until_expiry: 600,
          is_stale: false,
          cache_hit: false,
          refresh_failed: false,
        },
      },
    },
    reasons: [
      {
        id: "daylight",
        label: isDaylight ? "Daylight" : "Night",
        tone: isDaylight ? "watch" : "neutral",
        detail: isDaylight
          ? "The property is in daylight, so surface sunlight can ramp materially over the next forecast hours."
          : "It is currently dark at the property, so irradiance remains naturally suppressed until sunrise.",
      },
      {
        id: "current-intensity",
        label: `Current intensity ${currentGhi >= 700 ? "high" : currentGhi >= 350 ? "moderate" : "low"}`,
        tone: currentGhi >= 700 ? "high" : currentGhi >= 350 ? "moderate" : "low",
        detail: `Current global horizontal irradiance is about ${currentGhi.toFixed(0)} W/m².`,
      },
      {
        id: "next-hour-ramp",
        label: `Next-hour trend ${spikeLevel}`,
        tone: spikeLevel,
        detail:
          nextHourGhi >= currentGhi
            ? `Forecast sunlight rises by about ${(nextHourGhi - currentGhi).toFixed(0)} W/m² over the next hour.`
            : `Forecast sunlight eases by about ${(currentGhi - nextHourGhi).toFixed(0)} W/m² over the next hour.`,
      },
      {
        id: "peak-window",
        label: "Next peak window",
        tone: spikeLevel,
        detail: `The next forecast peak is around ${hourlyProfile[Math.min(peakHourOffset, hourlyProfile.length - 1)]?.time || peakDate.toISOString()} near ${peakGhi.toFixed(0)} W/m².`,
      },
      ...(siteContext.available
        ? [
            {
              id: "site-context",
              label: `Saved site context ${siteContext.obstruction_risk}`,
              tone: siteContext.tone,
              detail: `${siteContext.summary} ${siteContext.model_note}`,
            },
          ]
        : []),
    ],
    summary:
      !isDaylight
        ? "It is currently dark at this property, so surface irradiance is minimal."
        : spikeLevel === "alert"
          ? "Surface sunlight is very strong with a sharp daytime ramp."
          : spikeLevel === "watch"
            ? "Surface irradiance is elevated enough to watch through the next daylight window."
            : "Surface sunlight is stable right now for this property.",
    hourly_profile: hourlyProfile,
    site_context: siteContext,
  };
}

function buildMonthDayFromDayOfYear(dayOfYear) {
  const nextDate = new Date(Date.UTC(2001, 0, dayOfYear));
  return `${String(nextDate.getUTCMonth() + 1).padStart(2, "0")}-${String(
    nextDate.getUTCDate(),
  ).padStart(2, "0")}`;
}

function buildMonthDayLabel(monthDay) {
  const [month, day] = String(monthDay)
    .split("-")
    .map((value) => Number(value));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2001, month - 1, day)));
}

function buildDemoPropertyClimate(coordinates) {
  const latitude = Number(coordinates.latitude.toFixed(6));
  const longitude = Number(coordinates.longitude.toFixed(6));
  const seed = Math.abs(Math.round((latitude * 17 + longitude * 11) * 10));
  const annualTemperatureF = clamp(89 - Math.abs(latitude) * 0.58 + (seed % 5) - 2, 42, 78);
  const annualHumidity = clamp(69 - Math.abs(latitude - 32) * 0.16 + (seed % 9) - 4, 42, 84);
  const annualSolarKwh = clamp(5.8 - Math.abs(latitude - 31) * 0.05 + ((seed % 5) - 2) * 0.12, 2.4, 7.2);
  const averageAnnualExtremeMinF = clamp(61 - Math.abs(latitude) * 1.28 + (seed % 7) - 3, -35, 67);
  const hardiness = buildEstimatedHardinessLabel(averageAnnualExtremeMinF);
  const monthlyProfiles = {};

  for (const [monthKey] of Object.entries(MONTH_DAY_COUNTS)) {
    const monthIndex = Number(monthKey);
    const seasonality = Math.cos(((monthIndex - 7) / 6) * Math.PI);
    const averageTemperatureF = annualTemperatureF + seasonality * 18;
    const averageRelativeHumidity = annualHumidity - seasonality * 6 + (((seed + monthIndex) % 3) - 1) * 1.5;
    const averageSolarKwh = Math.max(1.2, annualSolarKwh + seasonality * 1.7);

    monthlyProfiles[monthKey] = {
      average_temperature_f: Number(averageTemperatureF.toFixed(1)),
      average_relative_humidity: Number(averageRelativeHumidity.toFixed(1)),
      average_daily_shortwave_radiation_kwh_m2: Number(averageSolarKwh.toFixed(2)),
    };
  }

  const growingMonths = ["04", "05", "06", "07", "08", "09"];
  const averageGrowingSeasonTemperatureF =
    growingMonths.reduce((total, monthKey) => total + monthlyProfiles[monthKey].average_temperature_f, 0) /
    growingMonths.length;
  const averageGrowingSeasonHumidity =
    growingMonths.reduce((total, monthKey) => total + monthlyProfiles[monthKey].average_relative_humidity, 0) /
    growingMonths.length;
  const averageGrowingSeasonSolar =
    growingMonths.reduce(
      (total, monthKey) => total + monthlyProfiles[monthKey].average_daily_shortwave_radiation_kwh_m2,
      0,
    ) / growingMonths.length;
  const lastSpringFrostDay = Math.round(clamp(150 - annualTemperatureF * 1.8 + (seed % 11) - 5, 45, 165));
  const firstFallFrostDay = Math.round(
    clamp(248 + annualTemperatureF * 1.7 + (seed % 15) - 7, 230, 355),
  );
  const lastSpringFrostMonthDay = buildMonthDayFromDayOfYear(lastSpringFrostDay);
  const firstFallFrostMonthDay = buildMonthDayFromDayOfYear(firstFallFrostDay);
  const monthlyEntries = Object.entries(monthlyProfiles);
  const warmestMonth = monthlyEntries.reduce((current, candidate) =>
    candidate[1].average_temperature_f > current[1].average_temperature_f ? candidate : current,
  );
  const coolestMonth = monthlyEntries.reduce((current, candidate) =>
    candidate[1].average_temperature_f < current[1].average_temperature_f ? candidate : current,
  );
  const mostHumidMonth = monthlyEntries.reduce((current, candidate) =>
    candidate[1].average_relative_humidity > current[1].average_relative_humidity ? candidate : current,
  );
  const sunniestMonth = monthlyEntries.reduce((current, candidate) =>
    candidate[1].average_daily_shortwave_radiation_kwh_m2 >
    current[1].average_daily_shortwave_radiation_kwh_m2
      ? candidate
      : current,
  );

  return {
    latitude,
    longitude,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    source: "demo",
    period_start: "2016-01-01",
    period_end: "2025-12-31",
    years_sampled: 10,
    season_window: {
      label: "April-September",
      start_month: "04",
      end_month: "09",
    },
    hardiness_zone: {
      label: hardiness.label,
      average_annual_extreme_min_f: Number(averageAnnualExtremeMinF.toFixed(1)),
      range_f: hardiness.range_f,
      estimated: true,
    },
    frost_window: {
      model_version: "frost-window-v1",
      threshold_f: 32,
      last_spring_frost: {
        threshold_f: 32,
        median_month_day: lastSpringFrostMonthDay,
        median_label: buildMonthDayLabel(lastSpringFrostMonthDay),
        median_day_of_year: lastSpringFrostDay,
        earliest_month_day: buildMonthDayFromDayOfYear(lastSpringFrostDay - 12),
        earliest_label: buildMonthDayLabel(buildMonthDayFromDayOfYear(lastSpringFrostDay - 12)),
        latest_month_day: buildMonthDayFromDayOfYear(lastSpringFrostDay + 16),
        latest_label: buildMonthDayLabel(buildMonthDayFromDayOfYear(lastSpringFrostDay + 16)),
        sample_years: 10,
      },
      first_fall_frost: {
        threshold_f: 32,
        median_month_day: firstFallFrostMonthDay,
        median_label: buildMonthDayLabel(firstFallFrostMonthDay),
        median_day_of_year: firstFallFrostDay,
        earliest_month_day: buildMonthDayFromDayOfYear(firstFallFrostDay - 18),
        earliest_label: buildMonthDayLabel(buildMonthDayFromDayOfYear(firstFallFrostDay - 18)),
        latest_month_day: buildMonthDayFromDayOfYear(firstFallFrostDay + 14),
        latest_label: buildMonthDayLabel(buildMonthDayFromDayOfYear(firstFallFrostDay + 14)),
        sample_years: 10,
      },
      median_frost_free_days: firstFallFrostDay - lastSpringFrostDay - 1,
      confidence: "moderate",
      sample_years: 10,
      summary: `Typical last spring frost near ${buildMonthDayLabel(lastSpringFrostMonthDay)} and first fall frost near ${buildMonthDayLabel(firstFallFrostMonthDay)}.`,
    },
    annual: {
      average_temperature_f: Number(annualTemperatureF.toFixed(1)),
      average_relative_humidity: Number(annualHumidity.toFixed(1)),
      average_daily_shortwave_radiation_kwh_m2: Number(annualSolarKwh.toFixed(2)),
    },
    growing_season: {
      label: "April-September",
      average_temperature_f: Number(averageGrowingSeasonTemperatureF.toFixed(1)),
      average_relative_humidity: Number(averageGrowingSeasonHumidity.toFixed(1)),
      average_daily_shortwave_radiation_kwh_m2: Number(averageGrowingSeasonSolar.toFixed(2)),
    },
    monthly_profiles: monthlyProfiles,
    monthly_temperature_f: Object.fromEntries(
      monthlyEntries.map(([monthKey, profile]) => [monthKey, profile.average_temperature_f]),
    ),
    monthly_relative_humidity: Object.fromEntries(
      monthlyEntries.map(([monthKey, profile]) => [monthKey, profile.average_relative_humidity]),
    ),
    monthly_shortwave_radiation_kwh_m2: Object.fromEntries(
      monthlyEntries.map(([monthKey, profile]) => [monthKey, profile.average_daily_shortwave_radiation_kwh_m2]),
    ),
    seasonal_extremes: {
      warmest_month: {
        month: warmestMonth[0],
        temperature_f: warmestMonth[1].average_temperature_f,
      },
      coolest_month: {
        month: coolestMonth[0],
        temperature_f: coolestMonth[1].average_temperature_f,
      },
      most_humid_month: {
        month: mostHumidMonth[0],
        relative_humidity: mostHumidMonth[1].average_relative_humidity,
      },
      sunniest_month: {
        month: sunniestMonth[0],
        shortwave_radiation_kwh_m2: sunniestMonth[1].average_daily_shortwave_radiation_kwh_m2,
      },
    },
    summary: `Estimated hardiness band ${hardiness.label} using a recent historical window. Average growing-season conditions run about ${averageGrowingSeasonTemperatureF.toFixed(1)}°F and ${averageGrowingSeasonHumidity.toFixed(0)}% relative humidity. Typical last spring frost lands near ${buildMonthDayLabel(lastSpringFrostMonthDay)} and first fall frost near ${buildMonthDayLabel(firstFallFrostMonthDay)}.`,
    model_note:
      "Property-level climate averages from historical weather. This does not model parcel-specific shade, tree canopy, soil, or irrigation conditions.",
  };
}

function demoMetersToLatitudeDelta(meters) {
  return (meters / 6371000) * (180 / Math.PI);
}

function demoMetersToLongitudeDelta(meters, latitude) {
  const cosine = Math.max(Math.cos((latitude * Math.PI) / 180), 0.2);
  return (meters / (6371000 * cosine)) * (180 / Math.PI);
}

function buildDemoCenteredBounds(latitude, longitude, widthMeters, heightMeters) {
  return {
    south: Number((latitude - demoMetersToLatitudeDelta(heightMeters / 2)).toFixed(6)),
    north: Number((latitude + demoMetersToLatitudeDelta(heightMeters / 2)).toFixed(6)),
    west: Number((longitude - demoMetersToLongitudeDelta(widthMeters / 2, latitude)).toFixed(6)),
    east: Number((longitude + demoMetersToLongitudeDelta(widthMeters / 2, latitude)).toFixed(6)),
  };
}

function getDemoDirectionGroup(latitudeDelta, longitudeDelta) {
  if (Math.abs(latitudeDelta) >= Math.abs(longitudeDelta)) {
    return latitudeDelta >= 0 ? "north" : "south";
  }

  return longitudeDelta >= 0 ? "east" : "west";
}

function getDemoOppositeDirection(direction) {
  return {
    north: "south",
    south: "north",
    east: "west",
    west: "east",
  }[direction] || null;
}

function buildDemoGardenEnvelope({
  latitude,
  longitude,
  widthMeters,
  heightMeters,
  primaryBuilding,
}) {
  const centroid = primaryBuilding?.centroid;
  if (!centroid) {
    return {
      bounds: buildDemoCenteredBounds(latitude, longitude, widthMeters, heightMeters),
      focusAnchor: null,
    };
  }

  const streetSide = getDemoDirectionGroup(latitude - centroid.lat, longitude - centroid.lng);
  const gardenSide = getDemoOppositeDirection(streetSide);
  const axisSpanMeters = gardenSide === "north" || gardenSide === "south" ? heightMeters : widthMeters;
  const buildingSpanMeters = Math.sqrt(Number(primaryBuilding?.footprint_area_square_meters || 0));
  const shiftMeters = Number(
    clamp(
      Math.max(axisSpanMeters * 0.22, buildingSpanMeters * 0.9, 6),
      6,
      Math.max(axisSpanMeters * 0.32, 10),
    ).toFixed(1),
  );

  let centerLat = centroid.lat;
  let centerLng = centroid.lng;
  if (gardenSide === "north") {
    centerLat += demoMetersToLatitudeDelta(shiftMeters);
  } else if (gardenSide === "south") {
    centerLat -= demoMetersToLatitudeDelta(shiftMeters);
  } else if (gardenSide === "east") {
    centerLng += demoMetersToLongitudeDelta(shiftMeters, centroid.lat);
  } else if (gardenSide === "west") {
    centerLng -= demoMetersToLongitudeDelta(shiftMeters, centroid.lat);
  }

  return {
    bounds: buildDemoCenteredBounds(centerLat, centerLng, widthMeters, heightMeters),
    focusAnchor: {
      source: "primary-building-centroid",
      primary_building_id: primaryBuilding?.id || null,
      street_side: streetSide,
      garden_side: gardenSide,
      shift_m: shiftMeters,
      center: {
        lat: Number(centerLat.toFixed(6)),
        lng: Number(centerLng.toFixed(6)),
      },
    },
  };
}

function buildDemoPropertyContext({ latitude, longitude, bounds, matchQuality }) {
  const roundedLatitude = Number(latitude.toFixed(6));
  const roundedLongitude = Number(longitude.toFixed(6));
  const seed = Math.abs(Math.round((roundedLatitude * 13 + roundedLongitude * 19) * 100));
  const envelopeWidthMeters = 78.4;
  const envelopeHeightMeters = 57.2;
  const envelope =
    bounds ?? {
      south: Number((roundedLatitude - 0.00024).toFixed(6)),
      north: Number((roundedLatitude + 0.00024).toFixed(6)),
      west: Number((roundedLongitude - 0.00034).toFixed(6)),
      east: Number((roundedLongitude + 0.00034).toFixed(6)),
    };
  const buildingCount = 2 + (seed % 3);
  const directionalPressure = {
    north: Number((0.14 + (seed % 3) * 0.08).toFixed(2)),
    south: Number((0.42 + (seed % 5) * 0.18).toFixed(2)),
    east: Number((0.18 + (seed % 4) * 0.07).toFixed(2)),
    west: Number((0.11 + (seed % 2) * 0.06).toFixed(2)),
  };
  const nearbyBuildings = Array.from({ length: buildingCount }, (_, index) => {
    const distance = 16 + index * 11 + (seed % 5);
    const height = 7 + index * 4 + (seed % 4);
    const grossFootprintAreaSquareFeet = 720 + index * 120 + (seed % 4) * 35;
    const grossFootprintAreaSquareMeters = grossFootprintAreaSquareFeet / 10.7639;
    const directionBuckets = ["south", "southeast", "east", "northwest"];
    const directionBucket = directionBuckets[index % directionBuckets.length];
    const centroidLat = roundedLatitude + 0.00006 * (index + 1) * (index % 2 === 0 ? -1 : 1);
    const centroidLng = roundedLongitude + 0.00008 * (index + 1) * (index % 3 === 0 ? 1 : -1);
    const geometry = {
      type: "Polygon",
      coordinates: [[
        [Number((centroidLng - 0.00005).toFixed(6)), Number((centroidLat + 0.00004).toFixed(6))],
        [Number((centroidLng + 0.00005).toFixed(6)), Number((centroidLat + 0.00004).toFixed(6))],
        [Number((centroidLng + 0.00005).toFixed(6)), Number((centroidLat - 0.00004).toFixed(6))],
        [Number((centroidLng - 0.00005).toFixed(6)), Number((centroidLat - 0.00004).toFixed(6))],
        [Number((centroidLng - 0.00005).toFixed(6)), Number((centroidLat + 0.00004).toFixed(6))],
      ]],
    };

    return {
      id: `demo-building-${index + 1}`,
      name: index === 0 ? "Nearby building" : `Structure ${index + 1}`,
      kind: index === 0 ? "residential" : "commercial",
      levels: 2 + index,
      height_m: Number(height.toFixed(1)),
      distance_m: Number(distance.toFixed(1)),
      direction_bucket: directionBucket,
      direction_group:
        directionBucket.includes("south")
          ? "south"
          : directionBucket.includes("north")
            ? "north"
            : directionBucket.includes("east")
              ? "east"
              : "west",
      bearing_degrees: [188, 142, 96, 322][index % 4],
      shadow_pressure: Number((height / distance).toFixed(2)),
      obstruction_risk: height / distance >= 0.7 ? "high" : height / distance >= 0.35 ? "moderate" : "low",
      footprint_area_square_meters: Number(grossFootprintAreaSquareMeters.toFixed(1)),
      footprint_area_square_feet: Number(grossFootprintAreaSquareFeet.toFixed(1)),
      centroid_within_match_envelope: index === 0,
      dominant_edge_bearing: index % 2 === 0 ? 90 : 0,
      dominant_edge_length_m: Number((12 + index * 1.8).toFixed(1)),
      centroid: {
        lat: Number(centroidLat.toFixed(6)),
        lng: Number(centroidLng.toFixed(6)),
      },
      geometry,
    };
  });
  const aspectOptions = ["south-facing", "flat", "north-facing", "west-facing"];
  const dominantAspect = aspectOptions[seed % aspectOptions.length];
  const slopePercent = Number((2.8 + (seed % 6) * 1.7).toFixed(1));
  const terrainClass =
    slopePercent >= 14 ? "steep" : slopePercent >= 7 ? "rolling" : slopePercent >= 3 ? "gentle" : "flat";
  const obstructionRisk =
    directionalPressure.south >= 0.9 ? "high" : directionalPressure.south >= 0.42 ? "moderate" : "low";
  const canopyCount = 1 + (seed % 4);
  const canopyDirectionalPressure = {
    north: Number((0.08 + (seed % 2) * 0.05).toFixed(2)),
    south: Number((0.16 + (seed % 4) * 0.07).toFixed(2)),
    east: Number((0.1 + (seed % 3) * 0.05).toFixed(2)),
    west: Number((0.14 + (seed % 5) * 0.06).toFixed(2)),
  };
  const nearbyCanopy = Array.from({ length: canopyCount }, (_, index) => {
    const distance = 12 + index * 9 + (seed % 6);
    const directionBuckets = ["west", "southwest", "south", "east"];
    const directionBucket = directionBuckets[index % directionBuckets.length];
    const centroidLat = Number((roundedLatitude + 0.00005 * (index + 1)).toFixed(6));
    const centroidLng = Number((roundedLongitude - 0.00006 * (index + 1)).toFixed(6));
    const heightMeters = Number((8 + index * 2 + (seed % 3)).toFixed(1));
    const canopyPressure = Number(((8 + index * 2) / distance).toFixed(2));
    const geometry =
      index % 2 === 0
        ? {
            type: "Point",
            coordinates: [centroidLng, centroidLat],
          }
        : {
            type: "Polygon",
            coordinates: [[
              [Number((centroidLng - 0.00008).toFixed(6)), Number((centroidLat + 0.00006).toFixed(6))],
              [Number((centroidLng + 0.00008).toFixed(6)), Number((centroidLat + 0.00006).toFixed(6))],
              [Number((centroidLng + 0.00008).toFixed(6)), Number((centroidLat - 0.00006).toFixed(6))],
              [Number((centroidLng - 0.00008).toFixed(6)), Number((centroidLat - 0.00006).toFixed(6))],
              [Number((centroidLng - 0.00008).toFixed(6)), Number((centroidLat + 0.00006).toFixed(6))],
            ]],
          };

    return {
      id: `demo-canopy-${index + 1}`,
      name: index === 0 ? "Street tree" : `Canopy ${index + 1}`,
      kind: index % 2 === 0 ? "tree" : "woodland edge",
      height_m: heightMeters,
      distance_m: Number(distance.toFixed(1)),
      direction_bucket: directionBucket,
      direction_group:
        directionBucket.includes("south")
          ? "south"
          : directionBucket.includes("north")
            ? "north"
            : directionBucket.includes("east")
              ? "east"
              : "west",
      canopy_pressure: canopyPressure,
      centroid: {
        lat: centroidLat,
        lng: centroidLng,
      },
      geometry,
    };
  });
  const canopyPressureScore = Math.max(...Object.values(canopyDirectionalPressure));
  const edgeBufferM = 4.8;
  const estimatedPlantableShare = Number(
    Math.max(
      0.18,
      Math.min(
        0.73,
        0.73 -
          Math.min((nearbyBuildings.length * 0.015) + (nearbyBuildings[0]?.shadow_pressure || 0) * 0.08, 0.18) -
          Math.min((nearbyCanopy.length * 0.01) + (nearbyCanopy[0]?.canopy_pressure || 0) * 0.07, 0.12) -
          (terrainClass === "rolling" ? 0.06 : terrainClass === "steep" ? 0.12 : 0),
      ),
    ).toFixed(2),
  );
  const openSide =
    directionalPressure.east + canopyDirectionalPressure.east <= directionalPressure.north + canopyDirectionalPressure.north
      ? "east"
      : "north";
  const primaryBuilding = nearbyBuildings[0];
  const gardenEnvelope = buildDemoGardenEnvelope({
    latitude: roundedLatitude,
    longitude: roundedLongitude,
    widthMeters: envelopeWidthMeters,
    heightMeters: envelopeHeightMeters,
    primaryBuilding,
  });
  const planningEnvelopeBounds = gardenEnvelope.bounds;
  const planningCoreBounds = {
    south: Number((planningEnvelopeBounds.south + (planningEnvelopeBounds.north - planningEnvelopeBounds.south) * 0.12).toFixed(6)),
    north: Number((planningEnvelopeBounds.north - (planningEnvelopeBounds.north - planningEnvelopeBounds.south) * 0.12).toFixed(6)),
    west: Number((planningEnvelopeBounds.west + (planningEnvelopeBounds.east - planningEnvelopeBounds.west) * 0.12).toFixed(6)),
    east: Number((planningEnvelopeBounds.east - (planningEnvelopeBounds.east - planningEnvelopeBounds.west) * 0.12).toFixed(6)),
  };
  const planningCoreAreaSqM = Number((envelopeWidthMeters * envelopeHeightMeters * 0.73).toFixed(1));
  const usableRoofAreaSquareMeters = Number(
    ((primaryBuilding?.footprint_area_square_meters || 0) * ROOF_COVERAGE_FACTOR).toFixed(1),
  );
  const usableRoofAreaSquareFeet = Number((usableRoofAreaSquareMeters * 10.7639).toFixed(1));
  const roofCapacityContext = {
    available: Boolean(primaryBuilding),
    candidate_building_id: primaryBuilding?.id || null,
    candidate_building_name: primaryBuilding?.name || null,
    candidate_building_kind: primaryBuilding?.kind || null,
    candidate_building_distance_m: primaryBuilding?.distance_m || null,
    centroid_within_match_envelope: Boolean(primaryBuilding?.centroid_within_match_envelope),
    gross_footprint_area_square_meters: primaryBuilding?.footprint_area_square_meters || null,
    gross_footprint_area_square_feet: primaryBuilding?.footprint_area_square_feet || null,
    usable_roof_area_square_meters: usableRoofAreaSquareMeters || null,
    usable_roof_area_square_feet: usableRoofAreaSquareFeet || null,
    recommended_system_size_kw: Number((usableRoofAreaSquareMeters * 0.2).toFixed(2)),
    dominant_edge_bearing: primaryBuilding?.dominant_edge_bearing || null,
    dominant_edge_length_m: primaryBuilding?.dominant_edge_length_m || null,
    confidence: matchQuality === "high" ? "high" : "medium",
    summary: `Matched building footprint suggests about ${Math.round(
      primaryBuilding?.footprint_area_square_feet || 0,
    ).toLocaleString()} sq ft of gross roof area, roughly ${Math.round(
      usableRoofAreaSquareFeet || 0,
    ).toLocaleString()} sq ft of usable solar area, and about ${(
      usableRoofAreaSquareMeters * 0.2
    ).toFixed(1)} kW of baseline capacity.`,
    model_note:
      "Roof-capacity inference is conservative and uses the matched building footprint plus a baseline usable-roof allowance.",
  };
  const parcelIntelligence = {
    available: true,
    source: "demo-geocoder-envelope-and-building-footprints",
    parcel: {
      parcel_id: null,
      source: bounds ? "geocoder-match-envelope" : "synthetic-planning-envelope",
      label: "Parcel candidate",
      certified_boundary: false,
      centroid: {
        lat: roundedLatitude,
        lng: roundedLongitude,
      },
      area_square_meters: Number((envelopeWidthMeters * envelopeHeightMeters).toFixed(1)),
      area_square_feet: Number((envelopeWidthMeters * envelopeHeightMeters * 10.7639).toFixed(0)),
      bounds: planningEnvelopeBounds,
      geometry: {
        type: "Polygon",
        coordinates: [[
          [planningEnvelopeBounds.west, planningEnvelopeBounds.north],
          [planningEnvelopeBounds.east, planningEnvelopeBounds.north],
          [planningEnvelopeBounds.east, planningEnvelopeBounds.south],
          [planningEnvelopeBounds.west, planningEnvelopeBounds.south],
          [planningEnvelopeBounds.west, planningEnvelopeBounds.north],
        ]],
      },
    },
    primary_structure: primaryBuilding
      ? {
          candidate_id: primaryBuilding.id,
          building_id: primaryBuilding.id,
          name: primaryBuilding.name,
          kind: primaryBuilding.kind,
          confidence: matchQuality === "high" ? "high" : "medium",
          confidence_score: matchQuality === "high" ? 90 : 74,
          reasons: [
            "inside parcel candidate",
            "largest mapped footprint",
            "close to address anchor",
            "primary-use building tag",
          ],
          penalties: [],
          footprint_area_square_meters: primaryBuilding.footprint_area_square_meters,
          footprint_area_square_feet: primaryBuilding.footprint_area_square_feet,
          distance_m: primaryBuilding.distance_m,
          centroid: primaryBuilding.centroid,
          geometry: primaryBuilding.geometry,
        }
      : null,
    structure_candidates: nearbyBuildings.slice(0, 4).map((building, index) => ({
      candidate_id: building.id,
      building_id: building.id,
      name: building.name,
      kind: building.kind,
      confidence: index === 0 ? "high" : "medium",
      confidence_score: Math.max(48, 90 - index * 16),
      reasons: index === 0 ? ["inside parcel candidate", "largest mapped footprint"] : ["mapped nearby footprint"],
      penalties: index === 0 ? [] : ["lower ranked than primary candidate"],
      footprint_area_square_meters: building.footprint_area_square_meters,
      footprint_area_square_feet: building.footprint_area_square_feet,
      distance_m: building.distance_m,
      centroid: building.centroid,
      geometry: building.geometry,
    })),
    structure_count: nearbyBuildings.length,
    primary_structure_confidence: matchQuality === "high" ? "high" : "medium",
    primary_structure_confidence_score: matchQuality === "high" ? 90 : 74,
    feature_coverage: {
      solar: {
        status: "ready",
        summary: "Use the primary structure as the roof extraction candidate before drawn roof refinement.",
      },
      garden: {
        status: "ready",
        summary: "Use the parcel candidate and primary structure to place the siting core away from the street-side building.",
      },
      space_weather: {
        status: "ready",
        summary: "Use the parcel candidate to label the localized property center for live sunlight and space-weather context.",
      },
    },
    summary: `Primary structure confidence is ${matchQuality === "high" ? 90 : 74}% from demo parcel intelligence.`,
    model_note:
      "This is parcel intelligence, not a certified cadastral boundary. Demo mode scores mapped building footprints inside the address match envelope.",
  };
  const treeCanopyContext = {
    source: "demo",
    canopy_count: canopyCount,
    coverage_class: canopyCount >= 4 ? "dense" : canopyCount >= 2 ? "mixed" : "light",
    nearby_canopy: nearbyCanopy,
    nearest_canopy: nearbyCanopy[0],
    directional_pressure: canopyDirectionalPressure,
    strongest_direction: Object.entries(canopyDirectionalPressure).sort((left, right) => right[1] - left[1])[0]?.[0] || null,
    strongest_pressure: Math.max(...Object.values(canopyDirectionalPressure)),
    summary: `${canopyCount} mapped demo canopy features are available for garden shade scoring.`,
    model_note:
      "Demo canopy context behaves like the production tree-canopy context but does not come from live map data.",
  };
  const gardenSunContext = {
    available: true,
    source: "demo-property-context-derived-garden-sun",
    shade_risk: obstructionRisk,
    open_side: openSide,
    terrain_bias:
      dominantAspect === "north-facing"
        ? "less solar-favored"
        : dominantAspect === "south-facing"
          ? "more solar-favored"
          : "mostly neutral",
    terrain_limit: terrainClass === "rolling" ? "moderate" : terrainClass === "steep" ? "high" : "low",
    directional_shade_pressure: {
      north: Number((directionalPressure.north + canopyDirectionalPressure.north * 1.15).toFixed(2)),
      south: Number((directionalPressure.south + canopyDirectionalPressure.south * 1.15).toFixed(2)),
      east: Number((directionalPressure.east + canopyDirectionalPressure.east * 1.15).toFixed(2)),
      west: Number((directionalPressure.west + canopyDirectionalPressure.west * 1.15).toFixed(2)),
    },
    strongest_shade_direction: treeCanopyContext.strongest_direction,
    strongest_shade_pressure: treeCanopyContext.strongest_pressure,
    cloud_adjustment: {
      status: "uses-property-climate-when-loaded",
      source: "open-meteo-historical-shortwave-radiation",
      summary:
        "Garden zone sunlight is adjusted with monthly historical shortwave radiation after property climate loads.",
    },
    zone_model_inputs: [
      "garden patch geometry",
      "tree canopy pressure",
      "building obstruction pressure",
      "terrain bias",
      "parcel siting core",
      "historical monthly shortwave radiation",
    ],
    summary: `Garden sunlight context reads ${obstructionRisk} shade risk with cloud-adjusted climate hooks ready.`,
    model_note:
      "Demo garden sun context combines local obstruction cues with cloud-adjusted climate history in the frontend zone model.",
  };

  return {
    context_version: "property-context-v4",
    latitude: roundedLatitude,
    longitude: roundedLongitude,
    match_quality: matchQuality || "high",
    match_envelope: {
      bounds: envelope,
      width_m: envelopeWidthMeters,
      height_m: envelopeHeightMeters,
      source: bounds ? "geocoder-match-envelope" : "synthetic-planning-envelope",
      label: bounds ? "Geocoder match envelope" : "Planning envelope",
    },
    parcel_intelligence: parcelIntelligence,
    parcel_context: {
      source: "building-anchored-planning-envelope",
      label: "Garden planning envelope",
      bounds: planningEnvelopeBounds,
      gross_area_sq_m: Number((envelopeWidthMeters * envelopeHeightMeters).toFixed(1)),
      gross_area_sq_ft: Number((envelopeWidthMeters * envelopeHeightMeters * 10.7639).toFixed(0)),
      shape_class: "compact",
      edge_buffer_m: edgeBufferM,
      planning_core_bounds: planningCoreBounds,
      planning_core_area_sq_m: planningCoreAreaSqM,
      planning_core_area_sq_ft: Number((planningCoreAreaSqM * 10.7639).toFixed(0)),
      planning_core_share: 0.73,
      estimated_plantable_share: estimatedPlantableShare,
      estimated_plantable_area_sq_m: Number(((envelopeWidthMeters * envelopeHeightMeters) * estimatedPlantableShare).toFixed(1)),
      estimated_plantable_area_sq_ft: Number(((envelopeWidthMeters * envelopeHeightMeters) * estimatedPlantableShare * 10.7639).toFixed(0)),
      terrain_limit: terrainClass === "rolling" ? "moderate" : terrainClass === "steep" ? "high" : "low",
      open_side: openSide,
      directional_open_score: {
        north: Number((1.65 - directionalPressure.north - canopyDirectionalPressure.north).toFixed(2)),
        south: Number((1.65 - directionalPressure.south - canopyDirectionalPressure.south).toFixed(2)),
        east: Number((1.65 - directionalPressure.east - canopyDirectionalPressure.east).toFixed(2)),
        west: Number((1.65 - directionalPressure.west - canopyDirectionalPressure.west).toFixed(2)),
      },
      focus_anchor: gardenEnvelope.focusAnchor,
      summary: `Planning envelope covers about ${Number((envelopeWidthMeters * envelopeHeightMeters * 10.7639).toFixed(0))} sq ft. An inset planning core keeps about ${Number((planningCoreAreaSqM * 10.7639).toFixed(0))} sq ft away from edge effects, with the most open side looking ${openSide}. The envelope is shifted toward the ${gardenEnvelope.focusAnchor?.garden_side || "yard"} side of the matched building to pull away from the street-side address point.`,
    },
    building_context: {
      source: "demo",
      search_radius_m: 82,
      building_count: buildingCount,
      nearby_buildings: nearbyBuildings,
      nearest_building: nearbyBuildings[0],
      directional_pressure: directionalPressure,
      obstruction_risk: obstructionRisk,
      summary: `${buildingCount} nearby building footprints found. The strongest structure pressure sits on the south side of the property.`,
    },
    canopy_context: {
      source: "demo",
      search_radius_m: 82,
      canopy_count: canopyCount,
      nearby_canopy: nearbyCanopy,
      nearest_canopy: nearbyCanopy[0],
      directional_pressure: canopyDirectionalPressure,
      obstruction_risk:
        canopyPressureScore >= 0.55 ? "high" : canopyPressureScore >= 0.3 ? "moderate" : "low",
      summary: `${canopyCount} nearby tree or canopy features found in demo mode.`,
    },
    tree_canopy_context: treeCanopyContext,
    terrain_context: {
      source: "demo",
      center_elevation_m: 158 + (seed % 12),
      local_relief_m: Number((4.2 + (seed % 5) * 2.1).toFixed(1)),
      dominant_aspect: dominantAspect,
      slope_percent: slopePercent,
      terrain_class: terrainClass,
      sample_radius_m: 34,
      samples: [],
      summary: `Local terrain reads as ${terrainClass} with a ${dominantAspect} bias.`,
    },
    shade_context: {
      obstruction_risk: obstructionRisk,
      building_pressure_score: Math.max(...Object.values(directionalPressure)),
      canopy_pressure_score: canopyPressureScore,
      terrain_bias:
        dominantAspect === "north-facing"
          ? "less solar-favored"
          : dominantAspect === "south-facing"
            ? "more solar-favored"
            : "mostly neutral",
      summary: `Building, vegetation, and terrain cues read as ${obstructionRisk} obstruction risk.`,
    },
    garden_sun_context: gardenSunContext,
    roof_capacity_context: roofCapacityContext,
    summary: `${buildingCount} nearby building footprints and ${canopyCount} canopy features found. Local terrain reads as ${terrainClass} with a ${dominantAspect} bias. Planning envelope covers about ${Number((envelopeWidthMeters * envelopeHeightMeters * 10.7639).toFixed(0))} sq ft. ${roofCapacityContext.summary} ${parcelIntelligence.summary}`,
    model_note:
      "This context layer uses nearby buildings, mapped vegetation, terrain cues, a building-anchored garden planning envelope, and shared parcel intelligence derived from the address-match envelope. Fences and parcel-certified boundaries are not modeled yet.",
  };
}

export async function fetchPropertyPreview(address) {
  if (demoMode) {
    return buildDemoPropertyPreview(address);
  }

  return request("/api/property-preview", address);
}

export async function reverseGeocodeCoordinates(coordinates) {
  if (demoMode) {
    return buildDemoBrowserLocationPreview(coordinates);
  }

  return request("/api/reverse-geocode", coordinates);
}

export async function fetchSpaceWeather(coordinates, options = {}) {
  if (demoMode) {
    return buildDemoSpaceWeather(coordinates);
  }

  return request("/api/space-weather", {
    ...coordinates,
    force_refresh: Boolean(options.forceRefresh),
  });
}

export async function fetchSpaceWeatherHistory(coordinates, options = {}) {
  if (demoMode) {
    return buildDemoSpaceWeatherHistory(coordinates, {
      days: options.days,
      eventTypes: options.eventTypes,
      minSeverity: options.minSeverity,
      limit: options.limit,
    });
  }

  return request("/api/space-weather/history", {
    ...coordinates,
    days: options.days ?? 7,
    event_types: options.eventTypes ?? undefined,
    min_severity: options.minSeverity ?? "low",
    limit: options.limit ?? 100,
    force_refresh: Boolean(options.forceRefresh),
  });
}

export async function fetchSurfaceIrradiance(coordinates, options = {}) {
  if (demoMode) {
    return buildDemoSurfaceIrradiance({
      ...coordinates,
      guid: options.guid,
    });
  }

  return request("/api/surface-irradiance", {
    ...coordinates,
    guid: options.guid ?? null,
    force_refresh: Boolean(options.forceRefresh),
  });
}

export async function fetchGardenCropCatalog() {
  if (demoMode) {
    return {
      catalog_id: "demo-unavailable",
      version: "unavailable",
      model_note:
        "Garden crop catalog persistence is only available when the backend API is running.",
      source_basis: [],
      crops: [],
    };
  }

  return request("/api/garden-crop-catalog", {});
}

export async function fetchPropertyClimate(coordinates) {
  if (demoMode) {
    return buildDemoPropertyClimate(coordinates);
  }

  return request("/api/property-climate", coordinates);
}

export async function fetchPropertyContext({ latitude, longitude, bounds, matchQuality }) {
  if (demoMode) {
    return buildDemoPropertyContext({ latitude, longitude, bounds, matchQuality });
  }

  return request("/api/property-context", {
    latitude,
    longitude,
    bounds,
    match_quality: matchQuality,
  });
}

export async function findPropertyRecordByAddress(address) {
  if (demoMode) {
    return findDemoPropertyRecordByAddress(address);
  }

  const response = await request("/api/property-record/find", address);
  return response.record || null;
}

export async function upsertPropertyRecord({
  guid,
  address,
  propertyPreview,
  propertyContext,
  propertyClimate,
  roofSelection,
  gardenZones,
  gardenPlantObservations,
}) {
  if (demoMode) {
    return upsertDemoPropertyRecord({
      guid,
      address,
      propertyPreview,
      propertyContext,
      propertyClimate,
      roofSelection,
      gardenZones,
      gardenPlantObservations,
    });
  }

  return request("/api/property-record", {
    guid,
    address,
    property_preview: propertyPreview,
    property_context: propertyContext,
    property_climate: propertyClimate,
    roof_selection: roofSelection,
    garden_zones: gardenZones,
    garden_plant_observations: gardenPlantObservations,
  });
}

export async function listPropertyRecords({ maxItems = 8, requireGardenZones = false } = {}) {
  if (demoMode) {
    return listDemoPropertyRecords({ maxItems, requireGardenZones });
  }

  const response = await request("/api/property-record/recent", {
    max_items: maxItems,
    require_garden_zones: requireGardenZones,
  });
  return response.records || [];
}

export async function fetchSolarEstimate(formValues) {
  if (demoMode) {
    return buildDemoEstimate(formValues);
  }

  const {
    guid,
    roofSelection,
    system_size,
    panel_efficiency,
    electricity_rate,
    electricity_rate_mode,
    installation_cost_per_watt,
  } = formValues;

  if (!guid) {
    throw new Error("Locate the property first.");
  }

  return request("/api/solar-potential", {
    guid,
    system_size: roofSelection?.recommendedKw ?? system_size ?? null,
    panel_efficiency,
    electricity_rate,
    electricity_rate_mode,
    installation_cost_per_watt,
    roof_selection: roofSelection ?? null,
  });
}

export async function saveSolarReport({
  guid,
  reportName,
  system_size,
  panel_efficiency,
  electricity_rate,
  electricity_rate_mode,
  installation_cost_per_watt,
  roofSelection,
}) {
  if (demoMode) {
    return saveDemoSolarReport({
      guid,
      reportName,
      system_size,
      panel_efficiency,
      electricity_rate,
      electricity_rate_mode,
      installation_cost_per_watt,
      roofSelection,
    });
  }

  return request("/api/solar-report", {
    guid,
    report_name: reportName,
    system_size,
    panel_efficiency,
    electricity_rate,
    electricity_rate_mode,
    installation_cost_per_watt,
    roof_selection: roofSelection ?? null,
  });
}

export async function createSolarQuote({ guid, reportId }) {
  if (demoMode) {
    return createDemoSolarQuote({ guid, reportId });
  }

  const response = await fetch(`${apiBaseUrl}/api/solar-quote`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      guid,
      report_id: reportId,
    }),
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.detail || "Unable to create homeowner quote");
  }

  return data;
}

export async function fetchSolarQuote(quoteId) {
  if (demoMode) {
    return fetchDemoSolarQuote(quoteId);
  }

  const response = await fetch(`${apiBaseUrl}/api/solar-quote/${quoteId}`, {
    headers: {
      Accept: "application/json",
    },
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.detail || "Unable to load homeowner quote");
  }

  return data;
}

export async function submitSolarQuoteLead(quoteId, payload) {
  if (demoMode) {
    return submitDemoSolarQuoteLead(quoteId, payload);
  }

  const response = await fetch(`${apiBaseUrl}/api/solar-quote/${quoteId}/lead`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.detail || "Unable to submit installer follow-up request");
  }

  return data;
}

export { apiBaseUrl };
