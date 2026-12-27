import { virtual } from "../../src/index.js";

describe("Slot content", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  it("exposes both fallback slot content and assigned light DOM content", async () => {
    const fallbackHost = document.createElement("div");
    fallbackHost.attachShadow({ mode: "open" }).innerHTML =
      "<slot>Fallback content</slot>";
    document.body.appendChild(fallbackHost);

    const assignedHost = document.createElement("div");
    assignedHost.innerHTML = '<span slot="label">Assigned content</span>';
    assignedHost.attachShadow({ mode: "open" }).innerHTML =
      '<slot name="label">Unused fallback</slot>';
    document.body.appendChild(assignedHost);

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    const phrases = await virtual.spokenPhraseLog();
    expect(phrases).toContain("Fallback content");
    expect(phrases).toContain("Assigned content");
    expect(phrases).not.toContain("Unused fallback");
  });

  it("announces children of a slot outside a shadow root", async () => {
    document.body.innerHTML = "<slot><button>Light DOM action</button></slot>";

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("button, Light DOM action");
    expect(virtual.activeNode).toBe(document.querySelector("button"));
  });
});
