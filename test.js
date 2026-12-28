const assert = require("node:assert/strict"),
  { move, manifest } = require("./core");
const q = [{ name: "A", url: "local" }, { name: "B" }];
move(q, 0, -1);
assert.equal(q[0].name, "A");
move(q, 0, 1);
assert.deepEqual(manifest(q), [
  { order: 1, name: "B" },
  { order: 2, name: "A" },
]);
move(q, 1, 1);
assert.equal(q[1].name, "A");

const { restoreList, slot } = require("./core");
assert.deepEqual(restoreList([{ name: "A", order: 1, url: "remote" }]), [
  { name: "A" },
]);
assert.throws(() => restoreList([{ name: "A", order: 2 }]));
assert.equal(slot("2026-10-01T23:50Z", 15, 1), "2026-10-02T00:05:00.000Z");
assert.throws(() => slot("2026-10-01T23:50Z", -5, 1));
const clip = { name: "one.mp4", caption: "First clip", url: "blob:private" };
assert.deepEqual(restoreList(manifest([clip])), [
  { name: "one.mp4", caption: "First clip" },
]);
assert.throws(() => restoreList([{ order: 1, name: "A", caption: 123 }]));
assert.equal(JSON.stringify(manifest([clip])).includes("blob:"), false);
const { moveTo, clipInfo } = require("./core");
const order = [{ name: "A" }, { name: "B" }, { name: "C" }];
moveTo(order, 2, 0);
assert.equal(order[0].name, "C");
moveTo(order, 0, 2);
assert.equal(order[0].name, "A");
assert.throws(() => moveTo(order, 0, 99));
assert.equal(clipInfo(1080, 1920, 62.6), "Portrait · 1080 × 1920 · 1:03");
assert.equal(clipInfo(640, 360, 3), "Landscape · 640 × 360 · 0:03");
assert.equal(clipInfo(0, 0, NaN), "Preview unavailable");
