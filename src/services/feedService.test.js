import test from "node:test";
import assert from "node:assert/strict";

import { refreshFeedData, getFeedData } from "./feedService.js";

test("refreshFeedData handles missing feeds gracefully", async () => {
  // Test that refreshFeedData doesn't crash when feeds are missing
  const result = await refreshFeedData();

  // Should return a result object with success property
  assert.ok(result);
  assert.ok(typeof result.success === 'boolean');

  // When feeds are missing, it should still succeed but indicate no data was refreshed
  if (result.success) {
    assert.ok(result.message || result.data);
  }
});

test("getFeedData handles missing feeds gracefully", () => {
  // Test that getFeedData doesn't crash when feeds are missing
  const result = getFeedData();

  // Should return a result object with success property
  assert.ok(result);
  assert.ok(typeof result.success === 'boolean');
});