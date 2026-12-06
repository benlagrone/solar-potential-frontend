/**
 * Response Contract Utility for Garden Analysis
 * Implements provenance tracking, confidence scoring, and bounded intent matching
 */

/**
 * Creates a response contract with provenance tracking and confidence scoring
 * @param {Object} input - The input data to process
 * @param {string} intent - The intent or purpose of the response
 * @param {number} confidenceThreshold - Minimum confidence threshold (0-1)
 * @returns {Object} Response contract with metadata and results
 */
export function createResponseContract(input, intent, confidenceThreshold = 0.7) {
  const provenance = {
    timestamp: new Date().toISOString(),
    inputHash: hashInput(input),
    intent,
    version: '1.0'
  };

  const confidence = calculateConfidence(input, intent);

  // Bounded intent matching - ensure intent is within acceptable bounds
  const boundedIntent = boundIntent(intent);

  return {
    provenance,
    confidence,
    boundedIntent,
    isValid: confidence >= confidenceThreshold,
    data: null,
    metadata: {}
  };
}

/**
 * Calculates confidence score for the response based on input quality and intent match
 * @param {Object} input - Input data
 * @param {string} intent - Intent of the response
 * @returns {number} Confidence score between 0 and 1
 */
function calculateConfidence(input, intent) {
  // Simple confidence calculation based on input completeness and intent relevance
  let score = 0.5; // Base score

  // Increase score based on input completeness
  if (input && typeof input === 'object') {
    const keys = Object.keys(input);
    if (keys.length > 0) {
      score += 0.3;
    }
    if (keys.length >= 3) {
      score += 0.2;
    }
  }

  // Adjust based on intent relevance (simplified for this example)
  if (intent && intent.length > 0) {
    score += 0.1;
  }

  // Ensure score is bounded between 0 and 1
  return Math.min(1, Math.max(0, score));
}

/**
 * Hashes input data for provenance tracking
 * @param {Object} input - Input data to hash
 * @returns {string} Hash of the input
 */
function hashInput(input) {
  // Simple hash function for demonstration purposes
  if (!input) return 'no-input';

  const str = JSON.stringify(input);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return hash.toString();
}

/**
 * Bounds the intent to acceptable values
 * @param {string} intent - Raw intent string
 * @returns {string} Bounded intent
 */
function boundIntent(intent) {
  if (!intent) return 'unknown';

  // Limit intent length to prevent abuse
  const maxLength = 200;
  if (intent.length > maxLength) {
    return intent.substring(0, maxLength) + '...';
  }

  return intent.trim();
}

/**
 * Updates response contract with actual data and metadata
 * @param {Object} contract - Existing response contract
 * @param {Object} data - Actual response data
 * @param {Object} metadata - Additional metadata
 * @returns {Object} Updated response contract
 */
export function updateResponseContract(contract, data, metadata = {}) {
  if (!contract) {
    throw new Error('Invalid response contract');
  }

  return {
    ...contract,
    data,
    metadata: {
      ...contract.metadata,
      ...metadata,
      updatedAt: new Date().toISOString()
    }
  };
}

/**
 * Validates that a response contract meets minimum requirements
 * @param {Object} contract - Response contract to validate
 * @returns {boolean} Whether the contract is valid
 */
export function validateResponseContract(contract) {
  if (!contract) return false;

  // Check required fields
  if (!contract.provenance || !contract.confidence || !contract.boundedIntent) {
    return false;
  }

  // Check confidence is within bounds
  if (contract.confidence < 0 || contract.confidence > 1) {
    return false;
  }

  return true;
}