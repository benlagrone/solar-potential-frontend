import React, { useState, useEffect } from 'react';
import { refreshFeeds } from '../services/feedService';

const FeedRefresh = () => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshStatus, setRefreshStatus] = useState(null);
  const [error, setError] = useState(null);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setError(null);

    try {
      const result = await refreshFeeds();
      setRefreshStatus(result);
    } catch (err) {
      setError(err.message || 'Failed to refresh feeds');
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    // Auto-refresh on component mount
    handleRefresh();
  }, []);

  return (
    <div className="feed-refresh">
      <button
        onClick={handleRefresh}
        disabled={isRefreshing}
        className="refresh-button"
      >
        {isRefreshing ? 'Refreshing...' : 'Refresh Feeds'}
      </button>

      {error && (
        <div className="error-message">
          Error: {error}
        </div>
      )}

      {refreshStatus && (
        <div className="status-message">
          Refreshed: {JSON.stringify(refreshStatus)}
        </div>
      )}
    </div>
  );
};

export default FeedRefresh;