import { Virtual } from "../../src/index.js";

describe("Virtual lifecycle interleavings (tla-ts counterexamples)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("should not leak live-region announcements into spokenPhraseLog after stop()", async () => {
    document.body.innerHTML = '<div role="status" id="live"></div>';
    const virtual = new Virtual();

    await virtual.start({ container: document.body });

    // Trigger MutationObserver -> #announceLiveRegions (pauses at `await tick()`)
    document.getElementById("live")!.textContent = "Stale status update";

    // Let MutationObserver callback fire, then stop before #announceLiveRegions resumes
    await Promise.resolve();
    await virtual.stop();

    // Let the in-flight #announceLiveRegions microtask finish
    await Promise.resolve();

    // Restart on the same Virtual instance: stale phrase must not have leaked
    await virtual.start({ container: document.body });

    expect(await virtual.spokenPhraseLog()).toEqual(["document"]);

    await virtual.stop();
  });

  it("should discard a pending modal update after stop()", async () => {
    document.body.innerHTML = "<button>Page action</button>";
    const virtual = new Virtual();

    await virtual.start({ container: document.body });

    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.textContent = "New modal";
    document.body.appendChild(dialog);

    await Promise.resolve();
    await virtual.stop();
    await Promise.resolve();

    dialog.remove();
    await virtual.start({ container: document.body });

    expect(await virtual.spokenPhraseLog()).toEqual(["document"]);
    await virtual.stop();
  });

  it("should not throw if stop() is called while press() is awaiting #refreshState()", async () => {
    document.body.innerHTML = '<button id="btn">Press me</button>';
    const virtual = new Virtual();

    await virtual.start({ container: document.body });
    await virtual.next();

    document.getElementById("btn")!.addEventListener("keydown", () => {
      void virtual.stop();
    });

    await expect(virtual.press("Enter")).resolves.toBeUndefined();
    expect(virtual.activeNode).toBeNull();
  });

  it("should finish pending typing after restarting on a hidden container", async () => {
    document.body.innerHTML = "<input><section hidden></section>";
    const virtual = new Virtual();
    const input = document.querySelector("input")!;
    const hiddenContainer = document.querySelector("section")!;
    const userEvent = {
      click: async () => {},
      keyboard: async () => {},
      pointer: async () => {},
      type: async () => {
        await virtual.stop();
        await virtual.start({ container: hiddenContainer, userEvent });
      },
    };

    try {
      await virtual.start({ container: document.body, userEvent });
      await virtual.next();
      expect(virtual.activeNode).toBe(input);

      await expect(virtual.type("x")).resolves.toBeUndefined();
      expect(virtual.activeNode).toBeNull();
      expect(await virtual.spokenPhraseLog()).toEqual([]);
    } finally {
      await virtual.stop();
    }
  });

  it("should not wrap to the last node in the tree when press() removes the active element", async () => {
    document.body.innerHTML = `
      <button id="remove-me">Remove me</button>
      <p>Trailing content</p>
    `;
    const virtual = new Virtual();

    await virtual.start({ container: document.body });
    await virtual.next();

    const button = document.getElementById("remove-me")!;
    button.addEventListener("keydown", () => {
      button.remove();
    });

    await virtual.press("Enter");

    expect(await virtual.lastSpokenPhrase()).not.toBe("end of document");

    await virtual.stop();
  });

  it("should not trap navigation when an active aria-modal dialog is removed from the DOM", async () => {
    document.body.innerHTML = `
      <p>Outside content</p>
      <div role="dialog" aria-modal="true" id="modal">
        <button id="modal-btn">Inside modal</button>
      </div>
    `;
    const virtual = new Virtual();

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "button, Inside modal") {
      await virtual.next();
    }

    expect(await virtual.lastSpokenPhrase()).toBe("button, Inside modal");

    // Remove the modal without programmatically moving focus elsewhere
    document.getElementById("modal")!.remove();

    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("document");

    await virtual.stop();
  });
});
