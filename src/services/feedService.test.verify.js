// Simple verification that our feed service exports the expected functions
import { refreshFeedData, getFeedData } from './feedService.js';

// This file is just to verify the export structure works
console.log('Feed service module loaded successfully');
console.log('refreshFeedData function exists:', typeof refreshFeedData === 'function');
console.log('getFeedData function exists:', typeof getFeedData === 'function');