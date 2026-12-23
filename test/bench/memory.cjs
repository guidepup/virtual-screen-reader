const { createDocument } = require("./utils.cjs");

module.exports = async function runMemoryBenchmarks() {
  if (typeof global.gc !== "function") {
    throw new Error("Memory benchmarks require --expose-gc.");
  }

  const { Virtual } = require("../../lib/cjs/index.cjs");
  const results = [];

  for (const count of [100, 500, 1000]) {
    const samples = [];

    for (let iteration = 0; iteration < 5; iteration += 1) {
      global.gc();
      const dom = createDocument({ count });
      global.gc();
      const before = process.memoryUsage().heapUsed;
      const virtual = new Virtual();
      await virtual.start({ container: dom.window.document.body, window: dom.window });
      global.gc();
      const after = process.memoryUsage().heapUsed;
      samples.push(after - before);
      await virtual.stop();
      dom.window.close();
    }

    const sorted = [...samples].sort((a, b) => a - b);
    results.push({
      name: "retained heap after start: " + count + " controls",
      iterations: samples.length,
      medianBytes: sorted[Math.floor(sorted.length / 2)],
      samplesBytes: samples,
    });
  }

  return results;
};
