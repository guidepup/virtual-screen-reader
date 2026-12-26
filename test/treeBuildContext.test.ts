import { TreeBuildContext } from "../src/treeBuildContext";

describe("TreeBuildContext", () => {
  afterEach(() => {
    document.head.innerHTML = "";
    document.body.innerHTML = "";
    jest.restoreAllMocks();
  });

  it("should skip disabled stylesheets", () => {
    document.head.innerHTML = "<style>.hidden { display: none; }</style>";
    document.body.innerHTML = '<button class="hidden">Visible</button>';

    const sheet = document.styleSheets[0];
    sheet.disabled = true;

    const context = new TreeBuildContext(document.body);
    const button = document.querySelector("button")!;

    expect(context.isHiddenByStyle(button)).toBe(false);
  });

  it("should fall back to native getComputedStyle when cssRules throws (e.g. cross-origin stylesheet)", () => {
    document.body.innerHTML = "<button>Visible</button>";

    const fakeSheet = {
      disabled: false,
      get cssRules(): CSSRuleList {
        throw new Error("SecurityError");
      },
    };

    jest
      .spyOn(document, "styleSheets", "get")
      .mockReturnValue([fakeSheet] as unknown as StyleSheetList);

    const context = new TreeBuildContext(document.body);
    const button = document.querySelector("button")!;

    expect(context.isHiddenByStyle(button)).toBe(false);
  });

  it("should fall back to native getComputedStyle when a selector fails querySelectorAll", () => {
    document.body.innerHTML = "<button>Visible</button>";

    const fakeSheet = {
      disabled: false,
      cssRules: [
        {
          selectorText: ":invalid-pseudo(((",
          style: {
            getPropertyValue: (prop: string) =>
              prop === "display" ? "none" : "",
          },
        },
      ],
    };

    jest
      .spyOn(document, "styleSheets", "get")
      .mockReturnValue([fakeSheet] as unknown as StyleSheetList);

    const context = new TreeBuildContext(document.body);
    const button = document.querySelector("button")!;

    expect(context.isHiddenByStyle(button)).toBe(false);
  });

  it("should handle environments without getComputedStyle", () => {
    document.body.innerHTML = "<button>Visible</button>";

    const fakeDoc = {
      defaultView: null,
      nodeType: 9,
      styleSheets: [],
      getElementsByTagName: () => [],
    };
    const fakeContainer = {
      nodeType: 1,
      ownerDocument: fakeDoc,
      getRootNode: () => fakeDoc,
    } as unknown as Element;

    const context = new TreeBuildContext(fakeContainer);
    const button = document.querySelector("button")!;

    expect(context.isHiddenByStyle(button)).toBe(false);
    expect(
      context.accNameOptions
        .getComputedStyle(button)
        .getPropertyValue("display"),
    ).toBe("inline");
    expect(context.run(() => "ok")).toBe("ok");
  });

  it("should restore original labels descriptors even when run throws and skip missing/non-configurable prototypes", () => {
    document.body.innerHTML = "<button>Click</button>";
    const origDescriptor = Object.getOwnPropertyDescriptor(
      HTMLButtonElement.prototype,
      "labels",
    );
    const context = new TreeBuildContext(document.body);

    expect(() =>
      context.run(() => {
        throw new Error("boom");
      }),
    ).toThrow("boom");

    expect(
      Object.getOwnPropertyDescriptor(HTMLButtonElement.prototype, "labels"),
    ).toEqual(origDescriptor);

    const fakeProto = {};
    Object.defineProperty(fakeProto, "labels", {
      configurable: false,
      get: () => [],
    });
    const fakeDoc = {
      defaultView: {
        getComputedStyle: window.getComputedStyle.bind(window),
        HTMLButtonElement: { prototype: fakeProto },
      },
      nodeType: 9,
      styleSheets: [],
      getElementsByTagName: () => [],
    };
    const fakeContainer = {
      nodeType: 1,
      ownerDocument: fakeDoc,
      getRootNode: () => fakeDoc,
    } as unknown as Element;

    expect(new TreeBuildContext(fakeContainer).run(() => 42)).toBe(42);
  });

  it("should resolve UA display, inline all, and shadow root stylesheets cleanly", () => {
    document.body.innerHTML = `
      <template id="tpl">Hidden</template>
      <q id="quote">Quote</q>
      <div id="reset" style="all: initial">Reset</div>
      <div id="flex" style="display: flex">Flex</div>
    `;

    const docContext = new TreeBuildContext(document);
    const flexStyle = docContext.accNameOptions.getComputedStyle(
      document.getElementById("flex")!,
    );

    expect(flexStyle.getPropertyValue("display")).toBe("flex");
    expect(flexStyle.getPropertyValue("color")).toBe("");

    const context = new TreeBuildContext(document.body);

    expect(
      context.accNameOptions
        .getComputedStyle(document.getElementById("tpl")!)
        .getPropertyValue("display"),
    ).toBe("none");
    expect(
      context.accNameOptions
        .getComputedStyle(document.getElementById("quote")!)
        .getPropertyValue("display"),
    ).toBe("inline");
    expect(
      context.accNameOptions
        .getComputedStyle(document.getElementById("reset")!)
        .getPropertyValue("display"),
    ).toBe("block");

    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = '<button class="s-hide">Hidden</button>';
    Object.defineProperty(shadow, "styleSheets", {
      value: [
        {
          disabled: false,
          cssRules: [
            {
              selectorText: ".s-hide",
              style: {
                getPropertyValue: (prop: string) =>
                  prop === "display" ? "none" : "",
              },
            },
          ],
        },
      ],
    });

    context.addShadowRoot(shadow);
    // Calling a second time is a no-op.
    context.addShadowRoot(shadow);

    expect(context.isHiddenByStyle(shadow.querySelector("button")!)).toBe(
      false,
    );
  });
});
