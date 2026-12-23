const { JSDOM } = require("jsdom");
const { performance } = require("node:perf_hooks");

const WARMUP_ITERATIONS = 10;
const MEASURED_ITERATIONS = 30;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function percentile(values, percentileValue) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * percentileValue) - 1)];
}

function medianAbsoluteDeviation(values) {
  const center = median(values);
  return median(values.map((value) => Math.abs(value - center)));
}

function createDocument({ count = 100, shape = "wide", naming = "text" } = {}) {
  const elements = Array.from({ length: count }, (_, index) => {
    const label = "Item " + index;
    const accessibleName =
      naming === "labelledby"
        ? '<span id="label-' + index + '">' + label + '</span><button aria-labelledby="label-' + index + '">Open</button>'
        : naming === "aria-label"
          ? '<button aria-label="' + label + '">Open</button>'
          : "<button>" + label + "</button>";

    return shape === "deep"
      ? "<div><section><article>" + accessibleName + "</article></section></div>"
      : "<li>" + accessibleName + "</li>";
  }).join("");

  const content = shape === "deep" ? elements : "<ul>" + elements + "</ul>";
  return new JSDOM("<!doctype html><html><body>" + content + "</body></html>");
}

async function benchmark(name, prepare, operation, operationsPerRun = 1) {
  const samples = [];

  for (let index = 0; index < WARMUP_ITERATIONS + MEASURED_ITERATIONS; index += 1) {
    const context = await prepare();
    const start = performance.now();

    try {
      await operation(context);
      const elapsed = performance.now() - start;
      if (index >= WARMUP_ITERATIONS) samples.push(elapsed);
    } finally {
      if (context && context.cleanup) await context.cleanup();
    }
  }

  const medianMs = median(samples);
  const madMs = medianAbsoluteDeviation(samples);
  const p90Ms = percentile(samples, 0.9);

  return {
    name,
    warmupIterations: WARMUP_ITERATIONS,
    iterations: samples.length,
    operationsPerRun,
    medianMs: Number(medianMs.toFixed(3)),
    madMs: Number(madMs.toFixed(3)),
    p90Ms: Number(p90Ms.toFixed(3)),
    operationsPerSecond: Number((operationsPerRun * 1000 / medianMs).toFixed(1)),
    samplesMs: samples.map((sample) => Number(sample.toFixed(3))),
  };
}

module.exports = {
  benchmark,
  createDocument,
  WARMUP_ITERATIONS,
  MEASURED_ITERATIONS,
  median,
  medianAbsoluteDeviation,
  percentile,
};
