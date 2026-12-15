import React from 'react';
import { useGardenAnalysis } from '../lib/gardenAnalysis.js';
import { boundedIntentMatch } from '../utils/responseContract.js';

/**
 * GardenResponseBuilder component that handles bounded intent matching
 * for garden planning responses based on user input and garden data.
 */
export function GardenResponseBuilder({
  gardenData,
  userInput,
  onBuildResponse
}) {
  const { analysis, loading, error } = useGardenAnalysis(gardenData);

  // Bounded intent matching logic
  const matchIntent = (userInput, gardenData) => {
    // This is a simplified implementation - in reality this would be more complex
    // and would involve matching user intent against garden characteristics

    if (!userInput || !gardenData) {
      return { matched: false, confidence: 0 };
    }

    // Simple bounded matching based on key characteristics
    const matchedTraits = [];
    let totalScore = 0;

    // Example matching logic - would be more sophisticated in practice
    if (gardenData.zoneAnalysis && gardenData.zoneAnalysis.sunClass) {
      const sunMatch = userInput.sunPreferences?.some(sun =>
        gardenData.zoneAnalysis.sunClass.id.includes(sun)
      );
      if (sunMatch) {
        matchedTraits.push('sun preference');
        totalScore += 20;
      }
    }

    if (gardenData.plantCatalog && gardenData.plantCatalog.crops) {
      const plantCount = gardenData.plantCatalog.crops.length;
      if (plantCount > 0) {
        matchedTraits.push(`plant catalog with ${plantCount} crops`);
        totalScore += 10;
      }
    }

    // Return bounded intent match result
    return {
      matched: totalScore > 0,
      confidence: Math.min(100, totalScore),
      matchedTraits,
      gardenData,
      userInput
    };
  };

  const buildResponse = () => {
    if (!gardenData || !userInput) {
      return null;
    }

    // Validate inputs to prevent runtime errors
    if (typeof gardenData !== 'object' || gardenData === null) {
      return null;
    }

    if (typeof userInput !== 'object' || userInput === null) {
      return null;
    }

    const intentMatch = matchIntent(userInput, gardenData);

    // Build response based on bounded intent matching
    const response = {
      intentMatch,
      recommendations: [],
      analysis: {},
      timestamp: new Date().toISOString()
    };

    if (intentMatch.matched) {
      // Add recommendations based on matched intent
      response.recommendations = [
        {
          type: 'planting',
          priority: 'high',
          description: 'Based on your garden characteristics and preferences, consider these plant options'
        }
      ];

      response.analysis = {
        ...analysis,
        matchedIntent: intentMatch
      };
    }

    return response;
  };

  // Trigger response building when data changes
  React.useEffect(() => {
    if (gardenData && userInput) {
      const response = buildResponse();
      onBuildResponse?.(response);
    }
  }, [gardenData, userInput]);

  if (loading) return <div className="loading">Analyzing garden...</div>;
  if (error) return <div className="error">Error: {error.message}</div>;

  return (
    <div className="garden-response-builder">
      <h2>Garden Response Builder</h2>
      <p>Building response based on bounded intent matching...</p>
    </div>
  );
}