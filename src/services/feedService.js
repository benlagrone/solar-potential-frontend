// Mock implementation of feed service for handling missing feeds
const mockFeedData = {
  feeds: [
    { id: 'feed-1', name: 'Weather Feed', lastUpdated: new Date(), status: 'active' },
    { id: 'feed-2', name: 'Market Data Feed', lastUpdated: new Date(), status: 'active' },
    { id: 'feed-3', name: 'News Feed', lastUpdated: new Date(), status: 'active' }
  ],
  lastRefresh: new Date()
};

// Simulate API call to refresh feed data
export const refreshFeedData = async () => {
  try {
    // Simulate network request delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Check if feeds exist (this would be replaced with actual API calls)
    const feedsExist = checkFeedsExist();

    if (!feedsExist) {
      return {
        success: false,
        error: 'One or more feeds are missing or unavailable',
        data: null
      };
    }

    // Simulate successful refresh
    const refreshedData = {
      ...mockFeedData,
      lastRefresh: new Date()
    };

    // Save to localStorage for persistence
    localStorage.setItem('feedData', JSON.stringify(refreshedData));
    localStorage.setItem('feedLastUpdated', refreshedData.lastRefresh.toISOString());

    return {
      success: true,
      data: refreshedData,
      error: null
    };
  } catch (error) {
    console.error('Error refreshing feed data:', error);
    return {
      success: false,
      error: error.message || 'Failed to refresh feed data',
      data: null
    };
  }
};

// Check if feeds are available (mock implementation)
const checkFeedsExist = () => {
  // In a real implementation, this would check actual feed availability
  // For now, we'll simulate missing feeds occasionally
  const feeds = localStorage.getItem('feedData');
  return feeds !== null;
};

// Get current feed data
export const getFeedData = () => {
  try {
    const data = localStorage.getItem('feedData');
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error('Error getting feed data:', error);
    return null;
  }
};

// Initialize feed service
export const initializeFeedService = () => {
  // Check if we have existing data
  const existingData = getFeedData();

  if (!existingData) {
    // Set up initial mock data
    localStorage.setItem('feedData', JSON.stringify(mockFeedData));
    localStorage.setItem('feedLastUpdated', mockFeedData.lastRefresh.toISOString());
  }
};

// Handle missing feed scenarios
export const handleMissingFeeds = (feeds) => {
  if (!feeds || !Array.isArray(feeds)) {
    return {
      success: false,
      error: 'Invalid feeds data provided',
      missingFeeds: []
    };
  }

  const missingFeeds = feeds.filter(feed => !feed || !feed.id || !feed.name);

  if (missingFeeds.length > 0) {
    return {
      success: false,
      error: `Missing ${missingFeeds.length} feed(s)`,
      missingFeeds: missingFeeds.map(f => f?.id || 'unknown')
    };
  }

  return {
    success: true,
    error: null,
    missingFeeds: []
  };
};

// Fetch feed data with proper error handling
export const fetchFeedData = async () => {
  try {
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 500));

    // In a real implementation, this would be an actual API call:
    // const response = await fetch('/api/feeds');
    // if (!response.ok) throw new Error('Failed to fetch feeds');
    // return await response.json();

    // Mock response
    return {
      success: true,
      data: mockFeedData,
      error: null
    };
  } catch (error) {
    console.error('Error fetching feed data:', error);
    return {
      success: false,
      error: error.message || 'Failed to fetch feed data',
      data: null
    };
  }
};