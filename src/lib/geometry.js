import { defaultCareCadenceId, defaultZonePurposeId } from "./gardenZonePlanning.js";

const EARTH_RADIUS_METERS = 6371000;
const SQ_METERS_TO_SQ_FEET = 10.7639;
const FEET_TO_METERS = 0.3048;
const DEFAULT_ROOF_SETBACK_FEET = 3;
const MAX_ROOF_SETBACK_FEET = 12;

function roundCoordinate(value) {
  return Number(value.toFixed(6));
}

export function normalizeMapPoint(latlng) {
  return {
    lat: roundCoordinate(latlng.lat),
    lng: roundCoordinate(latlng.lng),
  };
}

export function buildPolygonGeometry(points) {
  if (points.length < 3) {
    return null;
  }

  const ring = [...points, points[0]].map((point) => [point.lng, point.lat]);

  return {
    type: "Polygon",
    coordinates: [ring],
  };
}

export function getPolygonPoints(geometry) {
  const ring = geometry?.type === "Polygon" ? geometry.coordinates?.[0] : null;

  if (!Array.isArray(ring) || ring.length < 4) {
    return [];
  }

  const points = ring.map(([lng, lat]) => normalizeMapPoint({ lat, lng }));
  const [firstPoint, ...rest] = points;
  const lastPoint = points[points.length - 1];

  if (lastPoint && firstPoint.lat === lastPoint.lat && firstPoint.lng === lastPoint.lng) {
    return rest.slice(0, -1).length ? [firstPoint, ...rest.slice(0, -1)] : [firstPoint];
  }

  return points;
}

export function buildLeafletPositions(pointsOrGeometry) {
  const points = Array.isArray(pointsOrGeometry)
    ? pointsOrGeometry
    : getPolygonPoints(pointsOrGeometry);

  return points.map((point) => [point.lat, point.lng]);
}

export function polygonCentroid(points) {
  if (!points.length) {
    return null;
  }

  const totals = points.reduce(
    (accumulator, point) => ({
      lat: accumulator.lat + point.lat,
      lng: accumulator.lng + point.lng,
    }),
    { lat: 0, lng: 0 },
  );

  return {
    lat: totals.lat / points.length,
    lng: totals.lng / points.length,
  };
}

function projectPoint(point, originLatitudeRadians) {
  const latitudeRadians = (point.lat * Math.PI) / 180;
  const longitudeRadians = (point.lng * Math.PI) / 180;

  return {
    x: EARTH_RADIUS_METERS * longitudeRadians * Math.cos(originLatitudeRadians),
    y: EARTH_RADIUS_METERS * latitudeRadians,
  };
}

