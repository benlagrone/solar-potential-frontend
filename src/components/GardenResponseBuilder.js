import React from 'react';
import { createResponseContract } from '../utils/responseContract';

const GardenResponseBuilder = ({ gardenData, intent }) => {
  const responseContract = createResponseContract({
    provenance: {
      source: 'garden-analysis',
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    },
    confidence: 0.85,
    intent: intent || 'garden-planning',
    data: gardenData
  });

  return (
    <div className="garden-response-builder">
      <h3>Garden Response</h3>
      <div className="response-contract">
        <p>Confidence Score: {responseContract.confidence}</p>
        <p>Intent: {responseContract.intent}</p>
        <p>Provenance: {JSON.stringify(responseContract.provenance)}</p>
        <pre>{JSON.stringify(responseContract.data, null, 2)}</pre>
      </div>
    </div>
  );
};

export default GardenResponseBuilder;