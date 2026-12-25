const { benchmark, createDocument } = require("./utils.cjs");

const COMMANDS_PER_SAMPLE = 100;

module.exports = async function runNavigationBenchmarks() {
  const results = [];

  for (const count of [100, 500, 1000]) {
    results.push(
      await benchmark(
        "next: " +
          COMMANDS_PER_SAMPLE +
          " navigation commands in a " +
          count +
          "-control document",
        async () => {
          const dom = createDocument({ count });

          const { Virtual } = require("../../lib/cjs/index.cjs");

          const virtual = new Virtual();

          await virtual.start({
            container: dom.window.document.body,
            window: dom.window,
          });

          return {
            virtual,
            cleanup: async () => {
              await virtual.stop();

              dom.window.close();
            },
          };
        },
        async ({ virtual }) => {
          for (let index = 0; index < COMMANDS_PER_SAMPLE; index += 1) {
            await virtual.next();
          }
        },
        COMMANDS_PER_SAMPLE,
      ),
    );
  }

  return results;
};
