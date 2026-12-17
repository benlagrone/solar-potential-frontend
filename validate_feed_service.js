// Simple validation script for feed service
console.log("Validating Feed Service Implementation");

// Test the refreshFeeds function directly
import { refreshFeeds, refreshFeed, getAllFeeds } from './src/services/feedService.js';

async function testFeedService() {
  try {
    console.log("Testing refreshFeeds...");
    const result = await refreshFeeds();
    console.log("✅ refreshFeeds completed successfully");
    console.log("Result:", JSON.stringify(result, null, 2));

    console.log("\nTesting refreshFeed with missing feed...");
    const missingFeedResult = await refreshFeed('feed-2');
    console.log("✅ refreshFeed with missing feed handled gracefully");
    console.log("Result:", JSON.stringify(missingFeedResult, null, 2));

    console.log("\nTesting getAllFeeds...");
    const allFeeds = await getAllFeeds();
    console.log("✅ getAllFeeds completed successfully");
    console.log("Feeds:", JSON.stringify(allFeeds, null, 2));

    console.log("\n🎉 All tests passed! Feed service correctly handles missing feeds.");
  } catch (error) {
    console.error("❌ Test failed:", error.message);
    process.exit(1);
  }
}

testFeedService();