import { virtual } from "../../src/index.js";

describe("incremental mutation edge cases", () => {
  afterEach(async () => {
    await virtual.stop();
    jest.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("recalculates ID reference names when a referenced ID changes", async () => {
    document.body.innerHTML = `
      <span id="label">Referenced label</span>
      <button aria-labelledby="label">Fallback label</button>
    `;

    await virtual.start({ container: document.body });
    document.querySelector("span")!.id = "renamed-label";

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    const phrases = await virtual.spokenPhraseLog();
    expect(phrases).toContain("button, Fallback label");
    expect(phrases).not.toContain("button, Referenced label");
  });

  it("rebuilds the ID reference index after assigning a new reference and ID", async () => {
    document.body.innerHTML = `
      <span id="old-label">Newly referenced label</span>
      <button>Fallback label</button>
    `;

    await virtual.start({ container: document.body });
    document.querySelector("span")!.id = "new-label";
    document.querySelector("button")!.setAttribute("aria-labelledby", "new-label");

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toContain(
      "button, Newly referenced label",
    );
  });

  it("skips a dirty descendant after rebuilding its dirty ancestor", async () => {
    document.body.innerHTML = `
      <div id="parent" role="group">
        <button id="child" aria-label="Before">Action</button>
      </div>
    `;

    await virtual.start({ container: document.body });

    document.getElementById("parent")!.setAttribute("role", "toolbar");
    document.getElementById("child")!.setAttribute("aria-label", "After");

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toContain("button, After");
  });

  it("ignores visibility changes for a node removed before the update is processed", async () => {
    document.body.innerHTML = "<button>Temporary action</button>";

    await virtual.start({ container: document.body });

    const button = document.querySelector("button")!;
    button.setAttribute("hidden", "");
    button.remove();
    await virtual.next();

    expect(await virtual.spokenPhraseLog()).not.toContain(
      "button, Temporary action",
    );
  });

  it("discards a dirty descendant when its ancestor is removed in the same batch", async () => {
    document.body.innerHTML = `
      <div id="wrapper"><button aria-label="Temporary action"></button></div>
      <button>Remaining action</button>
    `;

    await virtual.start({ container: document.body });

    const wrapper = document.getElementById("wrapper")!;
    wrapper.querySelector("button")!.setAttribute("aria-label", "Updated action");
    wrapper.remove();

    await virtual.next();
    await virtual.next();

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Remaining action",
      "end of document",
    ]);
  });

  it("rebuilds visibility after a stylesheet is removed from the observed container", async () => {
    document.body.innerHTML = `
      <div id="holder">
        <button class="concealed">Visible after style removal</button>
        <style>.concealed { display: none; }</style>
      </div>
    `;

    await virtual.start({ container: document.body });

    document.querySelector("style")!.remove();

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toContain(
      "button, Visible after style removal",
    );
  });

  it("rebuilds when a stylesheet is added to the observed container", async () => {
    document.body.innerHTML = `
      <button class="concealed">Dynamically hidden action</button>
    `;

    await virtual.start({ container: document.body });

    const style = document.createElement("style");
    style.textContent = ".concealed { display: none; }";
    document.body.appendChild(style);
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).not.toBe(
      "button, Dynamically hidden action",
    );
  });

  it("rebuilds when an element with aria-owns is added", async () => {
    document.body.innerHTML = '<button id="owned">Owned action</button>';

    await virtual.start({ container: document.body });

    const owner = document.createElement("div");
    owner.setAttribute("role", "group");
    owner.setAttribute("aria-label", "Owner");
    owner.setAttribute("aria-owns", "owned");
    document.body.appendChild(owner);

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "group, Owner",
      "button, Owned action",
      "end of group, Owner",
      "end of document",
    ]);
  });

  it("does not add a dynamically inserted element hidden by inline style", async () => {
    document.body.innerHTML = '<div id="parent">Container</div>';

    await virtual.start({ container: document.body });

    const hiddenButton = document.createElement("button");
    hiddenButton.style.display = "none";
    hiddenButton.textContent = "Hidden dynamic action";
    document.getElementById("parent")!.appendChild(hiddenButton);

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).not.toContain(
      "button, Hidden dynamic action",
    );
  });
});