export function polygonAreaSquareMeters(points) {
  if (points.length < 3) {
    return 0;
  }

  const centroid = polygonCentroid(points);
  const originLatitudeRadians = ((centroid?.lat || 0) * Math.PI) / 180;
  const projectedPoints = points.map((point) => projectPoint(point, originLatitudeRadians));

  let area = 0;

  for (let index = 0; index < projectedPoints.length; index += 1) {
    const current = projectedPoints[index];
    const next = projectedPoints[(index + 1) % projectedPoints.length];
    area += current.x * next.y - next.x * current.y;
  }

  return Math.abs(area) / 2;
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function feetToMeters(value) {
  return Number(value || 0) * FEET_TO_METERS;
}

function normalizeAzimuth(value) {
  const normalized = Number(value || 0) % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

function angularDistanceDegrees(left, right) {
  const difference = Math.abs(normalizeAzimuth(left) - normalizeAzimuth(right));
  return Math.min(difference, 360 - difference);
}

function normalizeRoofSetbackFeet(value, fallback = DEFAULT_ROOF_SETBACK_FEET) {
  if (value == null || Number.isNaN(Number(value))) {
    return fallback;
  }

  return Number(clamp(Number(value), 0, MAX_ROOF_SETBACK_FEET).toFixed(1));
}

function polygonPerimeterMeters(points) {
  if (points.length < 2) {
    return 0;
  }

  const centroid = polygonCentroid(points);
  const originLatitudeRadians = ((centroid?.lat || 0) * Math.PI) / 180;
  const projectedPoints = points.map((point) => projectPoint(point, originLatitudeRadians));

  let perimeter = 0;
  for (let index = 0; index < projectedPoints.length; index += 1) {
    const current = projectedPoints[index];
    const next = projectedPoints[(index + 1) % projectedPoints.length];
    perimeter += Math.hypot(next.x - current.x, next.y - current.y);
  }

  return perimeter;
}

function segmentBearingDegrees(pointA, pointB) {
  const latitudeARadians = (pointA.lat * Math.PI) / 180;
  const latitudeBRadians = (pointB.lat * Math.PI) / 180;
  const longitudeDelta = ((pointB.lng - pointA.lng) * Math.PI) / 180;

  const xValue = Math.sin(longitudeDelta) * Math.cos(latitudeBRadians);
  const yValue =
    Math.cos(latitudeARadians) * Math.sin(latitudeBRadians) -
    Math.sin(latitudeARadians) * Math.cos(latitudeBRadians) * Math.cos(longitudeDelta);

  return normalizeAzimuth((Math.atan2(xValue, yValue) * 180) / Math.PI);
}

function resolveDominantRoofEdge(points) {
  if (points.length < 2) {
    return null;
  }

  const centroid = polygonCentroid(points);
  const originLatitudeRadians = ((centroid?.lat || 0) * Math.PI) / 180;
  const projectedPoints = points.map((point) => projectPoint(point, originLatitudeRadians));
  let longestEdge = null;

  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    const nextPoint = points[(index + 1) % points.length];
    const projectedPoint = projectedPoints[index];
    const projectedNextPoint = projectedPoints[(index + 1) % projectedPoints.length];
    const edgeLengthMeters = Math.hypot(
      projectedNextPoint.x - projectedPoint.x,
      projectedNextPoint.y - projectedPoint.y,
    );

    if (edgeLengthMeters < 1) {
      continue;
    }

    const edge = {
      bearing: segmentBearingDegrees(point, nextPoint),
      lengthMeters: Number(edgeLengthMeters.toFixed(1)),
    };

    if (!longestEdge || edge.lengthMeters > longestEdge.lengthMeters) {
      longestEdge = edge;
    }
  }

  return longestEdge;
}

function azimuthToFacingLabel(azimuth) {
  const normalized = normalizeAzimuth(azimuth);

  if (normalized < 22.5 || normalized >= 337.5) {
    return "North";
  }
  if (normalized < 67.5) {
    return "Northeast";
  }
  if (normalized < 112.5) {
    return "East";
  }
  if (normalized < 157.5) {
    return "Southeast";
  }
  if (normalized < 202.5) {
    return "South";
  }
  if (normalized < 247.5) {
    return "Southwest";
  }
  if (normalized < 292.5) {
    return "West";
  }
  return "Northwest";
}

function calculateUsableAreaSquareMeters(points, setbackFeet) {
  const grossAreaSquareMeters = polygonAreaSquareMeters(points);
  if (!grossAreaSquareMeters) {
    return 0;
  }

  const setbackMeters = feetToMeters(setbackFeet);
  if (!setbackMeters) {
    return grossAreaSquareMeters;
  }

  const perimeterMeters = polygonPerimeterMeters(points);
  const insetArea = grossAreaSquareMeters - perimeterMeters * setbackMeters + Math.PI * setbackMeters * setbackMeters;
  return Math.max(0, insetArea);
}

export function squareMetersToSquareFeet(value) {
  return value * SQ_METERS_TO_SQ_FEET;
}

function estimateRoofCapacityKw(areaSquareFeet, minimum = 0) {
  if (!areaSquareFeet) {
    return 0;
  }

  return Number(clamp(areaSquareFeet / 95, minimum, 18).toFixed(1));
}

function buildRoofPlaneSummary({
  points,
  index,
  id,
  name,
  setbackFeet,
  fallbackRecommendedKw = null,
}) {
  const geometry = buildPolygonGeometry(points);
  const centroid = polygonCentroid(points);
  const areaSquareMeters = Number(polygonAreaSquareMeters(points).toFixed(1));
  const areaSquareFeet = Math.round(squareMetersToSquareFeet(areaSquareMeters));
  const normalizedSetbackFeet = normalizeRoofSetbackFeet(setbackFeet);
  const usableAreaSquareMeters = Number(
    calculateUsableAreaSquareMeters(points, normalizedSetbackFeet).toFixed(1),
  );
  const usableAreaSquareFeet = Math.round(squareMetersToSquareFeet(usableAreaSquareMeters));
  const setbackAreaSquareMeters = Number(
    Math.max(0, areaSquareMeters - usableAreaSquareMeters).toFixed(1),
  );
  const setbackAreaSquareFeet = Math.max(0, areaSquareFeet - usableAreaSquareFeet);
  const dominantEdge = resolveDominantRoofEdge(points);
  const candidateA = dominantEdge ? normalizeAzimuth(dominantEdge.bearing + 90) : 180;
  const candidateB = dominantEdge ? normalizeAzimuth(dominantEdge.bearing - 90) : 180;
  const assumedAzimuth =
    angularDistanceDegrees(candidateA, 180) <= angularDistanceDegrees(candidateB, 180)
      ? candidateA
      : candidateB;

  return {
    id: id || `roof-plane-${Date.now()}-${index}`,
    name: name || `Roof plane ${index + 1}`,
    geometry,
    centroid,
    areaSquareMeters,
    areaSquareFeet,
    usableAreaSquareMeters,
    usableAreaSquareFeet,
    setbackAreaSquareMeters,
    setbackAreaSquareFeet,
    setbackFeet: normalizedSetbackFeet,
    dominantEdgeBearing: dominantEdge?.bearing ?? null,
    dominantEdgeLengthMeters: dominantEdge?.lengthMeters ?? null,
    assumedAzimuth: Number(assumedAzimuth.toFixed(1)),
    facingLabel: azimuthToFacingLabel(assumedAzimuth),
    recommendedKw:
      fallbackRecommendedKw != null
        ? Number(Number(fallbackRecommendedKw).toFixed(1))
        : estimateRoofCapacityKw(usableAreaSquareFeet),
  };
}

export function buildRoofPlane(points, index, options = {}) {
  return buildRoofPlaneSummary({
    points,
    index,
    id: options.id,
    name: options.name,
    setbackFeet:
      options.setbackFeet == null ? DEFAULT_ROOF_SETBACK_FEET : options.setbackFeet,
    fallbackRecommendedKw: options.recommendedKw,
  });
}

function weightedCentroid(planes) {
  if (!planes.length) {
    return null;
  }

  const totals = planes.reduce(
    (accumulator, plane) => {
      const weight = Number(plane.usableAreaSquareMeters || plane.areaSquareMeters || 0) || 1;
      return {
        lat: accumulator.lat + (plane.centroid?.lat || 0) * weight,
        lng: accumulator.lng + (plane.centroid?.lng || 0) * weight,
        weight: accumulator.weight + weight,
      };
    },
    { lat: 0, lng: 0, weight: 0 },
  );

  if (!totals.weight) {
    return planes[0]?.centroid || null;
  }

  return {
    lat: Number((totals.lat / totals.weight).toFixed(6)),
    lng: Number((totals.lng / totals.weight).toFixed(6)),
  };
}

export function buildRoofSelectionFromPlanes(planes) {
  if (!planes.length) {
    return null;
  }

  const normalizedPlanes = planes.map((plane, index) =>
    buildRoofPlaneSummary({
      points: getPolygonPoints(plane.geometry),
      index,
      id: plane.id,
      name: plane.name,
      setbackFeet: plane.setbackFeet,
      fallbackRecommendedKw: plane.recommendedKw,
    }),
  );
  const grossAreaSquareMeters = Number(
    normalizedPlanes.reduce((total, plane) => total + Number(plane.areaSquareMeters || 0), 0).toFixed(1),
  );
  const usableAreaSquareMeters = Number(
    normalizedPlanes.reduce((total, plane) => total + Number(plane.usableAreaSquareMeters || 0), 0).toFixed(1),
  );
  const setbackAreaSquareMeters = Number(
    Math.max(0, grossAreaSquareMeters - usableAreaSquareMeters).toFixed(1),
  );
  const grossAreaSquareFeet = Math.round(squareMetersToSquareFeet(grossAreaSquareMeters));
  const usableAreaSquareFeet = Math.round(squareMetersToSquareFeet(usableAreaSquareMeters));
  const setbackAreaSquareFeet = Math.max(0, grossAreaSquareFeet - usableAreaSquareFeet);
  const dominantPlane =
    [...normalizedPlanes].sort(
      (left, right) =>
        Number(right.usableAreaSquareMeters || right.areaSquareMeters || 0) -
        Number(left.usableAreaSquareMeters || left.areaSquareMeters || 0),
    )[0] || normalizedPlanes[0];

  return {
    geometry: dominantPlane?.geometry || normalizedPlanes[0]?.geometry || null,
    centroid: weightedCentroid(normalizedPlanes),
    areaSquareMeters: grossAreaSquareMeters,
    areaSquareFeet: grossAreaSquareFeet,
    usableAreaSquareMeters,
    usableAreaSquareFeet,
    setbackAreaSquareMeters,
    setbackAreaSquareFeet,
    recommendedKw: estimateRoofCapacityKw(usableAreaSquareFeet, 1.5),
    planeCount: normalizedPlanes.length,
    dominantPlaneId: dominantPlane?.id || null,
    planes: normalizedPlanes,
  };
}

export function normalizeRoofSelection(selection) {
  if (!selection) {
    return null;
  }

  if (Array.isArray(selection.planes) && selection.planes.length) {
    return buildRoofSelectionFromPlanes(selection.planes);
  }

  const points = getPolygonPoints(selection.geometry);
  if (!points.length) {
    return null;
  }

  const singlePlane = buildRoofPlaneSummary({
    points,
    index: 0,
    id: selection.id,
    name: selection.name || "Roof plane 1",
    setbackFeet: selection.setbackFeet ?? 0,
    fallbackRecommendedKw: selection.recommendedKw,
  });

  return buildRoofSelectionFromPlanes([singlePlane]);
}

export function appendRoofPlane(points, existingSelection) {
  const currentSelection = normalizeRoofSelection(existingSelection);
  const nextIndex = currentSelection?.planes?.length || 0;
  const nextPlane = buildRoofPlane(points, nextIndex);
  return buildRoofSelectionFromPlanes([...(currentSelection?.planes || []), nextPlane]);
}

export function removeRoofPlane(selection, planeId) {
  const currentSelection = normalizeRoofSelection(selection);
  if (!currentSelection) {
    return null;
  }

  const nextPlanes = currentSelection.planes.filter((plane) => plane.id !== planeId);
  return buildRoofSelectionFromPlanes(nextPlanes);
}

export function updateRoofPlaneSetback(selection, planeId, setbackFeet) {
  const currentSelection = normalizeRoofSelection(selection);
  if (!currentSelection) {
    return null;
  }

  const nextPlanes = currentSelection.planes.map((plane, index) =>
    plane.id === planeId
      ? buildRoofPlaneSummary({
          points: getPolygonPoints(plane.geometry),
          index,
          id: plane.id,
          name: plane.name,
          setbackFeet,
          fallbackRecommendedKw: null,
        })
      : plane,
  );
  return buildRoofSelectionFromPlanes(nextPlanes);
}

export function buildGardenZone(points, index) {
  const geometry = buildPolygonGeometry(points);
  const areaSquareMeters = polygonAreaSquareMeters(points);
  const areaSquareFeet = Math.round(squareMetersToSquareFeet(areaSquareMeters));

  return {
    id: `garden-zone-${Date.now()}-${index}`,
    name: `Garden zone ${index + 1}`,
    geometry,
    centroid: polygonCentroid(points),
    areaSquareMeters: Number(areaSquareMeters.toFixed(1)),
    areaSquareFeet,
    observedShadeProfile: "auto",
    zonePurposeId: defaultZonePurposeId,
    careCadenceId: defaultCareCadenceId,
  };
}
