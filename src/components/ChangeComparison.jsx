import React, { useState, useEffect } from 'react';
import { comparePlans } from '../services/planService.js';

const ChangeComparison = ({ planVersions }) => {
  const [selectedVersion1, setSelectedVersion1] = useState('');
  const [selectedVersion2, setSelectedVersion2] = useState('');
  const [comparisonData, setComparisonData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (planVersions && planVersions.length >= 2) {
      setSelectedVersion1(planVersions[0].id);
      setSelectedVersion2(planVersions[1].id);
    }
  }, [planVersions]);

  const handleCompare = async () => {
    if (!selectedVersion1 || !selectedVersion2) return;

    setLoading(true);

    try {
      // Call the plan service to compare plans
      const comparisonResult = await comparePlans(planVersions, selectedVersion1, selectedVersion2);
      setComparisonData(comparisonResult);
    } catch (error) {
      console.error('Error comparing plans:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleCompare();
  }, [selectedVersion1, selectedVersion2]);

  if (!planVersions || planVersions.length < 2) {
    return (
      <div className="change-comparison">
        <h3>Change Comparison</h3>
        <p>Please select at least two plan versions to compare.</p>
      </div>
    );
  }

  return (
    <div className="change-comparison">
      <h3>Change Comparison</h3>

      <div className="comparison-controls">
        <div className="control-group">
          <label htmlFor="version1">Version 1:</label>
          <select
            id="version1"
            value={selectedVersion1}
            onChange={(e) => setSelectedVersion1(e.target.value)}
          >
            {planVersions.map(version => (
              <option key={version.id} value={version.id}>
                {version.name || `Version ${version.id}`}
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label htmlFor="version2">Version 2:</label>
          <select
            id="version2"
            value={selectedVersion2}
            onChange={(e) => setSelectedVersion2(e.target.value)}
          >
            {planVersions.map(version => (
              <option key={version.id} value={version.id}>
                {version.name || `Version ${version.id}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && <p>Comparing plans...</p>}

      {comparisonData && !loading && (
        <div className="comparison-results">
          <h4>Comparison: {comparisonData.version1.name || `Version ${comparisonData.version1.id}`} vs {comparisonData.version2.name || `Version ${comparisonData.version2.id}`}</h4>

          <div className="changes-section">
            <h5>Added Plants</h5>
            {comparisonData.changes.added.length > 0 ? (
              <ul>
                {comparisonData.changes.added.map(plant => (
                  <li key={plant.id}>{plant.name} ({plant.type})</li>
                ))}
              </ul>
            ) : (
              <p>No plants added.</p>
            )}
          </div>

          <div className="changes-section">
            <h5>Removed Plants</h5>
            {comparisonData.changes.removed.length > 0 ? (
              <ul>
                {comparisonData.changes.removed.map(plant => (
                  <li key={plant.id}>{plant.name} ({plant.type})</li>
                ))}
              </ul>
            ) : (
              <p>No plants removed.</p>
            )}
          </div>

          <div className="changes-section">
            <h5>Modified Plants</h5>
            {comparisonData.changes.modified.length > 0 ? (
              <ul>
                {comparisonData.changes.modified.map(plant => (
                  <li key={plant.id}>{plant.name} ({plant.type})</li>
                ))}
              </ul>
            ) : (
              <p>No plants modified.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ChangeComparison;