import test from "node:test";
import assert from "node:assert/strict";

import { zoneService } from "./zoneService.js";

test("assignPlantToZone should validate input", async () => {
  // Test missing plantId
  try {
    await zoneService.assignPlantToZone({ zoneId: 'zone-1' });
    assert.fail('Should have thrown an error');
  } catch (error) {
    assert.ok(error.message.includes('Plant ID and Zone ID are required'));
  }

  // Test missing zoneId
  try {
    await zoneService.assignPlantToZone({ plantId: 'plant-1' });
    assert.fail('Should have thrown an error');
  } catch (error) {
    assert.ok(error.message.includes('Plant ID and Zone ID are required'));
  }
});

test("assignPlantToZone should return assignment result", async () => {
  const result = await zoneService.assignPlantToZone({
    plantId: 'plant-1',
    zoneId: 'zone-1'
  });

  assert.ok(result.success);
  assert.equal(result.plantId, 'plant-1');
  assert.equal(result.zoneId, 'zone-1');
  assert.ok(result.assignedAt);
  assert.ok(result.message.includes('Plant successfully assigned'));
});

test("getAvailableZones should return zones", async () => {
  const zones = await zoneService.getAvailableZones();

  assert.ok(Array.isArray(zones));
  assert.ok(zones.length > 0);
  assert.ok(zones[0].id);
  assert.ok(zones[0].name);
});