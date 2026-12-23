#!/usr/bin/env node

const fs = require("node:fs");

const [basePath, headPath] = process.argv.slice(2);
if (!basePath || !headPath) {
  throw new Error("Usage: node compare.cjs <base-results.json> <head-results.json>");
}

const base = JSON.parse(fs.readFileSync(basePath, "utf8"));
const head = JSON.parse(fs.readFileSync(headPath, "utf8"));

const percent = (baseValue, headValue) => ((headValue - baseValue) / baseValue) * 100;
const format = (value, unit) => unit === "bytes"
  ? (value / 1024).toFixed(1) + " KiB"
  : value.toFixed(3) + " ms";
const change = (baseValue, headValue) => {
  const delta = percent(baseValue, headValue);
  return (delta > 0 ? "+" : "") + delta.toFixed(1) + "%";
};

const lines = [
  "## Benchmark comparison: PR head vs base",
  "",
  "| Suite | Benchmark | Base median | PR median | Median change | Base p95 | PR p95 | p95 change |",
  "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
];

for (const [suiteName, baseResults] of Object.entries(base.suites)) {
  const headResults = head.suites[suiteName] || [];
  const headByName = new Map(headResults.map((result) => [result.name, result]));

  for (const baseResult of baseResults) {
    const headResult = headByName.get(baseResult.name);
    if (!headResult) {
      lines.push(`| ${suiteName} | ${baseResult.name} | ${format(baseResult.medianMs ?? baseResult.medianBytes, baseResult.medianBytes === undefined ? "ms" : "bytes")} | — | missing | — | — | — |`);
      continue;
    }

    const memory = baseResult.medianBytes !== undefined;
    const unit = memory ? "bytes" : "ms";
    const medianBase = memory ? baseResult.medianBytes : baseResult.medianMs;
    const medianHead = memory ? headResult.medianBytes : headResult.medianMs;
    const p95Base = baseResult.p95Ms;
    const p95Head = headResult.p95Ms;
    lines.push(
      `| ${suiteName} | ${baseResult.name} | ${format(medianBase, unit)} | ${format(medianHead, unit)} | ${change(medianBase, medianHead)} | ${memory ? "—" : format(p95Base, "ms")} | ${memory ? "—" : format(p95Head, "ms")} | ${memory ? "—" : change(p95Base, p95Head)} |`
    );
  }
}

lines.push(
  "",
  `Base: \`${base.generatedAt}\` · PR: \`${head.generatedAt}\``,
  `Node: ${head.node} · V8: ${head.v8} · Runner: ${head.platform}/${head.arch} (${head.cpus} CPUs)`,
  "",
  "Positive median/p95 changes mean slower execution (or more retained heap for the memory suite); negative changes mean faster execution (or less retained heap). Results are informational: seven timed samples per case, and small differences may be noise. Both revisions were benchmarked on the same GitHub Actions runner with the PR's benchmark harness."
);

process.stdout.write(lines.join("\n") + "\n");
