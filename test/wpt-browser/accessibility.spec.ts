import { expect, test } from "@playwright/test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { build } from "tsup";
import { loadAll } from "js-yaml";
import path from "node:path";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";

type WptResult = {
  status: number;
  message: string | null;
  tests: { name: string; status: number; message: string | null }[];
};

const origin = "http://web-platform.test";
const wptRoot = path.resolve(__dirname, "../wpt");
const reporter = "/resources/testharnessreport.js";
const vendor = "/resources/testdriver-vendor.js";
const allowlist = path.join(__dirname, "to-run.yaml");
const suites = loadAll(readFileSync(allowlist, "utf8"), {
  filename: allowlist,
});

function isMapping(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const fixtures = new Map<string, [string, RegExp][]>();

for (const suite of suites) {
  if (!isMapping(suite) || typeof suite.DIR !== "string" || !suite.DIR) {
    throw new Error("Each browser WPT allowlist document must specify a DIR");
  }

  const { DIR, ...files } = suite;

  for (const [file, subtests] of Object.entries(files)) {
    const fixture = `${DIR}/${file}`;

    if (!isMapping(subtests) || fixtures.has(fixture)) {
      throw new Error(`Invalid or duplicate browser WPT entry: ${fixture}`);
    }

    const failures = Object.entries(subtests).map(
      ([name, expectation]): [string, RegExp] => {
        if (
          !Array.isArray(expectation) ||
          expectation.length !== 2 ||
          expectation[0] !== "fail" ||
          typeof expectation[1] !== "string" ||
          !expectation[1]
        ) {
          throw new Error(
            `Invalid browser WPT expectation: ${fixture}: ${name}`,
          );
        }

        return [name, new RegExp(expectation[1])];
      },
    );

    fixtures.set(fixture, failures);
  }
}

let driver: string;

test.beforeAll(async () => {
  const outDir = await mkdtemp(path.join(tmpdir(), "vsr-wpt-"));

  try {
    await build({
      config: false,
      entry: { testdriver: path.join(__dirname, "testdriver.ts") },
      format: "iife",
      platform: "browser",
      noExternal: [/.*/],
      env: { NODE_ENV: "production" },
      outDir,
      outExtension: () => ({ js: ".js" }),
      silent: true,
    });

    driver = await readFile(path.join(outDir, "testdriver.js"), "utf8");
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});

for (const [fixture, expectedFailures] of fixtures) {
  test(fixture, async ({ page }, testInfo) => {
    const errors: string[] = [];
    const result = Promise.withResolvers<WptResult>();

    page.on("pageerror", (error) => errors.push(error.message));

    await page.exposeFunction("reportWptResult", result.resolve);

    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());

      if (url.origin !== origin) {
        await route.abort();

        return;
      }

      const file = path.resolve(wptRoot, `.${url.pathname}`);

      if (url.pathname === vendor || url.pathname === reporter) {
        const original = await readFile(file, "utf8");

        const instrumentation =
          url.pathname === vendor
            ? driver
            : `add_completion_callback((tests, { status, message }) => {
                window.reportWptResult({
                  status,
                  message,
                  tests: tests.map(({ name, status, message }) => ({ name, status, message })),
                });
              });`;

        await route.fulfill({
          contentType: "text/javascript",
          body: `${original}\n${instrumentation}`,
        });
      } else {
        await route.fulfill({ path: file });
      }
    });

    const response = await page.goto(`${origin}/${fixture}`);

    expect(response?.ok(), `Could not load WPT fixture: ${fixture}`).toBe(true);

    const { status, message, tests } = await result.promise;

    expect(errors).toEqual([]);
    expect(status, message ?? "WPT harness status").toBe(0);
    expect(tests.length).toBeGreaterThan(0);

    const failures = tests.filter((subtest) => subtest.status !== 0);

    expect(failures).toHaveLength(expectedFailures.length);

    expect(failures).toEqual(
      expect.arrayContaining(
        expectedFailures.map(([name, diagnostic]) => ({
          name,
          status: 1,
          message: expect.stringMatching(diagnostic),
        })),
      ),
    );

    testInfo.annotations.push({
      type: "WPT results",
      description: `${tests.length - failures.length} passed, ${failures.length} expected failures`,
    });
  });
}
