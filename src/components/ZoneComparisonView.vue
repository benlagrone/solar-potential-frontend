<template>
  <div class="zone-comparison-view">
    <h2>Zone Comparison</h2>

    <div class="coverage-summary">
      <div class="coverage-metric" v-for="(zone, index) in zones" :key="index">
        <h3>{{ zone.name }}</h3>
        <div class="coverage-details">
          <div class="area-info">
            <span>Area: {{ zone.area }} m²</span>
          </div>
          <div class="coverage-info">
            <span>Covered: {{ zone.coveredArea }} m²</span>
          </div>
          <div class="uncertainty-info" :class="getUncertaintyClass(zone.uncertainty)">
            <span>Uncertainty: {{ zone.uncertainty }}%</span>
            <span class="uncertainty-level">{{ getUncertaintyDescription(zone.uncertainty) }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="uncertainty-legend">
      <h4>Uncertainty Legend</h4>
      <div class="legend-item">
        <span class="color-box low"></span>
        <span>Low (< 10%)</span>
      </div>
      <div class="legend-item">
        <span class="color-box moderate"></span>
        <span>Moderate (10-29%)</span>
      </div>
      <div class="legend-item">
        <span class="color-box high"></span>
        <span>High (30-59%)</span>
      </div>
      <div class="legend-item">
        <span class="color-box very-high"></span>
        <span>Very High (≥ 60%)</span>
      </div>
    </div>
  </div>
</template>

<script>
import { calculateCoverageUncertainty, isCoverageUncertain, getUncertaintyDescription, getUncertaintyColor } from '../utils/coverageUtils.js'

export default {
  name: 'ZoneComparisonView',
  props: {
    zones: {
      type: Array,
      required: true
    }
  },
  methods: {
    calculateCoverageUncertainty,
    isCoverageUncertain,
    getUncertaintyDescription,
    getUncertaintyColor,
    getUncertaintyClass(uncertainty) {
      if (uncertainty < 10) return 'low-uncertainty';
      if (uncertainty < 30) return 'moderate-uncertainty';
      if (uncertainty < 60) return 'high-uncertainty';
      return 'very-high-uncertainty';
    }
  }
}
</script>

<style scoped>
.zone-comparison-view {
  padding: 20px;
  font-family: Arial, sans-serif;
}

.coverage-summary {
  margin-bottom: 30px;
}

.coverage-metric {
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 15px;
  margin-bottom: 15px;
  background-color: #f9f9f9;
}

.coverage-metric h3 {
  margin-top: 0;
  color: #333;
}

.area-info, .coverage-info, .uncertainty-info {
  margin: 8px 0;
  font-size: 14px;
}

.uncertainty-info {
  font-weight: bold;
}

.low-uncertainty {
  color: #28a745;
}

.moderate-uncertainty {
  color: #ffc107;
}

.high-uncertainty {
  color: #fd7e14;
}

.very-high-uncertainty {
  color: #dc3545;
}

.uncertainty-level {
  font-size: 12px;
  margin-left: 10px;
  font-style: italic;
}

.uncertainty-legend {
  border-top: 1px solid #ddd;
  padding-top: 20px;
}

.legend-item {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}

.color-box {
  width: 20px;
  height: 20px;
  margin-right: 10px;
  border-radius: 3px;
}

.low { background-color: #28a745; }
.moderate { background-color: #ffc107; }
.high { background-color: #fd7e14; }
.very-high { background-color: #dc3545; }
</style>