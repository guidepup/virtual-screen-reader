# Benchmarks

These benchmarks measure Virtual Screen Reader through its public Virtual API.
They intentionally avoid importing implementation details from src/.

## Running

Run every suite with:

~~~sh
npm run bench
~~~

Run an individual suite with npm run bench:tree, npm run bench:navigation,
npm run bench:mutations, npm run bench:accessible-names, or npm run bench:memory.
Each command builds the package before running its benchmark suite.

Results are written to .bench-results/benchmark-results.json. Set BENCH_OUTPUT
to change the output path.

## Methodology

- DOM fixtures are generated locally and deterministically with jsdom.
- Fixture creation and Virtual Screen Reader startup are outside the timed
  section for navigation and mutation scenarios; startup is the timed operation
  for tree and accessible-name scenarios.
- Each timed case has two warm-up runs and seven measured runs. Reports include
  raw samples, median, p95, and throughput.
- Memory results compare heap usage after garbage collection immediately before
  and after starting a Virtual Screen Reader instance. They are indicative
  retained-heap measurements, not allocation profiles.
- Suites run sequentially in one process. Avoid comparing results from
  materially different Node versions or runner hardware.

On pull requests, GitHub Actions runs the same harness against both the PR head and
its base revision on the same runner, then posts or updates a comparison comment.
The base checkout receives the harness from the PR so the comparison remains
possible when the benchmark suite is first introduced. Both JSON reports and the
Markdown comparison are uploaded as an artifact. Pushes to main still produce a
standalone benchmark report. The workflow is informational and does not enforce
performance thresholds.
