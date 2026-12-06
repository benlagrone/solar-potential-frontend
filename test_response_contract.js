// Simple validation test for response contract implementation
import { createResponseContract, validateIntent } from './src/utils/responseContract.js';

console.log('Testing Response Contract Implementation...');

// Test 1: Create a response contract
try {
  const gardenData = {
    plants: ['tomato', 'lettuce'],
    zones: 2
  };

  const contract = createResponseContract({
    provenance: {
      source: 'garden-analysis',
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    },
    confidence: 0.85,
    intent: 'garden-planning',
    data: gardenData
  });

  console.log('✓ Response contract created successfully');
  console.log('  Confidence:', contract.confidence);
  console.log('  Intent:', contract.intent);
  console.log('  Provenance source:', contract.provenance.source);

  if (contract.confidence === 0.85) {
    console.log('✓ Confidence scoring works correctly');
  } else {
    console.log('✗ Confidence scoring failed');
  }

  if (contract.intent === 'garden-planning') {
    console.log('✓ Intent matching works correctly');
  } else {
    console.log('✗ Intent matching failed');
  }
} catch (error) {
  console.error('✗ Error creating response contract:', error.message);
}

// Test 2: Validate intent matching
try {
  const validIntents = ['garden-planning', 'planting-advice', 'zone-analysis'];

  if (validateIntent('garden-planning', validIntents)) {
    console.log('✓ Intent validation works correctly for valid intent');
  } else {
    console.log('✗ Intent validation failed for valid intent');
  }

  if (!validateIntent('invalid-intent', validIntents)) {
    console.log('✓ Intent validation works correctly for invalid intent');
  } else {
    console.log('✗ Intent validation failed for invalid intent');
  }
} catch (error) {
  console.error('✗ Error in intent validation:', error.message);
}

console.log('Response contract implementation test completed.');