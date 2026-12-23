const { JSDOM } = require("jsdom");
const { performance } = require("node:perf_hooks");

const WARMUP_ITERATIONS = 2;
const MEASURED_ITERATIONS = 7;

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

  const sorted = [...samples].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];

  return {
    name,
    iterations: samples.length,
    operationsPerRun,
    medianMs: Number(median.toFixed(3)),
    p95Ms: Number(p95.toFixed(3)),
    operationsPerSecond: Number((operationsPerRun * 1000 / median).toFixed(1)),
    samplesMs: samples.map((sample) => Number(sample.toFixed(3))),
  };
}

module.exports = { benchmark, createDocument };
