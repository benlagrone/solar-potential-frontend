/**
 * Utility functions for handling coverage uncertainty in zone comparison
 */

/**
 * Calculates coverage uncertainty percentage
 * @param {number} coveredArea - Area that is covered
 * @param {number} totalArea - Total area
 * @returns {number} Uncertainty percentage (0-100)
 */
export function calculateCoverageUncertainty(coveredArea, totalArea) {
  if (totalArea <= 0) return 0;
  const coverage = (coveredArea / totalArea) * 100;
  // Uncertainty increases as coverage decreases
  return Math.max(0, 100 - coverage);
}

/**
 * Determines if coverage is uncertain based on threshold
 * @param {number} uncertainty - Uncertainty percentage
 * @param {number} threshold - Threshold for considering uncertainty (default: 20)
 * @returns {boolean} True if coverage is uncertain
 */
export function isCoverageUncertain(uncertainty, threshold = 20) {
  return uncertainty >= threshold;
}

/**
 * Gets uncertainty level description
 * @param {number} uncertainty - Uncertainty percentage
 * @returns {string} Description of uncertainty level
 */
export function getUncertaintyDescription(uncertainty) {
  if (uncertainty < 10) return 'Low';
  if (uncertainty < 30) return 'Moderate';
  if (uncertainty < 60) return 'High';
  return 'Very High';
}

/**
 * Gets uncertainty color based on level
 * @param {number} uncertainty - Uncertainty percentage
 * @returns {string} CSS color class
 */
export function getUncertaintyColor(uncertainty) {
  if (uncertainty < 10) return 'text-green-500';
  if (uncertainty < 30) return 'text-yellow-500';
  if (uncertainty < 60) return 'text-orange-500';
  return 'text-red-500';
}