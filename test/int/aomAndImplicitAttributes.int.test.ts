import { virtual } from "../../src/index.js";

describe("AOM and implicit accessibility attributes", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  it("uses accessible name and role exposed through the accessibility object model", async () => {
    document.body.innerHTML = "<button>DOM label</button>";

    const button = document.querySelector("button")!;
    Object.defineProperties(button, {
      computedName: { configurable: true, value: "AOM label" },
      computedRole: { configurable: true, value: "button" },
    });

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("button, AOM label");
  });

  it("does not announce an empty aria-current or aria-invalid value", async () => {
    document.body.innerHTML = `
      <a href="#current" aria-current="">Current link</a>
      <input aria-label="Name" aria-invalid="" />
    `;

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "link, Current link",
      "textbox, Name",
      "end of document",
    ]);
  });

  it("announces false native-equivalent states and aria-valuetext in preference to aria-valuenow", async () => {
    document.body.innerHTML = `
      <button aria-disabled="false">Enabled action</button>
      <div role="slider" aria-label="Volume" aria-valuenow="50" aria-valuetext="Halfway"></div>
    `;

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    const phrases = await virtual.spokenPhraseLog();
    expect(phrases).toContain("button, Enabled action, not disabled");
    expect(phrases).toContain(
      "slider, Volume, orientated horizontally, max value 100, min value 0, current value Halfway",
    );
  });

  it("announces accessible values for a custom combobox and leaves an empty select value blank", async () => {
    document.body.innerHTML = `
      <div role="combobox" aria-label="Search">typed query</div>
      <select aria-label="Empty choice"></select>
    `;

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toContain(
      "combobox, Search, typed query, not expanded, has popup listbox",
    );
    expect(await virtual.spokenPhraseLog()).toContain(
      "combobox, Empty choice, not expanded, has popup listbox",
    );
  });

  it("announces non-numeric range values and the unknown set size", async () => {
    document.body.innerHTML = `
      <div role="progressbar" aria-label="Loading" aria-valuenow="loading"></div>
      <div role="progressbar" aria-label="Indeterminate" aria-valuenow="7"
        aria-valuemin="invalid" aria-valuemax="invalid"></div>
      <ul><li aria-posinset="3" aria-setsize="-1">Third item</li></ul>
    `;

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    const phrases = await virtual.spokenPhraseLog();
    expect(phrases).toContain(
      "progressbar, Loading, max value 100, min value 0, loading",
    );
    expect(phrases).toContain(
      "progressbar, Indeterminate, max value invalid, min value invalid, current value 7%",
    );
    expect(phrases).toContain("listitem, level 1, position 3, set size unknown");
  });

  it("derives the level of a list item used as the reading container", async () => {
    document.body.innerHTML = "<ul><li>Root item</li></ul>";
    const item = document.querySelector("li")!;

    await virtual.start({ container: item });

    expect(await virtual.lastSpokenPhrase()).toContain("listitem, level 1");
  });

  it("does not apply hierarchical row attributes outside a treegrid", async () => {
    document.body.innerHTML = '<div role="row">Standalone row</div>';
    const row = document.querySelector('[role="row"]')!;

    await virtual.start({ container: row });

    expect(await virtual.lastSpokenPhrase()).toBe("row, Standalone row");
  });

  it("announces row position inside a treegrid", async () => {
    document.body.innerHTML = `
      <div role="treegrid">
        <div role="row"><div role="gridcell">First cell</div></div>
      </div>
    `;

    await virtual.start({ container: document.body });

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
    }

    expect(await virtual.spokenPhraseLog()).toContain(
      "row, First cell, level 1, position 1, set size 1",
    );
  });

  it("skips an unnamed form when moving to the next landmark", async () => {
    document.body.innerHTML = "<form><button>Submit</button></form>";

    await virtual.start({ container: document.body });
    await virtual.perform(virtual.commands.moveToNextLandmark);

    expect(await virtual.spokenPhraseLog()).toEqual(["document"]);
  });
});
