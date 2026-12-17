import test from "node:test";
import assert from "node:assert/strict";

import { refreshFeeds, refreshFeed, getAllFeeds } from "./feedService.js";

test("refreshFeeds handles missing feeds gracefully", async () => {
  const result = await refreshFeeds();

  assert.equal(result.success, true);
  assert.equal(result.totalFeeds, 4);
  assert.equal(result.activeFeeds, 3);
  assert.equal(result.missingFeeds, 1);
  assert.ok(result.message.includes("Successfully refreshed"));
});

test("refreshFeed handles missing feed correctly", async () => {
  try {
    const result = await refreshFeed('feed-2');
    assert.equal(result.success, false);
    assert.equal(result.error, 'Feed is missing');
  } catch (error) {
    // This should not throw but return an error object
    assert.fail("Expected function to return error object, not throw");
  }
});

test("getAllFeeds returns all feeds with their status", async () => {
  const feeds = await getAllFeeds();

  assert.equal(feeds.length, 4);
  assert.ok(feeds.some(feed => feed.status === 'missing'));
});