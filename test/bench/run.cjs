const os = require("node:os");
const { writeFileSync, mkdirSync } = require("node:fs");
const { dirname, resolve } = require("node:path");

const suites = {
  tree: require("./tree.cjs"),
  navigation: require("./navigation.cjs"),
  mutations: require("./mutations.cjs"),
  "accessible-names": require("./accessible-names.cjs"),
  memory: require("./memory.cjs"),
};

async function main() {
  const requested = process.argv[2] || "all";

  const selected =
    requested === "all"
      ? Object.entries(suites)
      : [[requested, suites[requested]]];

  if (selected.some(([, suite]) => typeof suite !== "function")) {
    throw new Error(
      'Unknown benchmark suite "' +
        requested +
        '". Choose: ' +
        Object.keys(suites).join(", ") +
        ", all.",
    );
  }

  const results = {};

  for (const [name, runSuite] of selected) {
    console.log("\n## " + name);

    results[name] = await runSuite();

    for (const result of results[name]) {
      if (result.medianMs !== undefined) {
        console.log(
          result.name +
            ": median " +
            result.medianMs +
            " ms, MAD " +
            result.madMs +
            " ms, p90 " +
            result.p90Ms +
            " ms, " +
            result.operationsPerSecond +
            " ops/s",
        );
      } else {
        console.log(
          result.name +
            ": median " +
            (result.medianBytes / 1024).toFixed(1) +
            " KiB, MAD " +
            (result.madBytes / 1024).toFixed(1) +
            " KiB, p90 " +
            (result.p90Bytes / 1024).toFixed(1) +
            " KiB",
        );
      }
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    node: process.version,
    v8: process.versions.v8,
    platform: process.platform,
    arch: process.arch,
    cpus: os.cpus().length,
    suites: results,
  };

  const output = resolve(
    process.env.BENCH_OUTPUT || ".bench-results/benchmark-results.json",
  );

  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, JSON.stringify(report, null, 2) + "\n");

  console.log("\nBenchmark report written to " + output);
}

main().catch((error) => {
  console.error(error);

  process.exitCode = 1;
});
