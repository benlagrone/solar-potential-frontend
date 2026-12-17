import test from "node:test";
import assert from "node:assert/strict";

import {
  boundedIntentMatch,
  enhancedBoundedIntentMatch,
  validateResponseIntent
} from "./responseContract.js";

test("boundedIntentMatch - basic token matching", () => {
  const response = "This is a test response with some words";
  const intent = "test response with words";

  const result = boundedIntentMatch(response, intent);

  assert.equal(typeof result, 'object');
  assert.equal(typeof result.score, 'number');
  assert.equal(typeof result.confidence, 'number');
  assert.equal(result.isMatch, true); // Should match based on our threshold
});

test("boundedIntentMatch - no match", () => {
  const response = "This is a test response";
  const intent = "completely different content";

  const result = boundedIntentMatch(response, intent);

  assert.equal(result.score, 0);
  assert.equal(result.confidence, 0);
  assert.equal(result.isMatch, false);
});

test("boundedIntentMatch - bounded by maxTokens", () => {
  const response = "This is a very long response with many tokens that should be truncated";
  const intent = "short intent";

  const result = boundedIntentMatch(response, intent, 5); // Only consider first 5 tokens

  assert.equal(typeof result, 'object');
  assert.equal(result.totalResponseTokens, 5); // Should be truncated to 5
  assert.equal(result.totalIntentTokens, 2); // Should be 2 tokens
});

test("enhancedBoundedIntentMatch - enhanced matching", () => {
  const response = "This is a test response with some words";
  const intent = "test response with words";

  const result = enhancedBoundedIntentMatch(response, intent);

  assert.equal(typeof result, 'object');
  assert.equal(typeof result.semanticScore, 'number');
  assert.ok(Array.isArray(result.matchedPhrases));
});

test("validateResponseIntent - validates multiple requirements", () => {
  const response = "This is a garden planning response with sun and plant information";
  const requirements = {
    sun: "sun preference",
    plants: "plant catalog"
  };

  const result = validateResponseIntent(response, requirements);

  assert.equal(typeof result, 'object');
  assert.equal(typeof result.overallScore, 'number');
  assert.equal(typeof result.isValid, 'boolean');
  assert.ok(result.isComplete);
});

test("boundedIntentMatch - handles edge cases", () => {
  // Test with empty strings
  const result1 = boundedIntentMatch("", "");
  assert.equal(result1.score, 0);
  assert.equal(result1.confidence, 0);

  // Test with null/undefined inputs
  const result2 = boundedIntentMatch(null, "test");
  assert.equal(result2.score, 0);
  assert.equal(result2.confidence, 0);

  const result3 = boundedIntentMatch("test", null);
  assert.equal(result3.score, 0);
  assert.equal(result3.confidence, 0);
});