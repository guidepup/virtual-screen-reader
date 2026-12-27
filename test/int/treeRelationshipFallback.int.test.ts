import { virtual } from "../../src/index.js";

describe("relationship-based tree building", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.removeAttribute("aria-flowto");
    document.body.removeAttribute("aria-owns");
    document.body.innerHTML = "";
  });

  it("preserves dialog and feed ancestry in a relationship-backed tree", async () => {
    document.body.setAttribute("aria-flowto", "target");
    document.body.innerHTML = `
      <div role="feed">
        <article><button>Like this article</button></article>
      </div>
      <div role="dialog"><button>Dialog action</button></div>
      <p id="target">Alternate target</p>
    `;

    await virtual.start({ container: document.body });

    for (let index = 0; index < 20; index++) {
      await virtual.next();
    }

    const phrases = await virtual.spokenPhraseLog();
    expect(phrases).toContain("article");
    expect(phrases).toContain("button, Like this article");
    expect(phrases).toContain("dialog");
    expect(phrases).toContain("button, Dialog action");
  });

  it("does not use a hidden descendant as an aria-owns source", async () => {
    document.body.setAttribute("aria-owns", "");
    document.body.innerHTML = `
      <div hidden aria-owns="target">Hidden owner</div>
      <p id="target">Visible target</p>
    `;

    await virtual.start({ container: document.body });

    for (let index = 0; index < 20; index++) {
      await virtual.next();
    }

    const phrases = await virtual.spokenPhraseLog();
    expect(phrases).toContain("Visible target");
    expect(phrases).not.toContain("Hidden owner");
  });
});
