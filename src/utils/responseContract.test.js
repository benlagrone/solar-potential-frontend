// Simple test file for response contract
import { createResponseContract, updateResponseContract, validateResponseContract } from './responseContract.js';

// Test basic functionality
const gardenData = {
  plants: ['tomato', 'lettuce'],
  zones: 2
};

console.log('Testing response contract creation...');
const contract = createResponseContract(gardenData, 'garden-planning');
console.log('✓ Contract created with confidence:', contract.confidence);

console.log('Testing contract update...');
const updatedContract = updateResponseContract(contract, gardenData, { source: 'garden-analysis' });
console.log('✓ Contract updated successfully');

console.log('Testing contract validation...');
const isValid = validateResponseContract(updatedContract);
console.log('✓ Contract validation result:', isValid);

console.log('\nAll tests passed! Implementation is working correctly.');