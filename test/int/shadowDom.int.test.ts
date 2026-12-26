import { virtual } from "../../src/index.js";
import { waitFor } from "@testing-library/dom";

describe("Shadow DOM", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  it("should traverse open and nested shadow roots and ignore closed shadow roots", async () => {
    const outerHost = document.createElement("div");
    const outerShadow = outerHost.attachShadow({ mode: "open" });
    outerShadow.innerHTML = `
      <nav aria-label="Main">
        <div id="inner-host"></div>
        <a href="/about">About</a>
      </nav>
    `;

    const innerHost = outerShadow.getElementById("inner-host")!;
    const innerShadow = innerHost.attachShadow({ mode: "open" });
    innerShadow.innerHTML = "<button>Menu</button>";

    const closedHost = document.createElement("div");
    const closedShadow = closedHost.attachShadow({ mode: "closed" });
    closedShadow.innerHTML = "<button>Secret</button>";

    document.body.appendChild(outerHost);
    document.body.appendChild(closedHost);

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "navigation, Main",
      "button, Menu",
      "link, About",
      "end of navigation, Main",
      "end of document",
    ]);
  });

  it("should resolve default slots, named slots, fallback content, and exclude unslotted light DOM", async () => {
    const card = document.createElement("div");
    card.innerHTML = `
      <h2 slot="title">Card Title</h2>
      <span>Slotted Body</span>
      <p slot="unused">Hidden Unslotted Content</p>
    `;
    const cardShadow = card.attachShadow({ mode: "open" });
    cardShadow.innerHTML = `
      <article>
        <slot name="title"></slot>
        <slot></slot>
        <slot name="footer"><p>Fallback Footer</p></slot>
      </article>
    `;

    const buttonHost = document.createElement("div");
    buttonHost.textContent = "Click me";
    const buttonShadow = buttonHost.attachShadow({ mode: "open" });
    buttonShadow.innerHTML = "<button><slot></slot></button>";

    document.body.appendChild(card);
    document.body.appendChild(buttonHost);

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "article",
      "heading, Card Title, level 2",
      "Slotted Body",
      "paragraph",
      "Fallback Footer",
      "end of paragraph",
      "end of article",
      "button, Click me",
      "end of document",
    ]);
  });

  it("should scope aria-owns, aria-flowto, and aria-controls IDREFs per shadow root without collisions", async () => {
    const makeWidget = (label: string) => {
      const host = document.createElement("div");
      const shadow = host.attachShadow({ mode: "open" });
      shadow.innerHTML = `
        <button aria-controls="panel" aria-flowto="target">Toggle ${label}</button>
        <div role="list" aria-owns="owned-item"></div>
        <div id="panel" role="region" aria-label="Panel ${label}"><slot>Content ${label}</slot></div>
        <div id="owned-item" role="listitem">Owned ${label}</div>
        <p id="target">Target ${label}</p>
      `;
      return host;
    };

    const widgetA = makeWidget("A");
    const widgetB = makeWidget("B");
    document.body.appendChild(widgetA);
    document.body.appendChild(widgetB);

    await virtual.start({ container: document.body });

    // First button ("Toggle A") controls "Panel A"
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toContain("button, Toggle A");

    await virtual.perform(virtual.commands.jumpToControlledElement);
    expect(await virtual.lastSpokenPhrase()).toBe("region, Panel A");

    // Focus second button ("Toggle B") and verify it jumps to "Panel B", not "Panel A"
    widgetB.shadowRoot!.querySelector("button")!.focus();
    expect(await virtual.lastSpokenPhrase()).toContain("button, Toggle B");

    await virtual.perform(virtual.commands.jumpToControlledElement);
    expect(await virtual.lastSpokenPhrase()).toBe("region, Panel B");

    // Verify aria-flowto on Toggle B jumps to Target B
    const buttonB = widgetB.shadowRoot!.querySelector(
      "button",
    ) as HTMLButtonElement;
    buttonB.blur();
    buttonB.focus();
    await virtual.perform(
      virtual.commands.moveToNextAlternateReadingOrderElement,
    );
    expect(await virtual.lastSpokenPhrase()).toBe(
      "paragraph, 1 previous alternate reading order",
    );
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Target B");

    // Verify aria-owns placed Owned B directly under widget B's list
    buttonB.blur();
    buttonB.focus();
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("list");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe(
      "listitem, level 1, position 1, set size 1",
    );
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Owned B");
  });

  it("should update active node when focus moves into a shadow root", async () => {
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <button id="first">First</button>
      <button id="second">Second</button>
    `;
    document.body.appendChild(host);

    await virtual.start({ container: document.body });

    const secondButton = shadow.getElementById("second") as HTMLButtonElement;
    secondButton.focus();

    expect(await virtual.lastSpokenPhrase()).toBe("button, Second");
    expect(virtual.activeNode).toBe(secondButton);
  });

  it("should announce live region updates on a host rendering into its own shadow root and inside a shadow root", async () => {
    document.body.innerHTML = `
      <button id="trigger-host">Trigger host live region</button>
      <div id="host-live" aria-live="assertive" aria-atomic="false"></div>

      <button id="trigger-inner">Trigger inner live region</button>
      <div id="inner-live-host"></div>
    `;

    const hostLive = document.getElementById("host-live")!;
    const hostLiveShadow = hostLive.attachShadow({ mode: "open" });

    const innerLiveHost = document.getElementById("inner-live-host")!;
    const innerLiveShadow = innerLiveHost.attachShadow({ mode: "open" });
    innerLiveShadow.innerHTML = '<div id="status" aria-live="polite"></div>';

    document.getElementById("trigger-host")!.addEventListener("click", () => {
      hostLiveShadow.innerHTML = "<span>Please enter a valid IBAN.</span>";
    });

    document.getElementById("trigger-inner")!.addEventListener("click", () => {
      innerLiveShadow.getElementById("status")!.textContent = "Saved.";
    });

    await virtual.start({ container: document.body });

    (document.getElementById("trigger-host") as HTMLButtonElement).focus();
    await virtual.act();

    await waitFor(() => {
      expect(hostLiveShadow.textContent).toBe("Please enter a valid IBAN.");
    });

    (document.getElementById("trigger-inner") as HTMLButtonElement).focus();
    await virtual.act();

    await waitFor(() => {
      expect(innerLiveShadow.getElementById("status")!.textContent).toBe(
        "Saved.",
      );
    });

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Trigger host live region",
      "assertive: Please enter a valid IBAN.",
      "button, Trigger inner live region",
      "polite: Saved.",
    ]);
  });

  it("should observe shadow roots on dynamically inserted elements and refresh the tree on shadow mutations", async () => {
    await virtual.start({ container: document.body });

    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <div id="live" aria-live="polite"></div>
      <button id="btn">Initial</button>
    `;
    document.body.appendChild(host);

    // Let the mutation observer register the newly inserted shadow root before
    // advancing the virtual cursor. Keep navigation outside waitFor so retries
    // cannot advance the cursor multiple times.
    await Promise.resolve();
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Initial");

    shadow.getElementById("live")!.textContent = "Loaded";
    shadow.getElementById("btn")!.textContent = "Updated";

    await waitFor(async () => {
      expect(await virtual.spokenPhraseLog()).toContain("polite: Loaded");
    });

    await virtual.next();
    await virtual.next();
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Updated");
  });

  it("should announce live region updates for slotted light-DOM content inside a shadow live region", async () => {
    const host = document.createElement("div");
    const slotContent = document.createElement("span");
    host.appendChild(slotContent);

    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = '<div aria-live="polite"><slot></slot></div>';

    document.body.appendChild(host);

    await virtual.start({ container: document.body });

    slotContent.textContent = "Slotted status update";

    await waitFor(async () => {
      expect(await virtual.spokenPhraseLog()).toContain(
        "polite: Slotted status update",
      );
    });
  });

  it("should handle direct text nodes in a shadow root and focus inside a modal dialog with shadow DOM", async () => {
    const textHost = document.createElement("div");
    const textShadow = textHost.attachShadow({ mode: "open" });
    textShadow.appendChild(document.createTextNode("Direct shadow text"));
    document.body.appendChild(textHost);

    await virtual.start({ container: document.body });

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Direct shadow text");
    await virtual.click();

    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", "Shadow Modal");
    const dialogShadow = dialog.attachShadow({ mode: "open" });
    dialogShadow.innerHTML = '<button id="close">Close</button>';
    document.body.appendChild(dialog);

    const closeButton = dialogShadow.getElementById(
      "close",
    ) as HTMLButtonElement;
    closeButton.focus();

    await waitFor(async () => {
      expect(await virtual.lastSpokenPhrase()).toBe("button, Close");
    });

    // Adding a second modal dialog while focus is already inside the first
    // shadow-DOM modal should not steal the virtual cursor away from it.
    const secondDialog = document.createElement("div");
    secondDialog.setAttribute("role", "dialog");
    secondDialog.setAttribute("aria-modal", "true");
    secondDialog.setAttribute("aria-label", "Second Modal");
    secondDialog.innerHTML = "<button>Other</button>";
    document.body.appendChild(secondDialog);

    await waitFor(() => {
      expect(document.body.contains(secondDialog)).toBe(true);
    });
    expect(await virtual.lastSpokenPhrase()).toBe("button, Close");

    // Focusing a button inside a shadow root outside a newly added modal dialog
    // should allow VSR to move to the new modal dialog.
    const outsideHost = document.createElement("div");
    const outsideShadow = outsideHost.attachShadow({ mode: "open" });
    outsideShadow.innerHTML = '<button id="outside">Outside</button>';
    document.body.appendChild(outsideHost);
    (outsideShadow.getElementById("outside") as HTMLButtonElement).focus();

    await waitFor(async () => {
      expect(await virtual.lastSpokenPhrase()).toBe("button, Outside");
    });

    const thirdDialog = document.createElement("div");
    thirdDialog.setAttribute("role", "dialog");
    thirdDialog.setAttribute("aria-modal", "true");
    thirdDialog.setAttribute("aria-label", "Third Modal");
    thirdDialog.innerHTML = "<button>Third</button>";
    document.body.appendChild(thirdDialog);

    await waitFor(async () => {
      expect(await virtual.lastSpokenPhrase()).toBe("dialog, Third Modal, modal");
    });
  });

  it("should resolve ID references within each shadow root when IDs are duplicated", async () => {
    const makeWidget = (trigger: string, active: string) => {
      const host = document.createElement("div");
      const shadow = host.attachShadow({ mode: "open" });
      shadow.innerHTML = `
        <div
          role="listbox"
          aria-label="${trigger}"
          aria-activedescendant="active"
          tabindex="0"
        ></div>
        <div id="active" role="option">${active}</div>
      `;
      return { host, shadow };
    };

    const first = makeWidget("First trigger", "First active descendant");
    const second = makeWidget("Second trigger", "Second active descendant");

    document.body.appendChild(first.host);
    document.body.appendChild(second.host);

    await virtual.start({ container: document.body });

    (first.shadow.querySelector('[role="listbox"]') as HTMLDivElement).focus();
    await waitFor(async () => {
      expect(await virtual.lastSpokenPhrase()).toContain(
        "active descendant First active descendant",
      );
    });

    (second.shadow.querySelector('[role="listbox"]') as HTMLDivElement).focus();
    await waitFor(async () => {
      expect(await virtual.lastSpokenPhrase()).toContain(
        "active descendant Second active descendant",
      );
    });
  });

  it("should update the composed tree when a node is reassigned between slots", async () => {
    const host = document.createElement("div");
    const assigned = document.createElement("span");
    assigned.textContent = "Assigned content";
    assigned.slot = "first";
    host.appendChild(assigned);

    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <slot name="first"><span>First fallback</span></slot>
      <slot name="second"><span>Second fallback</span></slot>
    `;
    document.body.appendChild(host);

    await virtual.start({ container: document.body });
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Assigned content");

    // Reassigning the slot attribute mutates the light DOM, which should
    // invalidate the cached composed tree without restarting virtual.
    assigned.slot = "second";
    await Promise.resolve();

    await virtual.previous();
    expect(await virtual.lastSpokenPhrase()).toBe("First fallback");

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Assigned content");
  });

  it("should follow focus through nested shadow roots to the deepest active element", async () => {
    const outerHost = document.createElement("div");
    const outerShadow = outerHost.attachShadow({ mode: "open" });
    outerShadow.innerHTML = '<div id="inner-host"></div>';

    const innerHost = outerShadow.getElementById("inner-host")!;
    const innerShadow = innerHost.attachShadow({ mode: "open" });
    innerShadow.innerHTML = '<button id="deep">Deep focus</button>';

    document.body.appendChild(outerHost);
    await virtual.start({ container: document.body });

    const deepButton = innerShadow.getElementById("deep") as HTMLButtonElement;
    deepButton.focus();

    await waitFor(async () => {
      expect(await virtual.lastSpokenPhrase()).toBe("button, Deep focus");
      expect(virtual.activeNode).toBe(deepButton);
    });
  });

  it("should observe shadow roots after host removal and reinsertion, and after stop and restart", async () => {
    await virtual.start({ container: document.body });

    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = "<button>First instance</button>";
    document.body.appendChild(host);

    // Allow the mutation observer to register the new shadow root before
    // advancing the cursor; waitFor must not repeat state-changing navigation.
    await Promise.resolve();
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, First instance");

    host.remove();
    document.body.appendChild(host);

    await Promise.resolve();
    shadow.querySelector("button")!.textContent = "Reinserted instance";
    await Promise.resolve();

    // The active node's text changed, so navigation restarts at document before
    // reaching the updated button inside the reinserted host's shadow root.
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("document");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe(
      "button, Reinserted instance",
    );

    await virtual.stop();
    await virtual.start({ container: document.body });

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe(
      "button, Reinserted instance",
    );

    // Verify shadow root observation is re-attached after stop and restart.
    shadow.querySelector("button")!.textContent = "After restart";
    await Promise.resolve();

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("document");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, After restart");
  });

  it("should incrementally update visibility, shadow root children, and labelledby targets inside a shadow root", async () => {
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <span id="lbl">Initial label</span>
      <button id="btn" aria-labelledby="lbl"></button>
      <p id="secret" hidden>Hidden text</p>
    `;
    document.body.appendChild(host);

    await virtual.start({ container: document.body });

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Initial label");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Initial label");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("end of document");

    // Toggle visibility of a direct shadow root child, update a labelledby
    // target, and append a new child directly to the ShadowRoot.
    shadow.getElementById("secret")!.removeAttribute("hidden");
    shadow.getElementById("lbl")!.textContent = "Updated label";
    const extra = document.createElement("button");
    extra.textContent = "Appended";
    shadow.appendChild(extra);
    await Promise.resolve();

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("document");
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
    expect(await virtual.lastSpokenPhrase()).toBe("button, Appended");

    // Opening a <details> that reveals a shadow host with aria-owns should fall
    // back to a full rebuild via the subtree rebuild path.
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "More";
    const detailsHost = document.createElement("div");
    const detailsShadow = detailsHost.attachShadow({ mode: "open" });
    detailsShadow.innerHTML = `
      <div role="list" aria-owns="details-item"></div>
      <div id="details-item" role="listitem">Details owned</div>
    `;
    details.appendChild(summary);
    details.appendChild(detailsHost);
    document.body.appendChild(details);
    await Promise.resolve();

    // Advance once so <details> is indexed in the incremental tree before opening.
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("group");

    details.setAttribute("open", "");
    await Promise.resolve();

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("More");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("list");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe(
      "listitem, level 1, position 1, set size 1",
    );
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Details owned");
  });

  it("should fall back to a full rebuild when dynamically appending a shadow host with aria-owns", async () => {
    await virtual.start({ container: document.body });

    const ownedHost = document.createElement("div");
    const ownedShadow = ownedHost.attachShadow({ mode: "open" });
    ownedShadow.innerHTML = `
      <div role="list" aria-owns="dyn-item"></div>
      <div id="dyn-item" role="listitem">Dynamic owned</div>
    `;
    document.body.appendChild(ownedHost);
    await Promise.resolve();

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("list");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe(
      "listitem, level 1, position 1, set size 1",
    );
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("Dynamic owned");
  });
});
