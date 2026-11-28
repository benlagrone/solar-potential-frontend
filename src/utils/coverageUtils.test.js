import { test } from 'node:test';
import assert from 'node:assert';
import {
  calculateCoverageUncertainty,
  isCoverageUncertain,
  getUncertaintyDescription,
  getUncertaintyColor
} from './coverageUtils.js';

test('calculateCoverageUncertainty should return correct uncertainty', () => {
  // Test full coverage (0% uncertainty)
  assert.strictEqual(calculateCoverageUncertainty(100, 100), 0);

  // Test half coverage (50% uncertainty)
  assert.strictEqual(calculateCoverageUncertainty(50, 100), 50);

  // Test no coverage (100% uncertainty)
  assert.strictEqual(calculateCoverageUncertainty(0, 100), 100);

  // Test with zero total area
  assert.strictEqual(calculateCoverageUncertainty(50, 0), 0);
});

test('isCoverageUncertain should return correct boolean values', () => {
  // Default threshold (20)
  assert.strictEqual(isCoverageUncertain(15), false);
  assert.strictEqual(isCoverageUncertain(25), true);

  // Custom threshold
  assert.strictEqual(isCoverageUncertain(15, 10), true);
  assert.strictEqual(isCoverageUncertain(5, 10), false);
});

test('getUncertaintyDescription should return correct descriptions', () => {
  assert.strictEqual(getUncertaintyDescription(5), 'Low');
  assert.strictEqual(getUncertaintyDescription(25), 'Moderate');
  assert.strictEqual(getUncertaintyDescription(45), 'High');
  assert.strictEqual(getUncertaintyDescription(75), 'Very High');
});

test('getUncertaintyColor should return correct color classes', () => {
  assert.strictEqual(getUncertaintyColor(5), 'text-green-500');
  assert.strictEqual(getUncertaintyColor(25), 'text-yellow-500');
  assert.strictEqual(getUncertaintyColor(45), 'text-orange-500');
  assert.strictEqual(getUncertaintyColor(75), 'text-red-500');
});