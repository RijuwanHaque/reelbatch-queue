const assert = require("node:assert/strict");
let seed = 71;
function rand(n) {
  seed = (seed * 16807) % 2147483647;
  return seed % n;
}
const { moveTo, manifest, restoreList } = require("./core");
for (let i = 0; i < 1000; i++) {
  const q = Array.from({ length: 1 + rand(50) }, (_, j) => ({
      name: j + ".mp4",
      caption: "Caption " + j,
      url: "blob:local",
    })),
    from = rand(q.length),
    to = rand(q.length),
    item = q[from];
  moveTo(q, from, to);
  assert.equal(q[to], item);
  const data = manifest(q);
  assert.ok(!JSON.stringify(data).includes("blob:"));
  const restored = restoreList(data);
  q.forEach((x, k) => {
    assert.equal(restored[k].name, x.name);
    assert.equal(restored[k].caption, x.caption);
  });
}
console.log("1,000 scenarios passed");
