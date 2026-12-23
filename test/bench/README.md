# Benchmarks

These benchmarks measure Virtual Screen Reader through its public Virtual API.
They intentionally avoid importing implementation details from src/.

## Running

Build the package first, then run every suite:

~~~sh
npm run build
npm run bench
~~~

Run an individual suite with npm run bench:tree, npm run bench:navigation,
npm run bench:mutations, npm run bench:accessible-names, or npm run bench:memory.

The memory suite requires Node's explicit garbage collection support and is
included in the aggregate command.

Results are written to .bench-results/benchmark-results.json. Set BENCH_OUTPUT
to change the output path.

## Methodology

- DOM fixtures are generated locally and deterministically with jsdom.
- Fixture creation and Virtual Screen Reader startup are outside the timed
  section for navigation and mutation scenarios; startup is the timed operation
  for tree and accessible-name scenarios.
- Each timed case has two warm-up runs and seven measured runs. Reports include
  raw samples, median, p95, and operations per second.
- Memory results compare heap usage after garbage collection immediately before
  and after starting a Virtual Screen Reader instance. They are indicative
  retained-heap measurements, not allocation profiles.
- Suites run sequentially in one process. Avoid comparing results from
  materially different Node versions or runner hardware.

GitHub Actions runs the suite as an informational workflow and uploads the JSON
report. It does not enforce performance thresholds.
