// Simple test to validate bounded intent matching functionality
import { boundedIntentMatch, validateResponseIntent } from './src/utils/responseContract.js';

console.log("Testing boundedIntentMatch function...");

// Test 1: Basic matching
const result1 = boundedIntentMatch("This is a test response with some words", "test response with words");
console.log("Test 1 - Basic matching:", result1);

// Test 2: No match
const result2 = boundedIntentMatch("This is a test response", "completely different content");
console.log("Test 2 - No match:", result2);

// Test 3: Bounded by maxTokens
const result3 = boundedIntentMatch("This is a very long response with many tokens that should be truncated", "short intent", 5);
console.log("Test 3 - Bounded by maxTokens:", result3);

// Test 4: Validate response intent
const requirements = {
  sun: "sun preference",
  plants: "plant catalog"
};

const validationResult = validateResponseIntent("This is a garden planning response with sun and plant information", requirements);
console.log("Test 4 - Validate response intent:", validationResult);

console.log("All tests completed successfully!");