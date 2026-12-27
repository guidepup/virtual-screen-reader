import { virtual } from "../../src/index.js";
import { waitFor } from "@testing-library/dom";

function createIframe({
  html = "",
  head = "",
  title,
}: {
  html?: string;
  head?: string;
  title?: string;
} = {}) {
  const iframe = document.createElement("iframe");

  if (title) {
    iframe.title = title;
  }

  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument!;

  if (head) {
    iframeDoc.head.innerHTML = head;
  }

  iframeDoc.body.innerHTML = html;

  return { iframe, iframeDoc };
}

describe("Iframes", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  it("announces an inserted alert inside the frame, not the document mutation itself", async () => {
    const { iframeDoc } = createIframe({ title: "Alerts" });
    await virtual.start({ container: document.body });

    iframeDoc.append(iframeDoc.createComment("Document metadata"));
    iframeDoc.body.innerHTML = '<div role="alert">Frame alert</div>';

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "assertive: Frame alert",
    ]);
  });

  it("should preserve labelled iframe content when rebuilding its frame", async () => {
    const { iframe } = createIframe({
      title: "Payment frame",
      html: '<label for="card">Card number</label><input id="card">',
    });

    await virtual.start({ container: document.body });

    iframe.setAttribute("aria-label", "Updated payment frame");
    await Promise.resolve();

    for (
      let index = 0;
      index < 8 && (await virtual.lastSpokenPhrase()) !== "end of document";
      index++
    ) {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "Updated payment frame, Payment frame",
      "Card number",
      "textbox, Card number",
      "end, Updated payment frame, Payment frame",
      "end of document",
    ]);
  });

  it("should traverse same-origin, untitled, and nested iframes in place", async () => {
    const heading = document.createElement("h1");
    heading.textContent = "Checkout";
    document.body.appendChild(heading);

    const { iframeDoc } = createIframe({
      title: "Card payment",
      html: `
        <label>Card number <input type="text"></label>
        <button>Pay</button>
      `,
    });

    const nestedIframe = iframeDoc.createElement("iframe");
    nestedIframe.title = "3DS verification";
    iframeDoc.body.appendChild(nestedIframe);
    nestedIframe.contentDocument!.body.innerHTML = "<p>Verified</p>";

    createIframe({
      html: "<button>Untitled frame action</button>",
    });

    const link = document.createElement("a");
    link.href = "/help";
    link.textContent = "Contact support";
    document.body.appendChild(link);

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "heading, Checkout, level 1",
      "Card payment",
      "Card number",
      "textbox, Card number",
      "button, Pay",
      "3DS verification",
      "paragraph",
      "Verified",
      "end of paragraph",
      "end, 3DS verification",
      "end, Card payment",
      "button, Untitled frame action",
      "link, Contact support",
      "end of document",
    ]);
  });

  it("should gracefully handle cross-origin iframes whose contentDocument is null or throws", async () => {
    const nullDocIframe = document.createElement("iframe");
    nullDocIframe.title = "Cross-origin null";
    nullDocIframe.textContent = "Fallback text that should not be read";
    Object.defineProperty(nullDocIframe, "contentDocument", {
      configurable: true,
      get: () => null,
    });

    const throwingIframe = document.createElement("iframe");
    throwingIframe.title = "Cross-origin throwing";
    Object.defineProperty(throwingIframe, "contentDocument", {
      configurable: true,
      get: () => {
        throw new DOMException("Blocked a frame with origin", "SecurityError");
      },
    });

    document.body.appendChild(nullDocIframe);
    document.body.appendChild(throwingIframe);

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "Cross-origin null",
      "Cross-origin throwing",
      "end of document",
    ]);
  });

  it("should respect hidden, inert, and stylesheet display:none rules inside an iframe", async () => {
    createIframe({
      title: "Styled frame",
      head: "<style>.secret { display: none; }</style>",
      html: `
        <p class="secret">Hidden by CSS</p>
        <p>Visible content</p>
      `,
    });

    const { iframeDoc: hiddenBodyDoc } = createIframe({
      title: "Hidden body frame",
      html: "<button>Should not be read</button>",
    });
    hiddenBodyDoc.body.setAttribute("aria-hidden", "true");

    const { iframeDoc: inertBodyDoc } = createIframe({
      title: "Inert body frame",
      html: "<button>Inert button</button>",
    });
    inertBodyDoc.body.setAttribute("inert", "");

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "Styled frame",
      "paragraph",
      "Visible content",
      "end of paragraph",
      "end, Styled frame",
      "Hidden body frame",
      "Inert body frame",
      "end of document",
    ]);
  });

  it("should scope aria-owns, aria-flowto, aria-controls, and aria-activedescendant IDREFs per iframe document", async () => {
    const parentDiv = document.createElement("div");
    parentDiv.innerHTML = `
      <div id="panel" role="region" aria-label="Parent Panel">Parent</div>
      <div id="active" role="option">Parent active</div>
    `;
    document.body.appendChild(parentDiv);

    const makeFrame = (label: string) =>
      createIframe({
        title: `Frame ${label}`,
        html: `
          <button aria-controls="panel" aria-flowto="target">Toggle ${label}</button>
          <div role="list" aria-owns="owned-item"></div>
          <div id="panel" role="region" aria-label="Panel ${label}">Content ${label}</div>
          <div id="owned-item" role="listitem">Owned ${label}</div>
          <p id="target">Target ${label}</p>
          <div
            role="listbox"
            aria-label="Listbox ${label}"
            aria-activedescendant="active"
            tabindex="0"
          ></div>
          <div id="active" role="option">Active ${label}</div>
        `,
      });

    const frameA = makeFrame("A");
    const frameB = makeFrame("B");

    await virtual.start({ container: document.body });

    const buttonA = frameA.iframeDoc.querySelector(
      "button",
    ) as HTMLButtonElement;
    buttonA.focus();
    await waitFor(async () => {
      expect(await virtual.lastSpokenPhrase()).toContain("button, Toggle A");
    });

    await virtual.perform(virtual.commands.jumpToControlledElement);
    expect(await virtual.lastSpokenPhrase()).toBe("region, Panel A");

    const buttonB = frameB.iframeDoc.querySelector(
      "button",
    ) as HTMLButtonElement;
    buttonB.focus();
    await waitFor(async () => {
      expect(await virtual.lastSpokenPhrase()).toContain("button, Toggle B");
    });

    await virtual.perform(virtual.commands.jumpToControlledElement);
    expect(await virtual.lastSpokenPhrase()).toBe("region, Panel B");

    buttonB.blur();
    buttonB.focus();
    await waitFor(async () => {
      expect(await virtual.lastSpokenPhrase()).toContain("button, Toggle B");
    });

    await virtual.perform(
      virtual.commands.moveToNextAlternateReadingOrderElement,
    );
    expect(await virtual.lastSpokenPhrase()).toBe(
      "paragraph, 1 previous alternate reading order",
    );
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Target B");

    buttonB.blur();
    buttonB.focus();
    await waitFor(async () => {
      expect(await virtual.lastSpokenPhrase()).toContain("button, Toggle B");
    });

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("list");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe(
      "listitem, level 1, position 1, set size 1",
    );
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Owned B");

    const listboxB = frameB.iframeDoc.querySelector(
      '[role="listbox"]',
    ) as HTMLDivElement;
    listboxB.focus();
    await waitFor(async () => {
      expect(await virtual.lastSpokenPhrase()).toContain(
        "active descendant Active B",
      );
    });
  });

  it("should track focus changes and support user interactions inside an iframe", async () => {
    const { iframeDoc } = createIframe({
      title: "Form frame",
      html: `
        <label>Name <input id="name" type="text"></label>
        <button id="submit">Submit</button>
      `,
    });

    let submitted = false;
    iframeDoc.getElementById("submit")!.addEventListener("click", () => {
      submitted = true;
    });

    await virtual.start({ container: document.body });

    const input = iframeDoc.getElementById("name") as HTMLInputElement;
    input.focus();

    await waitFor(async () => {
      expect(virtual.activeNode).toBe(input);
      expect(await virtual.lastSpokenPhrase()).toBe("textbox, Name");
    });

    await virtual.type("Ada");
    expect(input.value).toBe("Ada");

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Submit");

    await virtual.act();
    expect(submitted).toBe(true);
  });

  it("should announce live region updates inside an iframe and on ancestors of an iframe", async () => {
    const liveWrapper = document.createElement("div");
    liveWrapper.setAttribute("aria-live", "assertive");
    liveWrapper.setAttribute("aria-atomic", "false");
    document.body.appendChild(liveWrapper);

    const wrappedIframe = document.createElement("iframe");
    liveWrapper.appendChild(wrappedIframe);

    const { iframeDoc } = createIframe({
      title: "Status frame",
      html: '<div id="status" aria-live="polite"></div>',
    });

    await virtual.start({ container: document.body });

    iframeDoc.getElementById("status")!.textContent = "Payment succeeded.";

    await waitFor(async () => {
      expect(await virtual.spokenPhraseLog()).toContain(
        "polite: Payment succeeded.",
      );
    });

    wrappedIframe.contentDocument!.body.innerHTML =
      "<span>Session expiring soon.</span>";

    await waitFor(async () => {
      expect(await virtual.spokenPhraseLog()).toContain(
        "assertive: Session expiring soon.",
      );
    });
  });

  it("should observe dynamically inserted iframes, incremental mutations, and iframe load events", async () => {
    await virtual.start({ container: document.body });

    const iframe = document.createElement("iframe");
    iframe.title = "Dynamic frame";
    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentDocument!;
    iframeDoc.body.innerHTML = `
      <span id="lbl">Initial label</span>
      <button id="btn" aria-labelledby="lbl"></button>
      <p id="secret" hidden>Hidden text</p>
      <div id="live" aria-live="polite"></div>
    `;

    // Let MutationObserver register the newly inserted iframe document.
    await Promise.resolve();

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Dynamic frame");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Initial label");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Initial label");

    iframeDoc.getElementById("live")!.textContent = "Loaded";
    iframeDoc.getElementById("secret")!.removeAttribute("hidden");
    iframeDoc.getElementById("lbl")!.textContent = "Updated label";
    const extra = iframeDoc.createElement("button");
    extra.textContent = "Appended";
    iframeDoc.body.appendChild(extra);

    await waitFor(async () => {
      expect(await virtual.spokenPhraseLog()).toContain("polite: Loaded");
    });

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("document");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Dynamic frame");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Updated label");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Updated label");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("paragraph");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Hidden text");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("end of paragraph");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Loaded");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Appended");

    // Simulate an iframe load event replacing content.
    iframeDoc.body.innerHTML = "<button>After load</button>";
    iframe.dispatchEvent(new Event("load"));
    await Promise.resolve();

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("document");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Dynamic frame");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, After load");

    // Hiding the iframe body via attribute should rebuild and exclude its children.
    iframeDoc.body.setAttribute("aria-hidden", "true");
    await Promise.resolve();

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("document");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Dynamic frame");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("end of document");

    const hiddenFrameButton = iframeDoc.createElement("button");
    hiddenFrameButton.textContent = "Hidden frame addition";
    iframeDoc.body.appendChild(hiddenFrameButton);
    await Promise.resolve();
    await virtual.next();

    expect(await virtual.spokenPhraseLog()).not.toContain(
      "button, Hidden frame addition",
    );
  });

  it("should stop observing the previous document when an iframe navigates", async () => {
    const { iframe, iframeDoc: previousDoc } = createIframe({
      title: "Navigating frame",
      html: '<div id="status" aria-live="polite"></div><iframe title="Nested frame"></iframe>',
    });
    const nestedIframe = previousDoc.querySelector("iframe")!;
    const nestedDoc = nestedIframe.contentDocument!;
    const nestedRemoveEventListener = jest.spyOn(
      nestedIframe,
      "removeEventListener",
    );
    const nestedDocRemoveEventListener = jest.spyOn(
      nestedDoc,
      "removeEventListener",
    );
    let currentDoc = previousDoc;
    Object.defineProperty(iframe, "contentDocument", {
      configurable: true,
      get: () => currentDoc,
    });

    const replacementDoc = document.implementation.createHTMLDocument("replacement");
    Object.defineProperty(replacementDoc, "defaultView", {
      configurable: true,
      value: window,
    });
    replacementDoc.body.innerHTML = '<div id="status" aria-live="polite"></div>';
    const previousRemoveEventListener = jest.spyOn(
      previousDoc,
      "removeEventListener",
    );
    const replacementAddEventListener = jest.spyOn(
      replacementDoc,
      "addEventListener",
    );

    await virtual.start({ container: document.body });

    currentDoc = replacementDoc;
    iframe.dispatchEvent(new Event("load"));

    expect(previousRemoveEventListener).toHaveBeenCalledWith(
      "focusin",
      expect.any(Function),
    );
    expect(replacementAddEventListener).toHaveBeenCalledWith(
      "focusin",
      expect.any(Function),
    );
    expect(nestedRemoveEventListener).toHaveBeenCalledWith(
      "load",
      expect.any(Function),
    );
    expect(nestedDocRemoveEventListener).toHaveBeenCalledWith(
      "focusin",
      expect.any(Function),
    );

    previousDoc.getElementById("status")!.textContent = "Stale document update";
    replacementDoc.getElementById("status")!.textContent = "Current document update";

    await waitFor(async () => {
      expect(await virtual.spokenPhraseLog()).toContain(
        "polite: Current document update",
      );
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await virtual.spokenPhraseLog()).not.toContain(
      "polite: Stale document update",
    );
  });

  it("should stop observing an iframe document and remove its load listener when the iframe is removed", async () => {
    const { iframe, iframeDoc } = createIframe({
      title: "Removable frame",
      html: '<div id="status" aria-live="polite"></div>',
    });
    const status = iframeDoc.getElementById("status")!;
    const iframeAddEventListener = jest.spyOn(iframe, "addEventListener");

    await virtual.start({ container: document.body });

    const loadListener = iframeAddEventListener.mock.calls.find(
      ([type]) => type === "load",
    )?.[1];

    const iframeRemoveEventListener = jest.spyOn(
      iframe,
      "removeEventListener",
    );
    const documentRemoveEventListener = jest.spyOn(
      iframeDoc,
      "removeEventListener",
    );

    iframe.remove();
    await waitFor(() => {
      expect(document.body.contains(iframe)).toBe(false);
      expect(iframeRemoveEventListener).toHaveBeenCalledWith(
        "load",
        expect.any(Function),
      );
      expect(documentRemoveEventListener).toHaveBeenCalledWith(
        "focusin",
        expect.any(Function),
      );
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    status.textContent = "Detached document update";

    // A load callback already queued before removal must safely no-op.
    if (typeof loadListener === "function") {
      loadListener(new Event("load"));
    }

    iframe.dispatchEvent(new Event("load"));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(await virtual.spokenPhraseLog()).not.toContain(
      "polite: Detached document update",
    );
  });

  it("should tolerate removing a subtree containing an unobserved iframe", async () => {
    const wrapper = document.createElement("div");
    wrapper.hidden = true;

    const nestedIframe = document.createElement("iframe");
    wrapper.appendChild(nestedIframe);
    document.body.appendChild(wrapper);

    const nestedRemoveEventListener = jest.spyOn(
      nestedIframe,
      "removeEventListener",
    );

    await virtual.start({ container: document.body });

    wrapper.remove();
    await waitFor(() => {
      expect(document.body.contains(wrapper)).toBe(false);
    });

    expect(nestedRemoveEventListener).not.toHaveBeenCalled();
  });

  it("should clean up cross-origin iframe load listeners without a document observer", async () => {
    const iframe = document.createElement("iframe");
    iframe.title = "Cross-origin removable frame";
    Object.defineProperty(iframe, "contentDocument", {
      configurable: true,
      get: () => null,
    });
    document.body.appendChild(iframe);

    await virtual.start({ container: document.body });

    const removeEventListener = jest.spyOn(iframe, "removeEventListener");
    iframe.remove();

    await waitFor(() => {
      expect(removeEventListener).toHaveBeenCalledWith(
        "load",
        expect.any(Function),
      );
    });
  });

  it("should fall back to a full rebuild when dynamically appending an iframe with aria-owns", async () => {
    await virtual.start({ container: document.body });

    const { iframeDoc } = createIframe({
      title: "Owned frame",
      html: `
        <div role="list" aria-owns="dyn-item"></div>
        <div id="dyn-item" role="listitem">Dynamic owned</div>
      `,
    });

    const { iframeDoc: inertDoc } = createIframe({
      title: "Inert sibling frame",
      html: "<button>Inert</button>",
    });
    inertDoc.body.setAttribute("inert", "");

    const { iframeDoc: hiddenDoc } = createIframe({
      title: "Hidden sibling frame",
      html: "<button>Hidden</button>",
    });
    hiddenDoc.body.setAttribute("aria-hidden", "true");

    const crossOriginIframe = document.createElement("iframe");
    crossOriginIframe.title = "Cross-origin sibling frame";
    Object.defineProperty(crossOriginIframe, "contentDocument", {
      configurable: true,
      get: () => null,
    });
    document.body.appendChild(crossOriginIframe);

    expect(iframeDoc.body.children.length).toBe(2);
    await Promise.resolve();

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Owned frame");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("list");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe(
      "listitem, level 1, position 1, set size 1",
    );
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Dynamic owned");
  });

  it("should compose iframes with shadow DOM in both directions", async () => {
    // Shadow root inside an iframe
    const { iframeDoc } = createIframe({ title: "Outer iframe" });
    const innerHost = iframeDoc.createElement("div");
    const innerShadow = innerHost.attachShadow({ mode: "open" });
    innerShadow.innerHTML = '<button id="deep">Deep button</button>';
    iframeDoc.body.appendChild(innerHost);

    // Iframe inside a shadow root (jsdom does not initialize contentDocument
    // for shadow-hosted iframes, so borrow a real contentDocument with a
    // defaultView from a frame attached outside document.body)
    const backingIframe = document.createElement("iframe");
    document.documentElement.appendChild(backingIframe);
    const shadowIframeDoc = backingIframe.contentDocument!;
    shadowIframeDoc.body.innerHTML = "<p>Inside shadow iframe</p>";

    try {
      const host = document.createElement("div");
      const shadow = host.attachShadow({ mode: "open" });
      const iframeInShadow = document.createElement("iframe");
      iframeInShadow.title = "Iframe in shadow";
      Object.defineProperty(iframeInShadow, "contentDocument", {
        configurable: true,
        get: () => shadowIframeDoc,
      });
      shadow.appendChild(iframeInShadow);
      document.body.appendChild(host);

      await virtual.start({ container: document.body });

      while ((await virtual.lastSpokenPhrase()) !== "end of document") {
        await virtual.next();
      }

      expect(await virtual.spokenPhraseLog()).toEqual([
        "document",
        "Outer iframe",
        "button, Deep button",
        "end, Outer iframe",
        "Iframe in shadow",
        "paragraph",
        "Inside shadow iframe",
        "end of paragraph",
        "end, Iframe in shadow",
        "end of document",
      ]);

      const deepButton = innerShadow.getElementById(
        "deep",
      ) as HTMLButtonElement;
      deepButton.focus();

      await waitFor(async () => {
        expect(virtual.activeNode).toBe(deepButton);
        expect(await virtual.lastSpokenPhrase()).toBe("button, Deep button");
      });
    } finally {
      backingIframe.remove();
    }
  });

  it("should handle modal dialogs containing iframes and stop/restart cleanup", async () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", "Payment Modal");
    const iframe = document.createElement("iframe");
    iframe.title = "Modal iframe";
    dialog.appendChild(iframe);
    document.body.appendChild(dialog);

    const iframeDoc = iframe.contentDocument!;
    iframeDoc.body.innerHTML = '<button id="close">Close modal</button>';

    await virtual.start({ container: document.body });

    const closeButton = iframeDoc.getElementById("close") as HTMLButtonElement;
    iframe.focus();
    closeButton.focus();

    await waitFor(async () => {
      expect(await virtual.lastSpokenPhrase()).toBe("button, Close modal");
    });

    // Adding a second modal dialog while focus is inside the first modal's
    // iframe should not steal the virtual cursor away from it.
    const secondDialog = document.createElement("div");
    secondDialog.setAttribute("role", "dialog");
    secondDialog.setAttribute("aria-modal", "true");
    secondDialog.setAttribute("aria-label", "Second Modal");
    secondDialog.innerHTML = "<button>Other</button>";
    document.body.appendChild(secondDialog);

    await waitFor(() => {
      expect(document.body.contains(secondDialog)).toBe(true);
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await virtual.lastSpokenPhrase()).toBe("button, Close modal");

    await virtual.stop();
    await virtual.start({ container: document.body });

    iframeDoc.getElementById("close")!.textContent = "Updated close";
    await Promise.resolve();

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe(
      "dialog, Payment Modal, modal",
    );
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Modal iframe");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Updated close");
  });

  it("should support starting directly on an iframe contentDocument.body as container", async () => {
    const outerButton = document.createElement("button");
    outerButton.textContent = "Outer button";
    document.body.appendChild(outerButton);

    const { iframeDoc } = createIframe({
      title: "Scoped frame",
      html: '<button id="inner">Inner button</button>',
    });

    await virtual.start({ container: iframeDoc.body });

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Inner button");

    iframeDoc.getElementById("inner")!.textContent = "Inner updated";
    await Promise.resolve();

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("document");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Inner updated");
  });

  it("should tolerate a frameElement getter that throws during nested mutations", async () => {
    const { iframeDoc } = createIframe({
      title: "Protected frame",
      html: "<button>Before update</button>",
    });
    Object.defineProperty(iframeDoc.defaultView!, "frameElement", {
      configurable: true,
      get: () => {
        throw new DOMException("Frame element unavailable", "SecurityError");
      },
    });

    await virtual.start({ container: document.body });

    const button = iframeDoc.querySelector("button")!;
    button.setAttribute("aria-label", "Updated action");
    iframeDoc.body.setAttribute("data-state", "updated");

    for (let index = 0; index < 8; index++) {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toContain(
      "button, Updated action",
    );
  });
});
