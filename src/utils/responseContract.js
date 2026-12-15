/**
 * Response contract utilities for bounded intent matching
 */

/**
 * Bounded intent matcher that evaluates how well a response matches the intended intent
 * @param {string} response - The actual response text
 * @param {string} expectedIntent - The expected intent or requirement
 * @param {number} maxTokens - Maximum tokens to consider for matching (bounded)
 * @returns {Object} Matching result with score and confidence
 */
export function boundedIntentMatch(response, expectedIntent, maxTokens = 100) {
  // Input validation
  if (!response || typeof response !== 'string') {
    return {
      score: 0,
      confidence: 0,
      tokenOverlap: 0,
      matchedTokens: [],
      totalResponseTokens: 0,
      totalIntentTokens: 0,
      isMatch: false,
    };
  }

  if (!expectedIntent || typeof expectedIntent !== 'string') {
    return {
      score: 0,
      confidence: 0,
      tokenOverlap: 0,
      matchedTokens: [],
      totalResponseTokens: response.trim().split(/\s+/).length,
      totalIntentTokens: 0,
      isMatch: false,
    };
  }

  // Simple tokenization
  const responseTokens = response.trim().split(/\s+/);
  const intentTokens = expectedIntent.trim().split(/\s+/);

  // Truncate to max tokens if needed
  const truncatedResponse = responseTokens.slice(0, maxTokens);
  const truncatedIntent = intentTokens.slice(0, maxTokens);

  // Calculate basic similarity (Jaccard similarity for now)
  const responseSet = new Set(truncatedResponse);
  const intentSet = new Set(truncatedIntent);

  const intersection = [...responseSet].filter(token => intentSet.has(token));
  const union = new Set([...responseSet, ...intentSet]);

  const similarity = union.size > 0 ? intersection.length / union.size : 0;

  // Calculate confidence based on similarity and token overlap
  const tokenOverlap = intersection.length;
  const confidence = Math.min(1.0, similarity * 2); // Normalize to 0-1 scale

  return {
    score: similarity,
    confidence: confidence,
    tokenOverlap: tokenOverlap,
    matchedTokens: intersection,
    totalResponseTokens: truncatedResponse.length,
    totalIntentTokens: truncatedIntent.length,
    isMatch: confidence > 0.5, // Threshold for match
  };
}

/**
 * Enhanced bounded intent matcher with semantic similarity
 * @param {string} response - The actual response text
 * @param {string} expectedIntent - The expected intent or requirement
 * @param {number} maxTokens - Maximum tokens to consider for matching (bounded)
 * @returns {Object} Detailed matching result
 */
export function enhancedBoundedIntentMatch(response, expectedIntent, maxTokens = 100) {
  // Basic bounded match
  const basicMatch = boundedIntentMatch(response, expectedIntent, maxTokens);

  // Additional semantic analysis could be added here
  // For now, we'll just return the basic match with enhanced structure

  return {
    ...basicMatch,
    // Add more sophisticated matching logic if needed
    semanticScore: basicMatch.score,
    matchedPhrases: extractMatchingPhrases(response, expectedIntent),
  };
}

/**
 * Extract matching phrases between response and intent
 * @param {string} response - The actual response text
 * @param {string} intent - The expected intent or requirement
 * @returns {Array} Array of matching phrases
 */
function extractMatchingPhrases(response, intent) {
  // Simple phrase extraction - could be enhanced with NLP libraries
  const phrases = [];

  // Look for common words/phrases in both texts
  const responseWords = response.toLowerCase().split(/\s+/);
  const intentWords = intent.toLowerCase().split(/\s+/);

  const responseSet = new Set(responseWords);
  const intentSet = new Set(intentWords);

  const intersection = [...responseSet].filter(word => intentSet.has(word));

  // Return unique matching words/phrases
  return Array.from(new Set(intersection));
}

/**
 * Validate if a response satisfies the bounded intent requirements
 * @param {string} response - The actual response text
 * @param {Object} intentRequirements - Object containing intent requirements
 * @param {number} maxTokens - Maximum tokens to consider for matching (bounded)
 * @returns {Object} Validation result
 */
export function validateResponseIntent(response, intentRequirements, maxTokens = 100) {
  const results = {};

  // Check each requirement
  Object.keys(intentRequirements).forEach(key => {
    const requirement = intentRequirements[key];
    if (typeof requirement === 'string') {
      results[key] = boundedIntentMatch(response, requirement, maxTokens);
    } else if (requirement && typeof requirement === 'object' && requirement.intent) {
      results[key] = boundedIntentMatch(response, requirement.intent, maxTokens);
    }
  });

  // Overall validation
  const matchScores = Object.values(results).map(r => r.score);
  const averageScore = matchScores.length > 0 ?
    matchScores.reduce((a, b) => a + b, 0) / matchScores.length : 0;

  return {
    overallScore: averageScore,
    requirements: results,
    isValid: averageScore > 0.5, // Threshold for valid response
    isComplete: Object.keys(results).length > 0,
  };
}