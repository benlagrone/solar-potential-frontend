import test from "node:test";
import assert from "node:assert/strict";

import { comparePlanVersions } from "./planService.js";

test("comparePlanVersions should return correct changes", () => {
  const version1 = {
    id: "v1",
    name: "Spring Plan",
    plants: [
      { id: "p1", name: "Tomato", type: "vegetable" },
      { id: "p2", name: "Basil", type: "herb" }
    ]
  };

  const version2 = {
    id: "v2",
    name: "Summer Plan",
    plants: [
      { id: "p1", name: "Tomato", type: "vegetable" },
      { id: "p2", name: "Basil", type: "herb" },
      { id: "p3", name: "Zucchini", type: "vegetable" }
    ]
  };

  const result = comparePlanVersions(version1, version2);

  assert.ok(result);
  assert.equal(result.added.length, 1);
  assert.equal(result.removed.length, 0);
  assert.equal(result.modified.length, 0);
  assert.equal(result.added[0].name, "Zucchini");
});