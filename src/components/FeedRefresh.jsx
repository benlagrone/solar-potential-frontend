import React, { useState, useEffect } from 'react';
import { refreshFeedData } from '../services/feedService';

const FeedRefresh = () => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState(null);

  const handleRefresh = async () => {
    if (isRefreshing) return;

    setIsRefreshing(true);
    setError(null);

    try {
      const result = await refreshFeedData();
      if (result.success) {
        setLastUpdated(new Date());
        localStorage.setItem('feedLastUpdated', new Date().toISOString());
      } else {
        setError(result.error || 'Failed to refresh feed data');
      }
    } catch (err) {
      setError(err.message || 'An unexpected error occurred');
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    // Load initial last updated time
    const savedLastUpdated = localStorage.getItem('feedLastUpdated');
    if (savedLastUpdated) {
      setLastUpdated(new Date(savedLastUpdated));
    }
  }, []);

  return (
    <div className="feed-refresh">
      <button
        onClick={handleRefresh}
        disabled={isRefreshing}
        className="refresh-button"
      >
        {isRefreshing ? 'Refreshing...' : 'Refresh Feed'}
      </button>

      {lastUpdated && (
        <p className="last-updated">
          Last updated: {lastUpdated.toLocaleString()}
        </p>
      )}

      {error && (
        <div className="error-message">
          Error: {error}
        </div>
      )}
    </div>
  );
};

export default FeedRefresh;