import { virtual } from "../../src/index.js";

describe("hidden container recovery", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  it("builds the tree when a hidden reading container becomes visible", async () => {
    const container = document.createElement("div");
    container.hidden = true;
    container.setAttribute("aria-owns", "");
    document.body.appendChild(container);

    await virtual.start({ container });
    expect(await virtual.spokenPhraseLog()).toEqual([]);

    container.hidden = false;
    container.innerHTML = "<button>Recovered action</button>";
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("button, Recovered action");
  });

  it("accepts a document node and falls back to the global document for interactions", async () => {
    await virtual.start({ container: document });

    expect(await virtual.spokenPhraseLog()).toEqual([]);
  });
});
