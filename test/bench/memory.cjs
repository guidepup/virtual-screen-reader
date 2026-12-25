const {
  createDocument,
  WARMUP_ITERATIONS,
  MEASURED_ITERATIONS,
  median,
  medianAbsoluteDeviation,
  percentile,
} = require("./utils.cjs");

module.exports = async function runMemoryBenchmarks() {
  if (typeof global.gc !== "function") {
    throw new Error("Memory benchmarks require --expose-gc.");
  }

  const { Virtual } = require("../../lib/cjs/index.cjs");

  const results = [];

  for (const count of [100, 500, 1000]) {
    const samples = [];

    for (
      let iteration = 0;
      iteration < WARMUP_ITERATIONS + MEASURED_ITERATIONS;
      iteration += 1
    ) {
      global.gc();

      const dom = createDocument({ count });

      global.gc();

      const before = process.memoryUsage().heapUsed;
      const virtual = new Virtual();

      await virtual.start({
        container: dom.window.document.body,
        window: dom.window,
      });

      global.gc();

      const after = process.memoryUsage().heapUsed;

      if (iteration >= WARMUP_ITERATIONS) {
        samples.push(after - before);
      }

      await virtual.stop();

      dom.window.close();

      global.gc();
    }

    const medianBytes = median(samples);

    results.push({
      name: "retained heap after start: " + count + " controls",
      warmupIterations: WARMUP_ITERATIONS,
      iterations: samples.length,
      medianBytes,
      madBytes: medianAbsoluteDeviation(samples),
      p90Bytes: percentile(samples, 0.9),
      samplesBytes: samples,
    });
  }

  return results;
};
