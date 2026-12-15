// Simple test to validate our implementation
import { comparePlans } from './src/services/planService.js';

// Test data
const version1 = {
  id: 'v1',
  name: 'Spring Plan',
  plants: [
    { id: 'p1', name: 'Tomato', type: 'vegetable' },
    { id: 'p2', name: 'Basil', type: 'herb' }
  ]
};

const version2 = {
  id: 'v2',
  name: 'Summer Plan',
  plants: [
    { id: 'p1', name: 'Tomato', type: 'vegetable' },
    { id: 'p2', name: 'Basil', type: 'herb' },
    { id: 'p3', name: 'Zucchini', type: 'vegetable' }
  ]
};

const result = comparePlans(version1, version2);
console.log('Comparison Result:', JSON.stringify(result, null, 2));

// Test with modified plant
const version3 = {
  id: 'v3',
  name: 'Autumn Plan',
  plants: [
    { id: 'p1', name: 'Tomato', type: 'vegetable' },
    { id: 'p2', name: 'Basil', type: 'herb' },
    { id: 'p3', name: 'Zucchini', type: 'vegetable', notes: 'Grows well in heat' }
  ]
};

const result2 = comparePlans(version1, version3);
console.log('Modified Plant Comparison:', JSON.stringify(result2, null, 2));