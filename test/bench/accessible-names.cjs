const { benchmark, createDocument } = require("./utils.cjs");

module.exports = async function runAccessibleNameBenchmarks() {
  const results = [];

  for (const naming of ["text", "aria-label", "labelledby"]) {
    for (const count of [100, 500]) {
      results.push(await benchmark(
        "start: " + count + " controls with " + naming + " accessible names",
        async () => {
          const dom = createDocument({ count, naming });
          const { Virtual } = require("../../lib/cjs/index.cjs");
          const virtual = new Virtual();
          return {
            dom,
            virtual,
            cleanup: async () => { await virtual.stop(); dom.window.close(); },
          };
        },
        async ({ dom, virtual }) => {
          await virtual.start({ container: dom.window.document.body, window: dom.window });
        },
      ));
    }
  }

  return results;
};
