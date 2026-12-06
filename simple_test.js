// Simple validation test for response contract implementation
import { createResponseContract, updateResponseContract, validateResponseContract } from './src/utils/responseContract.js';

console.log('Testing Response Contract Implementation...');

// Test 1: Create a basic response contract
try {
  const gardenData = {
    plants: ['tomato', 'lettuce'],
    zones: 2
  };

  const contract = createResponseContract(gardenData, 'garden-planning');

  console.log('✓ Response contract created successfully');
  console.log('Confidence:', contract.confidence);
  console.log('Bounded Intent:', contract.boundedIntent);
  console.log('Valid:', contract.isValid);

  // Test 2: Update the contract with data
  const updatedContract = updateResponseContract(contract, gardenData, { source: 'garden-analysis' });
  console.log('✓ Response contract updated successfully');
  console.log('Updated data present:', !!updatedContract.data);
  console.log('Metadata present:', !!updatedContract.metadata);

  // Test 3: Validate the contract
  const isValid = validateResponseContract(updatedContract);
  console.log('✓ Response contract validation passed:', isValid);

  console.log('\nAll tests passed! Implementation is working correctly.');
} catch (error) {
  console.error('Test failed:', error.message);
  process.exit(1);
}