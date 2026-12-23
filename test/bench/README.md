# Benchmarks

These benchmarks measure Virtual Screen Reader through its public Virtual API.

## Running

Run every suite with:

```sh
npm run bench
```

Run an individual suite with the corresponding `npm run bench:<suite>` command.

Each command builds the package before running its benchmark suite.

Results are written to `.bench-results/benchmark-results.json`. Set `BENCH_OUTPUT`
to change the output path.

## Coverage

- Tree startup: flat documents with 100, 500 and 1,000 controls; a deeply
  nested document with 1,000 controls across 100 nested levels.
- Navigation: 100 consecutive `next()` commands against documents containing
  100, 500 and 1,000 controls.
- Mutations: 50 `aria-label` update + navigation operations and 25 append/remove
  cycles (50 mutation + navigation operations) against a 100-control document.
- Accessible names: text content, `aria-label` and `aria-labelledby` on
  100-control documents.
- Memory: retained heap after startup for documents containing 100, 500 and
  1,000 controls.

## Methodology

- DOM fixtures are generated locally and deterministically with jsdom.
- Fixture creation and Virtual Screen Reader startup are outside the timed
  section for navigation and mutation scenarios; startup is the timed operation
  for tree and accessible-name scenarios.
- For mutation throughput, one operation is a DOM change followed by one `next()` call; each append/remove cycle contains two operations.
- Every timed case uses 10 warm-up iterations and 30 measured iterations.
  Reports retain raw samples and include median, median absolute deviation
  (MAD), p90 and throughput.
- Memory measurements use the same 10 warm-ups and 30 measured iterations,
  forcing garbage collection before and after startup. They measure retained
  heap, not allocation profiles.
- Suites run sequentially in one process. Avoid comparing results from
  materially different Node versions or runner hardware.
