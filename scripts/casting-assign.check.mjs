import assert from "node:assert/strict";

const { assignBots } = await import("../src/lib/casting-assign.ts");
const at = (homes, busy) => Object.fromEntries(assignBots(homes, busy));

// both bots: each in its own call
assert.deepEqual(at([0, 1], [true, true]), { 0: 0, 1: 1 });
assert.deepEqual(at([0, 1], [false, true]), { 1: 1 });
assert.deepEqual(at([0, 1], [true, false]), { 0: 0 });
// bot 2 missing: bot 1 covers call 2 until call 1 has people, then call 1 wins
assert.deepEqual(at([0], [false, true]), { 0: 1 });
assert.deepEqual(at([0], [true, true]), { 0: 0 });
// bot 1 missing: bot 2 covers call 1 first
assert.deepEqual(at([1], [true, true]), { 1: 0 });
assert.deepEqual(at([1], [false, true]), { 1: 1 });
// nobody anywhere, or no bots
assert.deepEqual(at([0, 1], [false, false]), {});
assert.deepEqual(at([], [true, true]), {});
console.log("casting-assign ok");
