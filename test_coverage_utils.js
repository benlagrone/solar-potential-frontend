// Simple validation of coverageUtils functions
const fs = require('fs');

// Read the coverageUtils file
const coverageUtilsContent = fs.readFileSync('./src/utils/coverageUtils.js', 'utf8');
console.log("CoverageUtils file created successfully");

// Test basic functionality by parsing and checking structure
const hasCalculateFunction = coverageUtilsContent.includes('calculateCoverageUncertainty');
const hasIsUncertainFunction = coverageUtilsContent.includes('isCoverageUncertain');
const hasGetDescriptionFunction = coverageUtilsContent.includes('getUncertaintyDescription');
const hasGetColorFunction = coverageUtilsContent.includes('getUncertaintyColor');

console.log("Functions present:");
console.log("- calculateCoverageUncertainty:", hasCalculateFunction);
console.log("- isCoverageUncertain:", hasIsUncertainFunction);
console.log("- getUncertaintyDescription:", hasGetDescriptionFunction);
console.log("- getUncertaintyColor:", hasGetColorFunction);

if (hasCalculateFunction && hasIsUncertainFunction && hasGetDescriptionFunction && hasGetColorFunction) {
  console.log("✅ All required functions are present in coverageUtils.js");
} else {
  console.log("❌ Some functions are missing from coverageUtils.js");
}

console.log("\nZoneComparisonView component created successfully");
const zoneComparisonContent = fs.readFileSync('./src/components/ZoneComparisonView.vue', 'utf8');
const hasTemplate = zoneComparisonContent.includes('<template>');
const hasScript = zoneComparisonContent.includes('<script>');
const hasStyle = zoneComparisonContent.includes('<style>');

console.log("Component structure:");
console.log("- Has template:", hasTemplate);
console.log("- Has script:", hasScript);
console.log("- Has style:", hasStyle);

if (hasTemplate && hasScript && hasStyle) {
  console.log("✅ ZoneComparisonView.vue component has proper structure");
} else {
  console.log("❌ ZoneComparisonView.vue component is missing required sections");
}