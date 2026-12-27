# Tests

## Web Platform Tests

### jsdom

The Web Platform Test implementation is derived from the jsdom project's setup, see https://github.com/jsdom/jsdom/blob/2f8a730/test/README.md for further details.

### Playwright

[The browser suite](./wpt-browser) serves unchanged fixture HTML and resources from the pinned WPT submodule. It instruments only WPT's testdriver vendor hook and result reporter: Chromium provides the DOM, and the local Virtual Screen Reader tree provides computed labels and roles. The [YAML allowlist](./wpt-browser/to-run.yaml) lists fixtures by `DIR` and matches expected failures by upstream subtest name and assertion diagnostic.
