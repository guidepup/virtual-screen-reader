const { benchmark, createDocument } = require("./utils.cjs");

const DOCUMENT_SIZE = 100;

module.exports = async function runAccessibleNameBenchmarks() {
  const results = [];

  for (const naming of ["text", "aria-label", "labelledby"]) {
    results.push(
      await benchmark(
        "start: " +
          DOCUMENT_SIZE +
          " controls with " +
          naming +
          " accessible names",
        async () => {
          const dom = createDocument({ count: DOCUMENT_SIZE, naming });

          const { Virtual } = require("../../lib/cjs/index.cjs");

          const virtual = new Virtual();

          return {
            dom,
            virtual,
            cleanup: async () => {
              await virtual.stop();
              dom.window.close();
            },
          };
        },
        async ({ dom, virtual }) => {
          await virtual.start({
            container: dom.window.document.body,
            window: dom.window,
          });
        },
      ),
    );
  }

  return results;
};
