const { benchmark, createDocument } = require("./utils.cjs");

module.exports = async function runTreeBenchmarks() {
  const results = [];

  for (const count of [100, 1000, 10000]) {
    results.push(await benchmark(
      "start: " + count + " simple controls",
      async () => {
        const dom = createDocument({ count });
        const { Virtual } = require("../../lib/cjs/index.cjs");
        const virtual = new Virtual();
        return {
          virtual,
          dom,
          cleanup: async () => { await virtual.stop(); dom.window.close(); },
        };
      },
      async ({ virtual, dom }) => {
        await virtual.start({ container: dom.window.document.body, window: dom.window });
      },
    ));
  }

  for (const shape of ["wide", "deep"]) {
    results.push(await benchmark(
      "start: 1000 " + shape + " controls",
      async () => {
        const dom = createDocument({ count: 1000, shape });
        const { Virtual } = require("../../lib/cjs/index.cjs");
        const virtual = new Virtual();
        return {
          virtual,
          dom,
          cleanup: async () => { await virtual.stop(); dom.window.close(); },
        };
      },
      async ({ virtual, dom }) => {
        await virtual.start({ container: dom.window.document.body, window: dom.window });
      },
    ));
  }

  return results;
};
