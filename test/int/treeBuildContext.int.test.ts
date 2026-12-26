import { virtual } from "../../src/index.js";

describe("TreeBuildContext edge cases", () => {
  afterEach(async () => {
    await virtual.stop();

    document.head.innerHTML = "";
    document.body.innerHTML = "";
  });

  it("should respect author stylesheet rules hiding elements via display: none and visibility: hidden", async () => {
    document.head.innerHTML = `
      <style>
        .hide-display { display: none; }
        .hide-visibility { visibility: hidden; }
        .benign { color: red; }
      </style>
    `;
    document.body.innerHTML = `
      <button class="hide-display">Hidden Display</button>
      <button class="hide-visibility">Hidden Visibility</button>
      <button class="benign">Visible Button</button>
    `;

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Visible Button",
      "end of document",
    ]);
  });

  it("should allow inline display to override UA display: none on closed dialog", async () => {
    document.body.innerHTML = `
      <dialog id="closed">Hidden dialog</dialog>
      <dialog id="forced" style="display: block">Forced dialog</dialog>
      <input type="hidden" value="secret" />
    `;

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "dialog",
      "Forced dialog",
      "end of dialog",
      "end of document",
    ]);
  });

  it("should compute accessible names from <label> elements associated with buttons and inputs", async () => {
    document.body.innerHTML = `
      <label for="btn-1">External Label</label>
      <button id="btn-1">Inner Text</button>
      <label for="input-1">Username</label>
      <input id="input-1" type="text" />
      <button>Unlabelled Button</button>
    `;

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "External Label",
      "button, External Label",
      "Inner Text",
      "end of button, External Label",
      "Username",
      "textbox, Username",
      "button, Unlabelled Button",
      "end of document",
    ]);
  });

  it("should respect inherited inline visibility: hidden for descendants of aria-labelledby targets", async () => {
    document.body.innerHTML = `
      <div style="visibility: hidden">
        <div id="lbl"><span>Hidden Child</span>Visible?</div>
      </div>
      <button aria-labelledby="lbl">Fallback</button>
    `;

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Visible?",
      "Fallback",
      "end of button, Visible?",
      "end of document",
    ]);
  });

  it("should fall back to title when aria-description is empty, and preserve whitespace-only aria-description", async () => {
    document.body.innerHTML = `
      <button aria-description="" title="Fallback title">First</button>
      <button aria-description="   " title="Should not be used">Second</button>
      <button aria-description="Explicit description" title="Ignored">Third</button>
    `;

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, First, Fallback title",
      "button, Second",
      "button, Third, Explicit description",
      "end of document",
    ]);
  });

  it("should respect Shadow DOM inline styles and labels", async () => {
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });

    shadow.innerHTML = `
      <button style="display: none">Shadow Hidden</button>
      <label for="s-input">Shadow Label</label>
      <input id="s-input" type="text" />
    `;
    document.body.appendChild(host);

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "Shadow Label",
      "textbox, Shadow Label",
      "end of document",
    ]);
  });

  it("should handle @media rules, inline all, noscript, ruby rp, and button title/text edge cases", async () => {
    document.head.innerHTML = `
      <style>
        @media all {
          .media-hidden { display: none; }
        }
        .pseudo::before { display: none; }
      </style>
    `;
    document.body.innerHTML = `
      <button class="media-hidden">Media Hidden</button>
      <button class="pseudo" title="Button Title"></button>
      <button id="multi-text"></button>
      <div style="all: initial">All Reset</div>
      <ruby>Base<rp>(</rp><rt>Top</rt><rp>)</rp></ruby>
      <noscript>No Script</noscript>
    `;

    const multiText = document.getElementById("multi-text")!;
    multiText.appendChild(document.createTextNode("Hello "));
    multiText.appendChild(document.createTextNode("World"));

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Media Hidden",
      "button, Button Title",
      "button, Hello World",
      "Hello",
      "World",
      "end of button, Hello World",
      "All Reset",
      "Base",
      "Top",
      "No Script",
      "end of document",
    ]);
  });

  it("should handle dynamic inline visibility updates after initial tree creation", async () => {
    document.body.innerHTML = `
      <button id="target">Toggle Me</button>
    `;

    await virtual.start({ container: document.body });

    const target = document.getElementById("target")!;
    target.style.display = "none";

    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("document");

    target.style.display = "";

    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("button, Toggle Me");
  });
});
