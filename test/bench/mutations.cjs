const { benchmark, createDocument } = require("./utils.cjs");

const DOCUMENT_SIZE = 1000;

module.exports = async function runMutationBenchmarks() {
  const results = [];

  results.push(await benchmark(
    "attribute mutations: 50 aria-label updates in a " + DOCUMENT_SIZE + "-control document",
    async () => {
      const dom = createDocument({ count: DOCUMENT_SIZE });
      const { Virtual } = require("../../lib/cjs/index.cjs");
      const virtual = new Virtual();
      await virtual.start({ container: dom.window.document.body, window: dom.window });
      return {
        dom,
        virtual,
        buttons: dom.window.document.querySelectorAll("button"),
        cleanup: async () => { await virtual.stop(); dom.window.close(); },
      };
    },
    async ({ buttons, virtual }) => {
      for (let index = 0; index < 50; index += 1) {
        buttons[index].setAttribute("aria-label", "Updated " + index);
        await virtual.next();
      }
    },
    50,
  ));

  results.push(await benchmark(
    "structural mutations: 25 append/remove cycles in a " + DOCUMENT_SIZE + "-control document",
    async () => {
      const dom = createDocument({ count: DOCUMENT_SIZE });
      const { Virtual } = require("../../lib/cjs/index.cjs");
      const virtual = new Virtual();
      await virtual.start({ container: dom.window.document.body, window: dom.window });
      return {
        dom,
        virtual,
        cleanup: async () => { await virtual.stop(); dom.window.close(); },
      };
    },
    async ({ dom, virtual }) => {
      const list = dom.window.document.querySelector("ul");
      for (let index = 0; index < 25; index += 1) {
        const item = dom.window.document.createElement("li");
        item.innerHTML = "<button>Added " + index + "</button>";
        list.appendChild(item);
        await virtual.next();
        list.removeChild(item);
        await virtual.next();
      }
    },
    50,
  ));

  return results;
};
