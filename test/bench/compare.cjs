#!/usr/bin/env node

const fs = require("node:fs");

const [basePath, headPath] = process.argv.slice(2);
if (!basePath || !headPath) {
  throw new Error(
    "Usage: node compare.cjs <base-results.json> <head-results.json>",
  );
}

const base = JSON.parse(fs.readFileSync(basePath, "utf8"));
const head = JSON.parse(fs.readFileSync(headPath, "utf8"));

const percent = (baseValue, headValue) =>
  ((headValue - baseValue) / baseValue) * 100;

const format = (value, unit) =>
  unit === "bytes"
    ? (value / 1024).toFixed(1) + " KiB"
    : value.toFixed(3) + " ms";

const change = (baseValue, headValue) => {
  const delta = percent(baseValue, headValue);

  return (delta > 0 ? "+" : "") + delta.toFixed(1) + "%";
};

const baseSuites = Object.keys(base.suites).sort();
const headSuites = Object.keys(head.suites).sort();

if (JSON.stringify(baseSuites) !== JSON.stringify(headSuites)) {
  throw new Error("Benchmark suites differ between base and PR revisions");
}

const lines = [
  "## Benchmark comparison: PR head vs base",
  "",
  "| Suite | Benchmark | Base median | PR median | Median change | Base MAD | PR MAD | Base p90 | PR p90 | p90 change |",
  "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
];

for (const suiteName of baseSuites) {
  const baseResults = base.suites[suiteName];
  const headResults = head.suites[suiteName];

  const baseByName = new Map(
    baseResults.map((result) => [result.name, result]),
  );
  const headByName = new Map(
    headResults.map((result) => [result.name, result]),
  );

  const baseNames = [...baseByName.keys()].sort();
  const headNames = [...headByName.keys()].sort();

  if (JSON.stringify(baseNames) !== JSON.stringify(headNames)) {
    throw new Error(
      "Benchmark cases differ between base and PR revisions in suite: " +
        suiteName,
    );
  }

  for (const baseResult of baseResults) {
    const headResult = headByName.get(baseResult.name);
    const memory = baseResult.medianBytes !== undefined;
    const unit = memory ? "bytes" : "ms";
    const medianBase = memory ? baseResult.medianBytes : baseResult.medianMs;
    const medianHead = memory ? headResult.medianBytes : headResult.medianMs;
    const madBase = memory ? baseResult.madBytes : baseResult.madMs;
    const madHead = memory ? headResult.madBytes : headResult.madMs;
    const p90Base = memory ? baseResult.p90Bytes : baseResult.p90Ms;
    const p90Head = memory ? headResult.p90Bytes : headResult.p90Ms;

    lines.push(
      "| " +
        suiteName +
        " | " +
        baseResult.name +
        " | " +
        format(medianBase, unit) +
        " | " +
        format(medianHead, unit) +
        " | " +
        change(medianBase, medianHead) +
        " | " +
        format(madBase, unit) +
        " | " +
        format(madHead, unit) +
        " | " +
        format(p90Base, unit) +
        " | " +
        format(p90Head, unit) +
        " | " +
        change(p90Base, p90Head) +
        " |",
    );
  }
}

lines.push(
  "",
  "Base: `" + base.generatedAt + "` · PR: `" + head.generatedAt + "`",
  "Node: " +
    head.node +
    " · V8: " +
    head.v8 +
    " · Runner: " +
    head.platform +
    "/" +
    head.arch +
    " (" +
    head.cpus +
    " CPUs)",
  "",
  "Positive changes mean slower execution (or more retained heap for memory); negative changes mean faster execution (or less retained heap). MAD (median absolute deviation) describes sample spread; p90 is the 90th-percentile sample. Raw samples are retained in the JSON reports. Each case uses 10 warm-up and 30 measured iterations. Both revisions run on the same GitHub Actions runner; comparisons remain informational.",
);

process.stdout.write(lines.join("\n") + "\n");
