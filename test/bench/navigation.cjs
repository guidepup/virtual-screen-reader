const { benchmark, createDocument } = require("./utils.cjs");

module.exports = async function runNavigationBenchmarks() {
  const results = [];

  for (const direction of ["next", "previous"]) {
    results.push(await benchmark(
      direction + ": 100 navigation commands in a 500-control document",
      async () => {
        const dom = createDocument({ count: 500 });
        const { Virtual } = require("../../lib/cjs/index.cjs");
        const virtual = new Virtual();
        await virtual.start({ container: dom.window.document.body, window: dom.window });
        return {
          virtual,
          cleanup: async () => { await virtual.stop(); dom.window.close(); },
        };
      },
      async ({ virtual }) => {
        for (let index = 0; index < 100; index += 1) await virtual[direction]();
      },
      100,
    ));
  }

  results.push(await benchmark(
    "sequential traversal: complete 500-control document",
    async () => {
      const dom = createDocument({ count: 500 });
      const { Virtual } = require("../../lib/cjs/index.cjs");
      const virtual = new Virtual();
      await virtual.start({ container: dom.window.document.body, window: dom.window });
      return {
        virtual,
        cleanup: async () => { await virtual.stop(); dom.window.close(); },
      };
    },
    async ({ virtual }) => {
      while ((await virtual.lastSpokenPhrase()) !== "end of document") await virtual.next();
    },
    1000,
  ));

  return results;
};
