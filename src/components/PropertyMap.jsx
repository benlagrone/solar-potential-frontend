import { useEffect, useMemo, useState } from "react";
import {
  CircleMarker,
  MapContainer,
  Polygon,
  Popup,
  Polyline,
  Rectangle,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { buildLeafletPositions, normalizeMapPoint } from "../lib/geometry.js";

const defaultCenter = [39.8283, -98.5795];
const gardenZonePalette = ["#1f6c5c", "#4a8f6a", "#b8843b", "#346b93"];
const parcelScaleBoundsThreshold = 0.0009;
const earthRadiusMeters = 6371000;
const defaultEnvelopeHalfWidthMeters = 24;
const defaultEnvelopeHalfHeightMeters = 24;
const yardScaleEnvelopeMaxWidthMeters = 90;
const yardScaleEnvelopeMaxHeightMeters = 75;
const nearestBuildingViewportMaxDistanceMeters = 65;
const nearestBuildingViewportPaddingMeters = 18;

const mapStyles = {
  streets: {
    label: "Street",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    focusZoom: 22,
    maxNativeZoom: 19,
    maxZoom: 22,
  },
  satellite: {
    label: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution:
      'Sources: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    focusZoom: 18,
    maxNativeZoom: 18,
    maxZoom: 20,
  },
  terrain: {
    label: "Terrain",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
    attribution:
      'Sources: Esri, HERE, Garmin, Intermap, INCREMENT P, GEBCO, USGS, FAO, NPS, NRCan, GeoBase, IGN, Kadaster NL, Ordnance Survey, Esri Japan, METI, Mapwithyou, NOSTRA, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, and the GIS User Community',
    focusZoom: 18,
    maxNativeZoom: 18,
    maxZoom: 20,
  },
};

function getDefaultStyleId(mode) {
  if (mode === "garden") {
    return "satellite";
  }

  if (mode === "space-weather") {
    return "terrain";
  }

  return "streets";
}

function formatLabel(value) {
  return String(value || "unknown")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatPressureValue(value) {
  const normalized = Number(value || 0);
  return Number.isFinite(normalized) ? normalized.toFixed(2) : "0.00";
}

function getPressureTone(value) {
  const normalized = Number(value || 0);

  if (normalized >= 1.35) {
    return "alert";
  }

  if (normalized >= 0.55) {
    return "watch";
  }

  if (normalized > 0) {
    return "low";
  }

  return "neutral";
}

function buildCombinedDirectionalPressure(propertyContext) {
  const buildingPressure = propertyContext?.building_context?.directional_pressure || {};
  const canopyPressure = propertyContext?.canopy_context?.directional_pressure || {};

  return {
    north: (buildingPressure.north || 0) + (canopyPressure.north || 0),
    east: (buildingPressure.east || 0) + (canopyPressure.east || 0),
    south: (buildingPressure.south || 0) + (canopyPressure.south || 0),
    west: (buildingPressure.west || 0) + (canopyPressure.west || 0),
  };
}

function getStrongestDirection(pressureByDirection) {
  const entries = Object.entries(pressureByDirection || {});
  if (!entries.length) {
    return "south";
  }

  return entries.reduce(
    (best, current) => (current[1] > best[1] ? current : best),
    entries[0],
  )[0];
}

function buildNearestContextFeatures(propertyContext) {
  const nearestBuilding = propertyContext?.building_context?.nearest_building || null;
  const nearestCanopy = propertyContext?.canopy_context?.nearest_canopy || null;
  const nearestFeatures = [
    nearestBuilding
      ? {
          id: nearestBuilding.id,
          label: nearestBuilding.name || "Nearby building",
          type: "structure",
          distance_m: nearestBuilding.distance_m,
          direction: nearestBuilding.direction_bucket,
          height_m: nearestBuilding.height_m,
        }
      : null,
    nearestCanopy
      ? {
          id: nearestCanopy.id,
          label: nearestCanopy.name || "Nearby canopy",
          type: "canopy",
          distance_m: nearestCanopy.distance_m,
          direction: nearestCanopy.direction_bucket,
          height_m: nearestCanopy.height_m,
        }
      : null,
  ].filter(Boolean);

  nearestFeatures.sort((left, right) => (left.distance_m || Infinity) - (right.distance_m || Infinity));
  return nearestFeatures;
}

function DirectionPressureCell({ direction, value, strongestDirection }) {
  const tone = getPressureTone(value);
  const isStrongest = strongestDirection === direction;

  return (
    <div
      className={[
        "sun-pressure-cell",
        `sun-pressure-cell-${tone}`,
        isStrongest ? "sun-pressure-cell-strongest" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="sun-pressure-direction">{direction.slice(0, 1).toUpperCase()}</span>
      <strong>{formatPressureValue(value)}</strong>
      <span>{formatLabel(direction)}</span>
    </div>
  );
}

function MapContextInsights({ propertyContext }) {
  if (!propertyContext) {
    return null;
  }

  const pressureByDirection = buildCombinedDirectionalPressure(propertyContext);
  const strongestDirection = getStrongestDirection(pressureByDirection);
  const nearestFeatures = buildNearestContextFeatures(propertyContext);
  const nearestFeature = nearestFeatures[0] || null;
  const terrain = propertyContext.terrain_context || {};
  const shadeContext = propertyContext.shade_context || {};

  return (
    <div className="map-insight-grid">
      <article className="map-insight-card">
        <div className="map-insight-heading">
          <div>
            <span className="map-insight-label">Sun pressure</span>
            <strong>Directional obstruction cues</strong>
          </div>
          <span className={`map-insight-pill map-insight-pill-${getPressureTone(pressureByDirection[strongestDirection])}`}>
            Strongest from {formatLabel(strongestDirection)}
          </span>
        </div>

        <div className="sun-pressure-compass" aria-label="Sun pressure compass">
          <div className="sun-pressure-slot sun-pressure-slot-north">
            <DirectionPressureCell
              direction="north"
              value={pressureByDirection.north}
              strongestDirection={strongestDirection}
            />
          </div>
          <div className="sun-pressure-slot sun-pressure-slot-west">
            <DirectionPressureCell
              direction="west"
              value={pressureByDirection.west}
              strongestDirection={strongestDirection}
            />
          </div>
          <div className="sun-pressure-hub">
            <span className="map-insight-label">Overall</span>
            <strong>{formatLabel(shadeContext.obstruction_risk || "unknown")}</strong>
            <p>
              Combined from mapped building and canopy pressure in the current planning radius.
            </p>
          </div>
          <div className="sun-pressure-slot sun-pressure-slot-east">
            <DirectionPressureCell
              direction="east"
              value={pressureByDirection.east}
              strongestDirection={strongestDirection}
            />
          </div>
          <div className="sun-pressure-slot sun-pressure-slot-south">
            <DirectionPressureCell
              direction="south"
              value={pressureByDirection.south}
              strongestDirection={strongestDirection}
            />
          </div>
        </div>

        <p className="map-insight-copy">
          Higher values mean stronger mapped building or canopy pressure from that side of the
          property.
        </p>
      </article>

      <article className="map-insight-card">
        <div className="map-insight-heading">
          <div>
            <span className="map-insight-label">Nearest obstruction</span>
            <strong>
              {nearestFeature
                ? `${formatLabel(nearestFeature.type)} on the ${formatLabel(nearestFeature.direction)} side`
                : "No mapped obstruction nearby"}
            </strong>
          </div>
          <span className={`map-insight-pill map-insight-pill-${getPressureTone(pressureByDirection[strongestDirection])}`}>
            Terrain {formatLabel(terrain.dominant_aspect || "flat")}
          </span>
        </div>

        <p className="map-insight-copy">
          {nearestFeature
            ? `${nearestFeature.label} is about ${Math.round(nearestFeature.distance_m || 0)} m away on the ${formatLabel(
                nearestFeature.direction,
              )} side, with terrain reading ${formatLabel(terrain.terrain_class || "unknown")} and ${formatLabel(
                shadeContext.terrain_bias || "mostly neutral",
              )} for open-sky light.`
            : `No mapped building or canopy obstruction is being surfaced in this radius. Terrain still reads ${formatLabel(
                terrain.terrain_class || "unknown",
              )} with a ${formatLabel(terrain.dominant_aspect || "flat")} bias.`}
        </p>

        <div className="map-insight-list">
          <div className="map-insight-row">
            <strong>Nearest structure</strong>
            <span>
              {propertyContext.building_context?.nearest_building
                ? `${Math.round(propertyContext.building_context.nearest_building.distance_m || 0)} m · ${formatLabel(
                    propertyContext.building_context.nearest_building.direction_bucket,
                  )} · ${propertyContext.building_context.nearest_building.height_m || 0} m tall`
                : "No nearby mapped structure"}
            </span>
          </div>
          <div className="map-insight-row">
            <strong>Nearest canopy</strong>
            <span>
              {propertyContext.canopy_context?.nearest_canopy
                ? `${Math.round(propertyContext.canopy_context.nearest_canopy.distance_m || 0)} m · ${formatLabel(
                    propertyContext.canopy_context.nearest_canopy.direction_bucket,
                  )} · ${propertyContext.canopy_context.nearest_canopy.height_m || 0} m tall`
                : "No nearby mapped canopy"}
            </span>
          </div>
          <div className="map-insight-row">
            <strong>Local relief</strong>
            <span>
              {terrain.local_relief_m != null
                ? `${terrain.local_relief_m} m relief · ${terrain.slope_percent || 0}% slope`
                : "Terrain relief unavailable"}
            </span>
          </div>
        </div>
      </article>
    </div>
  );
}

function clampZoom(value, maxZoom) {
  return Math.min(value, maxZoom);
}

function getBoundsMaxSpan(bounds) {
  if (!bounds) {
    return Infinity;
  }

  return Math.max(
    Math.abs(bounds.north - bounds.south),
    Math.abs(bounds.east - bounds.west),
  );
}

function shouldUsePreviewBounds(preview) {
  return Boolean(preview?.bounds) && getBoundsMaxSpan(preview.bounds) <= parcelScaleBoundsThreshold;
}

function metersToLatitudeDelta(meters) {
  return (meters / earthRadiusMeters) * (180 / Math.PI);
}

function metersToLongitudeDelta(meters, latitude) {
  const cosine = Math.max(Math.cos((latitude * Math.PI) / 180), 0.2);
  return (meters / (earthRadiusMeters * cosine)) * (180 / Math.PI);
}

function buildBoundsArray(bounds) {
  if (!bounds) {
    return null;
  }

  return [
    [bounds.south, bounds.west],
    [bounds.north, bounds.east],
  ];
}

function buildSyntheticPreviewBounds(preview) {
  if (!preview?.latitude || !preview?.longitude) {
    return null;
  }

  const latitudeDelta = metersToLatitudeDelta(defaultEnvelopeHalfHeightMeters);
  const longitudeDelta = metersToLongitudeDelta(defaultEnvelopeHalfWidthMeters, preview.latitude);

  return [
    [preview.latitude - latitudeDelta, preview.longitude - longitudeDelta],
    [preview.latitude + latitudeDelta, preview.longitude + longitudeDelta],
  ];
}

function buildPositionsBounds(positionSets) {
  let south = Infinity;
  let north = -Infinity;
  let west = Infinity;
  let east = -Infinity;

  positionSets.forEach((positions) => {
    positions.forEach(([lat, lng]) => {
      south = Math.min(south, lat);
      north = Math.max(north, lat);
      west = Math.min(west, lng);
      east = Math.max(east, lng);
    });
  });

  if (![south, north, west, east].every(Number.isFinite)) {
    return null;
  }

  return [
    [south, west],
    [north, east],
  ];
}

function expandBoundsByMeters(bounds, paddingMeters) {
  if (!bounds) {
    return null;
  }

  const [[south, west], [north, east]] = bounds;
  const centerLatitude = (south + north) / 2;
  const latitudeDelta = metersToLatitudeDelta(paddingMeters);
  const longitudeDelta = metersToLongitudeDelta(paddingMeters, centerLatitude);

  return [
    [south - latitudeDelta, west - longitudeDelta],
    [north + latitudeDelta, east + longitudeDelta],
  ];
}

function isYardScaleContextEnvelope(propertyContext) {
  const envelope = propertyContext?.match_envelope;
  if (!envelope?.bounds) {
    return false;
  }

  if (
    typeof envelope.width_m === "number" &&
    typeof envelope.height_m === "number"
  ) {
    return (
      envelope.width_m <= yardScaleEnvelopeMaxWidthMeters &&
      envelope.height_m <= yardScaleEnvelopeMaxHeightMeters
    );
  }

  return getBoundsMaxSpan(envelope.bounds) <= parcelScaleBoundsThreshold;
}

function buildNearestBuildingViewportBounds(preview, propertyContext) {
  if (!preview?.latitude || !preview?.longitude) {
    return null;
  }

  const nearbyBuildings = propertyContext?.building_context?.nearby_buildings || [];
  if (!nearbyBuildings.length) {
    return null;
  }

  const preferredBuildings = nearbyBuildings.filter((building) => {
    const kind = String(building.kind || "").toLowerCase();
    return !["garage", "shed", "carport", "service"].includes(kind);
  });
  const candidateBuildings = preferredBuildings.length ? preferredBuildings : nearbyBuildings;
  const closestBuilding = candidateBuildings.reduce((best, candidate) => {
    if (!best) {
      return candidate;
    }

    return (candidate.distance_m ?? Infinity) < (best.distance_m ?? Infinity) ? candidate : best;
  }, null);

  if (
    !closestBuilding ||
    (closestBuilding.distance_m ?? Infinity) > nearestBuildingViewportMaxDistanceMeters
  ) {
    return null;
  }

  const closestBuildingBounds = buildPositionsBounds([
    buildLeafletPositions(closestBuilding.geometry || []),
  ]);
  return expandBoundsByMeters(closestBuildingBounds, nearestBuildingViewportPaddingMeters);
}

function buildViewportBounds({ preview, propertyContext, roofSelection, gardenZones, mode }) {
  if (mode === "garden" && gardenZones.length) {
    const zoneBounds = buildPositionsBounds(
      gardenZones.map((zone) => buildLeafletPositions(zone.geometry || [])),
    );
    if (zoneBounds) {
      return zoneBounds;
    }
  }

  if (mode === "garden") {
    const gardenEnvelopeBounds = buildBoundsArray(
      propertyContext?.parcel_context?.bounds || propertyContext?.match_envelope?.bounds,
    );
    if (gardenEnvelopeBounds) {
      return gardenEnvelopeBounds;
    }
  }

  if (mode === "solar" && (roofSelection?.planes?.length || roofSelection?.geometry)) {
    const roofBounds = buildPositionsBounds(
      (roofSelection?.planes?.length
        ? roofSelection.planes.map((plane) => buildLeafletPositions(plane.geometry || []))
        : [buildLeafletPositions(roofSelection.geometry)])
        .filter((positions) => positions.length),
    );
    if (roofBounds) {
      return roofBounds;
    }
  }

  const nearestBuildingBounds =
    mode === "garden" || mode === "solar"
      ? buildNearestBuildingViewportBounds(preview, propertyContext)
      : null;
  if (nearestBuildingBounds) {
    return nearestBuildingBounds;
  }

  const contextEnvelopeBounds = isYardScaleContextEnvelope(propertyContext)
    ? buildBoundsArray(propertyContext?.match_envelope?.bounds)
    : null;
  if (contextEnvelopeBounds) {
    return contextEnvelopeBounds;
  }

  if (shouldUsePreviewBounds(preview)) {
    return buildBoundsArray(preview.bounds);
  }

  return buildSyntheticPreviewBounds(preview);
}

function getGardenZoneColor(zone, index) {
  const sunClassId = zone.analysis?.sunClass?.id;

  if (sunClassId === "full-sun") {
    return "#f2ab27";
  }

  if (sunClassId === "part-sun") {
    return "#1f6c5c";
  }

  if (sunClassId === "part-shade") {
    return "#346b93";
  }

  if (sunClassId === "shade") {
    return "#67758c";
  }

  return gardenZonePalette[index % gardenZonePalette.length];
}

function MapViewport({ preview, propertyContext, roofSelection, gardenZones, mode, focusZoom, maxZoom }) {
  const map = useMap();
  const viewportBounds = useMemo(
    () =>
      buildViewportBounds({
        preview,
        propertyContext,
        roofSelection,
        gardenZones,
        mode,
      }),
    [gardenZones, mode, preview, propertyContext, roofSelection],
  );

  useEffect(() => {
    if (!preview) {
      map.setView(defaultCenter, 4);
      return;
    }

    if (viewportBounds) {
      map.fitBounds(viewportBounds, {
        padding: [32, 32],
        maxZoom: clampZoom(focusZoom, maxZoom),
      });
      return;
    }

    map.setView([preview.latitude, preview.longitude], clampZoom(focusZoom, maxZoom));
  }, [focusZoom, map, maxZoom, preview, viewportBounds]);

  return null;
}

function MapZoomConstraints({ maxZoom }) {
  const map = useMap();

  useEffect(() => {
    map.setMinZoom(4);
    map.setMaxZoom(maxZoom);

    if (map.getZoom() > maxZoom) {
      map.setZoom(maxZoom);
    }
  }, [map, maxZoom]);

  return null;
}

function MapClickCapture({ enabled, onAddPoint }) {
  useMapEvents({
    click(event) {
      if (!enabled) {
        return;
      }

      onAddPoint(normalizeMapPoint(event.latlng));
    },
  });

  return null;
}

export default function PropertyMap({
  preview,
  mode,
  isLocating,
  roofSelection,
  selectedRoofPlaneId,
  propertyContext,
  gardenZones,
  selectedGardenZoneId,
  drawingTarget,
  drawingPoints,
  onMapPointAdd,
  onUseBrowserLocation,
  onStartRoofDrawing,
  onStartGardenDrawing,
  onFinishDrawing,
  onCancelDrawing,
  onClearRoof,
  onSelectRoofPlane,
  onRemoveSelectedRoofPlane,
  onSelectGardenZone,
  onRemoveSelectedGardenZone,
  onClearGardenZones,
}) {
  const [styleId, setStyleId] = useState(() => getDefaultStyleId(mode));
  const [showParcelIntelligence, setShowParcelIntelligence] = useState(true);
  const [showContextEnvelope, setShowContextEnvelope] = useState(false);
  const [showPlanningCore, setShowPlanningCore] = useState(false);
  const [showBuildingContext, setShowBuildingContext] = useState(false);
  const activeStyle = mapStyles[styleId];
  const isDrawing = Boolean(drawingTarget);
  const isSolarMode = mode === "solar";
  const isSpaceWeatherMode = mode === "space-weather";
  const isGardenMode = mode === "garden";

  useEffect(() => {
    setStyleId(getDefaultStyleId(mode));
    setShowParcelIntelligence(true);
    setShowContextEnvelope(false);
    setShowPlanningCore(false);
    setShowBuildingContext(false);
  }, [mode]);

  useEffect(() => {
    if (preview && (isSolarMode || isGardenMode)) {
      setStyleId("satellite");
    }
  }, [isGardenMode, isSolarMode, preview]);

  const showPreviewBounds = useMemo(() => shouldUsePreviewBounds(preview), [preview]);
  const shouldRenderPreviewBounds = showPreviewBounds && !isGardenMode;
  const parcelIntelligence = propertyContext?.parcel_intelligence || null;
  const highlightedBuildingId =
    parcelIntelligence?.primary_structure?.building_id ||
    propertyContext?.roof_capacity_context?.candidate_building_id ||
    propertyContext?.building_context?.nearest_building?.id ||
    null;

  const previewBounds = useMemo(() => {
    if (!shouldRenderPreviewBounds) {
      return null;
    }

    return [
      [preview.bounds.south, preview.bounds.west],
      [preview.bounds.north, preview.bounds.east],
    ];
  }, [preview, shouldRenderPreviewBounds]);

  const draftPositions = useMemo(() => buildLeafletPositions(drawingPoints), [drawingPoints]);
  const roofPlanes = roofSelection?.planes || [];
  const propertyContextBounds = useMemo(() => {
    const bounds = isGardenMode
      ? propertyContext?.parcel_context?.bounds || propertyContext?.match_envelope?.bounds
      : propertyContext?.match_envelope?.bounds;
    if (!bounds) {
      return null;
    }

    return [
      [bounds.south, bounds.west],
      [bounds.north, bounds.east],
    ];
  }, [isGardenMode, propertyContext]);
  const planningCoreBounds = useMemo(() => {
    const bounds = propertyContext?.parcel_context?.planning_core_bounds;
    if (!bounds) {
      return null;
    }

    return [
      [bounds.south, bounds.west],
      [bounds.north, bounds.east],
    ];
  }, [propertyContext]);
  const parcelPositions = useMemo(
    () => buildLeafletPositions(parcelIntelligence?.parcel?.geometry || []),
    [parcelIntelligence],
  );
  const primaryStructurePositions = useMemo(
    () => buildLeafletPositions(parcelIntelligence?.primary_structure?.geometry || []),
    [parcelIntelligence],
  );

  const selectedGardenZone =
    gardenZones.find((zone) => zone.id === selectedGardenZoneId) || gardenZones[0] || null;
  const mappedBuildingCount = propertyContext?.building_context?.building_count || 0;
  const mappedCanopyCount = propertyContext?.canopy_context?.canopy_count || 0;
  const sitingCoreAreaSquareFeet = Math.round(propertyContext?.parcel_context?.planning_core_area_sq_ft || 0);
  const hasMappedObstructionContext = mappedBuildingCount > 0 || mappedCanopyCount > 0;
  const selectedRoofPlane =
    roofPlanes.find((plane) => plane.id === selectedRoofPlaneId) || roofPlanes[0] || null;

  return (
    <section className="panel map-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Property map</p>
          <h2>{preview ? "Property map" : "Find a property"}</h2>
        </div>
        <p className="panel-copy">
          {preview
            ? isSpaceWeatherMode
              ? "Center the current property and review live alert context."
              : "Draw directly on the live map."
            : "Search an address or use browser location to unlock drawing."}
        </p>
      </div>

      <div className="map-toolbar">
        <div className="map-style-switch" role="tablist" aria-label="Map style">
          {Object.entries(mapStyles).map(([id, style]) => (
            <button
              key={id}
              type="button"
              className={`map-style-button ${styleId === id ? "map-style-button-active" : ""}`}
              onClick={() => setStyleId(id)}
            >
              {style.label}
            </button>
          ))}
        </div>

        <div className="map-toolbar-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={onUseBrowserLocation}
            disabled={isLocating}
          >
            {isLocating ? "Finding location..." : "Use my location"}
          </button>

          <div className="map-status" aria-label="Map context">
            <span className="map-status-label">Current focus</span>
            <strong>
              {isSolarMode ? "Solar Buddy" : isSpaceWeatherMode ? "Space Weather" : "Garden Buddy"}
            </strong>
          </div>
        </div>
      </div>

      <div className="map-action-row">
        {isSolarMode ? (
          <>
            {!isDrawing ? (
              <>
                <button
                  type="button"
                  className="primary-button"
                  onClick={onStartRoofDrawing}
                  disabled={!preview}
                >
                  {roofPlanes.length ? "Add roof plane" : "Draw roof plane"}
                </button>
                {selectedRoofPlane ? (
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => onRemoveSelectedRoofPlane(selectedRoofPlane.id)}
                  >
                    Remove selected plane
                  </button>
                ) : null}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="primary-button"
                  onClick={onFinishDrawing}
                  disabled={drawingPoints.length < 3}
                >
                  Finish roof plane
                </button>
                <button type="button" className="secondary-button" onClick={onCancelDrawing}>
                  Cancel
                </button>
              </>
            )}

            {roofSelection ? (
              <button type="button" className="ghost-button" onClick={onClearRoof}>
                Clear roof layout
              </button>
            ) : null}
          </>
        ) : isGardenMode ? (
          <>
            {!isDrawing ? (
              <button
                type="button"
                className="primary-button"
                onClick={onStartGardenDrawing}
                disabled={!preview}
              >
                Draw garden zone
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="primary-button"
                  onClick={onFinishDrawing}
                  disabled={drawingPoints.length < 3}
                >
                  Finish zone
                </button>
                <button type="button" className="secondary-button" onClick={onCancelDrawing}>
                  Cancel
                </button>
              </>
            )}

            {selectedGardenZone ? (
              <button
                type="button"
                className="ghost-button"
                onClick={() => onRemoveSelectedGardenZone(selectedGardenZone.id)}
              >
                Remove selected zone
              </button>
            ) : null}

            {gardenZones.length ? (
              <button type="button" className="ghost-button" onClick={onClearGardenZones}>
                Clear all zones
              </button>
            ) : null}
          </>
        ) : null}

        <span className="map-drawing-hint">
          {isDrawing
            ? `Click at least three points on the map to outline the ${
                drawingTarget === "roof" ? "roof plane" : "garden zone"
              }.`
            : isSolarMode
              ? roofPlanes.length
                ? "Draw each roof face as its own plane, then tune setbacks on the selected plane."
                : "Locate the property, then draw the first usable roof plane."
              : isSpaceWeatherMode
                ? "Locate the property, then review live space weather and surface sunlight."
                : "Locate the property, then draw real yard zones."}
        </span>
      </div>

      {propertyContext ? (
        <div className="map-context-row">
          <button
            type="button"
            className={`map-style-button ${showParcelIntelligence ? "map-style-button-active" : ""}`}
            onClick={() => setShowParcelIntelligence((current) => !current)}
          >
            {showParcelIntelligence ? "Hide parcel ID" : "Show parcel ID"}
          </button>
          <button
            type="button"
            className={`map-style-button ${showContextEnvelope ? "map-style-button-active" : ""}`}
            onClick={() => setShowContextEnvelope((current) => !current)}
          >
            {showContextEnvelope ? "Hide context area" : "Show context area"}
          </button>
          <button
            type="button"
            className={`map-style-button ${showPlanningCore ? "map-style-button-active" : ""}`}
            onClick={() => setShowPlanningCore((current) => !current)}
          >
            {showPlanningCore ? "Hide siting core" : "Show siting core"}
          </button>
          <button
            type="button"
            className={`map-style-button ${showBuildingContext ? "map-style-button-active" : ""}`}
            onClick={() => setShowBuildingContext((current) => !current)}
          >
            {showBuildingContext ? "Hide buildings" : "Show buildings"}
          </button>
          <span className="map-context-copy">
            {parcelIntelligence?.primary_structure
              ? `Primary structure confidence ${parcelIntelligence.primary_structure.confidence_score}%`
              : hasMappedObstructionContext
                ? `${mappedBuildingCount} mapped buildings · ${mappedCanopyCount} canopy features`
                : "No mapped buildings or canopy in this context slice"}
            {isGardenMode ? ` · ${sitingCoreAreaSquareFeet} sq ft siting core` : ""}
          </span>
        </div>
      ) : null}

      <div className="map-frame">
        <MapContainer
          center={defaultCenter}
          zoom={4}
          minZoom={4}
          maxZoom={activeStyle.maxZoom}
          scrollWheelZoom
          className="property-map"
        >
          <TileLayer
            key={styleId}
            attribution={activeStyle.attribution}
            maxNativeZoom={activeStyle.maxNativeZoom}
            maxZoom={activeStyle.maxZoom}
            url={activeStyle.url}
          />
          <MapZoomConstraints maxZoom={activeStyle.maxZoom} />
          <MapViewport
            preview={preview}
            propertyContext={propertyContext}
            roofSelection={roofSelection}
            gardenZones={gardenZones}
            mode={mode}
            focusZoom={activeStyle.focusZoom}
            maxZoom={activeStyle.maxZoom}
          />
          <MapClickCapture enabled={Boolean(preview && drawingTarget)} onAddPoint={onMapPointAdd} />

          {previewBounds ? (
            <Rectangle bounds={previewBounds} pathOptions={{ color: "#1f6c5c", weight: 2 }} />
          ) : null}

          {showContextEnvelope && propertyContextBounds ? (
            <Rectangle
              bounds={propertyContextBounds}
              pathOptions={{
                color: isGardenMode ? "#1f6c5c" : "#67758c",
                weight: isGardenMode ? 2.5 : 2,
                dashArray: isGardenMode ? undefined : "8 6",
                fillOpacity: 0,
              }}
            />
          ) : null}

          {showPlanningCore && planningCoreBounds ? (
            <Rectangle
              bounds={planningCoreBounds}
              pathOptions={{
                color: "#1f6c5c",
                weight: 2,
                dashArray: "4 5",
                fillColor: "#1f6c5c",
                fillOpacity: 0.05,
              }}
            />
          ) : null}

          {showParcelIntelligence && parcelPositions.length ? (
            <Polygon
              positions={parcelPositions}
              pathOptions={{
                color: "#f2ab27",
                fillColor: "#f2ab27",
                fillOpacity: 0.07,
                weight: 3,
              }}
            >
              <Popup>
                <strong>{parcelIntelligence?.parcel?.label || "Parcel candidate"}</strong>
                <br />
                {parcelIntelligence?.parcel?.area_square_feet
                  ? `${Math.round(parcelIntelligence.parcel.area_square_feet).toLocaleString()} sq ft candidate area`
                  : "Candidate parcel area unavailable"}
                <br />
                Boundary is not cadastral-certified.
              </Popup>
            </Polygon>
          ) : null}

          {showParcelIntelligence && primaryStructurePositions.length ? (
            <Polygon
              positions={primaryStructurePositions}
              pathOptions={{
                color: "#1f9d68",
                fillColor: "#1f9d68",
                fillOpacity: 0.2,
                weight: 4,
              }}
            >
              <Popup>
                <strong>Primary structure candidate</strong>
                <br />
                Confidence {parcelIntelligence?.primary_structure?.confidence_score || 0}%
                <br />
                {parcelIntelligence?.primary_structure?.kind || "building"} ·{" "}
                {parcelIntelligence?.primary_structure?.footprint_area_square_feet
                  ? `${Math.round(parcelIntelligence.primary_structure.footprint_area_square_feet).toLocaleString()} sq ft footprint`
                  : "footprint area unavailable"}
              </Popup>
            </Polygon>
          ) : null}

          {showBuildingContext
            ? (propertyContext?.building_context?.nearby_buildings || []).map((building) => (
                <Polygon
                  key={building.id}
                  positions={buildLeafletPositions(building.geometry || [])}
                  pathOptions={{
                    color: building.id === highlightedBuildingId ? "#d17623" : "#1f6c5c",
                    fillColor: building.id === highlightedBuildingId ? "#f2ab27" : "#1f6c5c",
                    fillOpacity: building.id === highlightedBuildingId ? 0.18 : 0.08,
                    weight: building.id === highlightedBuildingId ? 4 : 3,
                    dashArray: building.id === highlightedBuildingId ? undefined : "6 5",
                  }}
                >
                  <Popup>
                    <strong>{building.name || "Nearby building"}</strong>
                    {building.id === highlightedBuildingId ? (
                      <>
                        <br />
                        Matched structure anchor
                      </>
                    ) : null}
                    <br />
                    {building.kind || "building"} · {building.height_m} m tall
                    <br />
                    {building.distance_m} m away on the {building.direction_bucket} side
                  </Popup>
                </Polygon>
              ))
            : null}

          {isSolarMode
            ? roofPlanes.map((plane) => {
                const planePositions = buildLeafletPositions(plane.geometry || []);
                const isSelected = plane.id === selectedRoofPlane?.id;
                return (
                  <Polygon
                    key={plane.id}
                    positions={planePositions}
                    pathOptions={{
                      color: isSelected ? "#d17623" : "#f2ab27",
                      fillColor: "#f2ab27",
                      fillOpacity: isSelected ? 0.24 : 0.14,
                      weight: isSelected ? 4 : 3,
                      dashArray: isSelected ? undefined : "6 4",
                    }}
                    eventHandlers={{
                      click() {
                        onSelectRoofPlane(plane.id);
                      },
                    }}
                  >
                    <Tooltip permanent direction="center">
                      {plane.name}
                    </Tooltip>
                    <Popup>
                      <strong>{plane.name}</strong>
                      <br />
                      {plane.facingLabel} facing
                      <br />
                      {plane.areaSquareFeet} sq ft gross
                      <br />
                      {plane.usableAreaSquareFeet} sq ft usable after {plane.setbackFeet} ft setbacks
                    </Popup>
                  </Polygon>
                );
              })
            : null}

          {isGardenMode
            ? gardenZones.map((zone, index) => (
            <Polygon
              key={zone.id}
              positions={buildLeafletPositions(zone.geometry || [])}
              pathOptions={{
                color: getGardenZoneColor(zone, index),
                fillColor: getGardenZoneColor(zone, index),
                fillOpacity: zone.id === selectedGardenZoneId ? 0.25 : 0.14,
                weight: zone.id === selectedGardenZoneId ? 3 : 2,
              }}
              eventHandlers={{
                click() {
                  onSelectGardenZone(zone.id);
                },
              }}
            >
              <Tooltip permanent direction="center">
                {zone.name}
              </Tooltip>
              <Popup>
                <strong>{zone.name}</strong>
                <br />
                {zone.areaSquareFeet} sq ft
                {zone.analysis ? (
                  <>
                    <br />
                    {zone.analysis.sunClass.label} •{" "}
                    {zone.analysis.growingSeasonAverageSunHours.toFixed(1)} hrs/day Apr-Sep
                    <br />
                    Obstruction risk: {zone.analysis.obstructionRisk?.label || "Pending"}
                    <br />
                    Siting: {zone.analysis.parcelPlacement?.label || "Pending"}
                  </>
                ) : null}
              </Popup>
            </Polygon>
              ))
            : null}

          {drawingPoints.length >= 3 ? (
            <Polygon
              positions={draftPositions}
              pathOptions={{
                color: drawingTarget === "roof" ? "#f2ab27" : "#1f6c5c",
                fillColor: drawingTarget === "roof" ? "#f2ab27" : "#1f6c5c",
                fillOpacity: 0.12,
                dashArray: "6 6",
                weight: 2,
              }}
            />
          ) : null}

          {drawingPoints.length >= 2 ? (
            <Polyline
              positions={draftPositions}
              pathOptions={{
                color: drawingTarget === "roof" ? "#f2ab27" : "#1f6c5c",
                dashArray: "6 6",
                weight: 2,
              }}
            />
          ) : null}

          {drawingPoints.map((point, index) => (
            <CircleMarker
              key={`${point.lat}-${point.lng}-${index}`}
              center={[point.lat, point.lng]}
              radius={5}
              pathOptions={{
                color: "#142033",
                fillColor: drawingTarget === "roof" ? "#f2ab27" : "#1f6c5c",
                fillOpacity: 1,
              }}
            />
          ))}

          {preview ? (
            <CircleMarker
              center={[preview.latitude, preview.longitude]}
              radius={9}
              pathOptions={{ color: "#152033", fillColor: "#f5a623", fillOpacity: 0.92 }}
            >
              <Popup>
                <strong>{preview.formatted_address}</strong>
                <br />
                {preview.latitude}, {preview.longitude}
              </Popup>
            </CircleMarker>
          ) : null}
        </MapContainer>
      </div>

      {(isSolarMode || isGardenMode) && propertyContext ? (
        <MapContextInsights propertyContext={propertyContext} />
      ) : null}

      <div className="map-note-row">
        <span className="map-note">
          Street is best for labels, Satellite is best for beds and canopy edges, and Terrain is
          best for slope and surrounding elevation cues.
        </span>
        {styleId === "satellite" ? (
          <span className="map-note">
            Satellite is now the default garden view because it is the clearest layer for real yard
            placement.
          </span>
        ) : null}
        {styleId === "terrain" ? (
          <span className="map-note">
            Terrain is contextual only. Use it to read slope and surrounding relief, then switch
            back to Satellite or Street for exact zone placement. Some terrain tiles draw
            lot-line reference marks, but those are basemap artwork rather than parcel geometry the
            app can query.
          </span>
        ) : null}
        {propertyContext?.parcel_intelligence ? (
          <span className="map-note">
            Yellow marks the parcel candidate and green marks the scored primary structure. These
            are property-identity cues, not certified cadastral boundaries.
          </span>
        ) : null}
        {isGardenMode && propertyContext ? (
          <span className="map-note">
            Context overlays use nearby OpenStreetMap building footprints, canopy features, terrain
            samples, and a siting core. They are planning cues, not certified parcel data.
          </span>
        ) : null}
        {isGardenMode && propertyContext && (showContextEnvelope || showPlanningCore) ? (
          <span className="map-note">
            The context area is the rough slice used for nearby shade and siting math. The siting
            core is the inset portion used to reduce edge and street-front bias. Neither line is a
            parcel boundary.
          </span>
        ) : shouldRenderPreviewBounds ? (
          <span className="map-note">
            The outer outline is the geocoder match envelope. The inner dashed rectangle is the
            inset planning core, not a parcel boundary.
          </span>
        ) : null}
        {preview?.match_quality && preview.match_quality !== "high" ? (
          <span className="map-note">
            This geocoder match is {preview.match_quality}, so the marker may land near the
            property instead of exactly on it.
          </span>
        ) : null}
      </div>
    </section>
  );
}
