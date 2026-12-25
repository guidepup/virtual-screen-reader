const { benchmark, createDocument } = require("./utils.cjs");

const DOCUMENT_SIZE = 100;
const ATTRIBUTE_OPERATIONS_PER_RUN = 50;
const STRUCTURAL_CYCLES_PER_RUN = 25;

module.exports = async function runMutationBenchmarks() {
  const results = [];

  results.push(
    await benchmark(
      "attribute mutations: " +
        ATTRIBUTE_OPERATIONS_PER_RUN +
        " aria-label update + next operations in a " +
        DOCUMENT_SIZE +
        "-control document",
      async () => {
        const dom = createDocument({ count: DOCUMENT_SIZE });

        const { Virtual } = require("../../lib/cjs/index.cjs");

        const virtual = new Virtual();

        await virtual.start({
          container: dom.window.document.body,
          window: dom.window,
        });

        return {
          dom,
          virtual,
          buttons: dom.window.document.querySelectorAll("button"),
          cleanup: async () => {
            await virtual.stop();

            dom.window.close();
          },
        };
      },
      async ({ buttons, virtual }) => {
        for (let index = 0; index < ATTRIBUTE_OPERATIONS_PER_RUN; index += 1) {
          buttons[index].setAttribute("aria-label", "Updated " + index);

          await virtual.next();
        }
      },
      ATTRIBUTE_OPERATIONS_PER_RUN,
    ),
  );

  results.push(
    await benchmark(
      "structural mutations: " +
        STRUCTURAL_CYCLES_PER_RUN +
        " append/remove cycles (" +
        STRUCTURAL_CYCLES_PER_RUN * 2 +
        " mutation + next operations) in a " +
        DOCUMENT_SIZE +
        "-control document",
      async () => {
        const dom = createDocument({ count: DOCUMENT_SIZE });

        const { Virtual } = require("../../lib/cjs/index.cjs");

        const virtual = new Virtual();

        await virtual.start({
          container: dom.window.document.body,
          window: dom.window,
        });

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
        const list = dom.window.document.querySelector("ul");

        for (let index = 0; index < STRUCTURAL_CYCLES_PER_RUN; index += 1) {
          const item = dom.window.document.createElement("li");

          item.innerHTML = "<button>Added " + index + "</button>";

          list.appendChild(item);

          await virtual.next();

          list.removeChild(item);

          await virtual.next();
        }
      },
      STRUCTURAL_CYCLES_PER_RUN * 2,
    ),
  );

  return results;
};
