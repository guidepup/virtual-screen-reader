import { virtual } from "../../src/index.js";

describe("TreeBuildContext edge cases", () => {
  afterEach(async () => {
    await virtual.stop();

    jest.restoreAllMocks();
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

  it("should ignore disabled stylesheets while building the spoken tree", async () => {
    document.head.innerHTML = "<style>.concealed { display: none; }</style>";
    document.body.innerHTML =
      '<button class="concealed">Visible action</button>';
    document.styleSheets[0]!.disabled = true;

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toContain(
      "button, Visible action",
    );
  });

  it("should use native styles when stylesheet rules cannot be read", async () => {
    document.head.innerHTML = "<style>.concealed { display: none; }</style>";
    document.body.innerHTML = `
      <button class="concealed">Hidden action</button>
      <button>Visible action</button>
    `;

    const inaccessibleSheet = {
      disabled: false,
      get cssRules(): CSSRuleList {
        throw new DOMException("Stylesheet is inaccessible", "SecurityError");
      },
    };

    jest
      .spyOn(document, "styleSheets", "get")
      .mockReturnValue([inaccessibleSheet] as unknown as StyleSheetList);

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Visible action",
      "end of document",
    ]);
  });

  it("should fall back to native styles for invalid non-pseudo selectors", async () => {
    document.head.innerHTML = "<style>.concealed { display: none; }</style>";
    document.body.innerHTML = `
      <button class="concealed">Hidden action</button>
      <button>Visible action</button>
    `;

    const invalidSheet = {
      disabled: false,
      cssRules: [
        {
          selectorText: "button[",
          style: {
            getPropertyValue: (property: string) =>
              property === "display" ? "none" : "",
          },
        },
      ],
    };

    jest
      .spyOn(document, "styleSheets", "get")
      .mockReturnValue([invalidSheet] as unknown as StyleSheetList);

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Visible action",
      "end of document",
    ]);
  });

  it("should scan stylesheet rules in an open ShadowRoot", async () => {
    const host = document.createElement("div");
    const shadowRoot = host.attachShadow({ mode: "open" });
    shadowRoot.innerHTML = '<button class="concealed">Hidden action</button>';
    Object.defineProperty(shadowRoot, "styleSheets", {
      configurable: true,
      value: [
        {
          disabled: false,
          cssRules: [
            {
              selectorText: ".concealed",
              style: {
                getPropertyValue: (property: string) =>
                  property === "display" ? "none" : "",
              },
            },
          ],
        },
      ],
    });

    const getComputedStyle = window.getComputedStyle;
    jest
      .spyOn(window, "getComputedStyle")
      .mockImplementation((element, pseudoElement) => {
        if (element === shadowRoot.querySelector("button")) {
          return {
            display: "none",
            visibility: "visible",
            getPropertyValue: (property: string) =>
              property === "display"
                ? "none"
                : property === "visibility"
                  ? "visible"
                  : "",
          } as CSSStyleDeclaration;
        }

        return getComputedStyle.call(window, element, pseudoElement);
      });

    document.body.appendChild(host);
    await virtual.start({ container: document.body });

    for (
      let index = 0;
      index < 8 && (await virtual.lastSpokenPhrase()) !== "end of document";
      index++
    ) {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).not.toContain(
      "button, Hidden action",
    );
  });

  it("should preserve visible content when getComputedStyle is unavailable", async () => {
    document.body.innerHTML =
      '<button style="display:none">Fallback action</button>';
    const getComputedStyleDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "getComputedStyle",
    )!;
    Object.defineProperty(window, "getComputedStyle", {
      configurable: true,
      value: undefined,
    });

    try {
      await virtual.start({
        container: document.body,
        userEvent: {
          click: async () => {},
          keyboard: async () => {},
          pointer: async () => {},
          type: async () => {},
        },
      });

      while ((await virtual.lastSpokenPhrase()) !== "end of document") {
        await virtual.next();
      }

      expect(await virtual.spokenPhraseLog()).toContain(
        "button, Fallback action",
      );
    } finally {
      await virtual.stop();
      Object.defineProperty(
        window,
        "getComputedStyle",
        getComputedStyleDescriptor,
      );
    }
  });

  it("should use UA display rules for hidden referenced accessible-name targets", async () => {
    document.body.innerHTML = `
      <style id="label">Referenced label</style>
      <button aria-labelledby="label">Fallback label</button>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "button, Referenced label",
    );
  });

  it("should support a text-node container without a defaultView", async () => {
    document.body.textContent = "Text without a window";
    const textNode = document.body.firstChild!;
    const defaultViewDescriptor = Object.getOwnPropertyDescriptor(
      document,
      "defaultView",
    );
    Object.defineProperty(document, "defaultView", {
      configurable: true,
      value: null,
    });

    try {
      await virtual.start({
        container: textNode,
        userEvent: {
          click: async () => {},
          keyboard: async () => {},
          pointer: async () => {},
          type: async () => {},
        },
      });

      expect(await virtual.spokenPhraseLog()).toContain(
        "Text without a window",
      );
    } finally {
      await virtual.stop();
      if (defaultViewDescriptor) {
        Object.defineProperty(document, "defaultView", defaultViewDescriptor);
      } else {
        Reflect.deleteProperty(document, "defaultView");
      }
    }
  });

  it("should work when a custom DOM omits HTMLButtonElement", async () => {
    document.body.innerHTML = "<p>Custom document text</p>";
    const buttonConstructorDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "HTMLButtonElement",
    )!;
    Object.defineProperty(window, "HTMLButtonElement", {
      configurable: true,
      value: undefined,
    });

    try {
      await virtual.start({ container: document.body });

      while ((await virtual.lastSpokenPhrase()) !== "end of document") {
        await virtual.next();
      }

      expect(await virtual.spokenPhraseLog()).toContain("Custom document text");
    } finally {
      await virtual.stop();
      Object.defineProperty(
        window,
        "HTMLButtonElement",
        buttonConstructorDescriptor,
      );
    }
  });

  it("should skip non-configurable labels descriptors during public traversal", async () => {
    document.body.innerHTML = "<p>Custom document text</p>";
    const buttonConstructorDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "HTMLButtonElement",
    )!;
    class NonConfigurableButton {}
    Object.defineProperty(NonConfigurableButton.prototype, "labels", {
      configurable: false,
      value: [],
    });
    Object.defineProperty(window, "HTMLButtonElement", {
      configurable: true,
      value: NonConfigurableButton,
    });

    try {
      await virtual.start({ container: document.body });

      while ((await virtual.lastSpokenPhrase()) !== "end of document") {
        await virtual.next();
      }

      expect(await virtual.spokenPhraseLog()).toContain("Custom document text");
    } finally {
      await virtual.stop();
      Object.defineProperty(
        window,
        "HTMLButtonElement",
        buttonConstructorDescriptor,
      );
    }
  });

  it("should restore labels descriptors if public tree construction throws", async () => {
    document.body.setAttribute("aria-owns", "missing");
    document.body.innerHTML += "<button>Action</button>";
    const labelsDescriptor = Object.getOwnPropertyDescriptor(
      HTMLButtonElement.prototype,
      "labels",
    );
    const querySelectorAll = document.body.querySelectorAll.bind(document.body);
    jest
      .spyOn(document.body, "querySelectorAll")
      .mockImplementation((selector) => {
        if (selector === "[aria-flowto], [aria-owns]") {
          throw new Error("Tree relationship scan failed");
        }

        return querySelectorAll(selector);
      });

    try {
      await expect(
        virtual.start({ container: document.body }),
      ).rejects.toThrow("Tree relationship scan failed");

      expect(
        Object.getOwnPropertyDescriptor(HTMLButtonElement.prototype, "labels"),
      ).toEqual(labelsDescriptor);
    } finally {
      await virtual.stop();
    }
  });

  it("should allow inline display to override UA display: none on closed dialog", async () => {
    document.body.innerHTML = `
      <dialog id="closed">Hidden dialog</dialog>
      <dialog id="forced" style="display: block">Forced dialog</dialog>
      <input type="hidden" value="secret" />
      <template><button>Template action</button></template>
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
      <section style="display: flex"><button>Flex action</button></section>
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
      "button, Flex action",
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

  it("omits unsupported elements when their computed style lookup throws", async () => {
    document.body.innerHTML = `
      <button>Supported control</button>
      <math><mi>Unsupported math</mi></math>
    `;

    const getComputedStyle = window.getComputedStyle;
    jest
      .spyOn(window, "getComputedStyle")
      .mockImplementation((element, pseudoElement) => {
        if (element.localName === "math") {
          throw new Error("Unsupported element");
        }

        return getComputedStyle.call(window, element, pseudoElement);
      });

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toContain("button, Supported control");
    expect(await virtual.spokenPhraseLog()).not.toContain("Unsupported math");
  });

  it("omits elements whose hidden-state accessor throws", async () => {
    document.body.innerHTML = `
      <button>Supported control</button>
      <button id="unsupported">Unsupported control</button>
    `;
    Object.defineProperty(document.getElementById("unsupported")!, "hidden", {
      configurable: true,
      get: () => {
        throw new Error("Unsupported hidden state");
      },
    });

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    const phrases = await virtual.spokenPhraseLog();
    expect(phrases).toContain("button, Supported control");
    expect(phrases).not.toContain("button, Unsupported control");
  });

  it("ignores an invalid pseudo-element selector without hiding its host", async () => {
    document.body.innerHTML = "<button class='pseudo'>Visible action</button>";

    const fakeSheet = {
      disabled: false,
      cssRules: [
        {
          selectorText: ".pseudo::before(",
          style: {
            getPropertyValue: (property: string) =>
              property === "display" ? "none" : "",
          },
        },
      ],
    };

    jest
      .spyOn(document, "styleSheets", "get")
      .mockReturnValue([fakeSheet] as unknown as StyleSheetList);

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toContain(
      "button, Visible action",
    );
  });
});
