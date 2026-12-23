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

## Coverage

- Tree startup: simple documents with 100, 1,000 and 10,000 controls; wide and
  deep document shapes with 1,000 controls each.
- Navigation: 100 consecutive `next()` commands against documents containing
  100, 1,000 and 10,000 controls.
- Mutations: 50 `aria-label` updates and 25 append/remove cycles against a
  1,000-control document.
- Accessible names: text content, `aria-label` and `aria-labelledby` on
  1,000-control documents.
- Memory: retained heap after startup for documents containing 100, 1,000 and
  10,000 controls.

## Methodology

- DOM fixtures are generated locally and deterministically with jsdom.
- Fixture creation and Virtual Screen Reader startup are outside the timed
  section for navigation and mutation scenarios; startup is the timed operation
  for tree and accessible-name scenarios.
- Every timed case uses 10 warm-up iterations and 30 measured iterations.
  Reports retain raw samples and include median, median absolute deviation
  (MAD), p90 and throughput.
- Memory measurements use the same 10 warm-ups and 30 measured iterations,
  forcing garbage collection before and after startup. They measure retained
  heap, not allocation profiles.
- Suites run sequentially in one process. Avoid comparing results from
  materially different Node versions or runner hardware.

On pull requests, GitHub Actions runs the same harness against both the PR head and
its base revision on the same runner, then posts or updates a comparison comment.
The base checkout runs the benchmark suite already present at the base revision.
Both JSON reports and the Markdown comparison are uploaded as an artifact. Pushes to main still produce a
standalone benchmark report. The workflow is informational and does not enforce
performance thresholds.
