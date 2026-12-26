import { virtual } from "../../src/index.js";

describe("Implicit Aria States", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  it("should announce implicit aria states as labels", async () => {
    document.body.innerHTML = `
    <div role="tab">A Tab</div>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "tab, A Tab, not selected, position 1, set size 1"
    );

    await virtual.stop();
  });

  it("should treat unrecognized non-empty aria-current values as true", async () => {
    document.body.innerHTML = `
    <a href="#test" aria-current="unrecognized">Item</a>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("link, Item, current item");

    await virtual.stop();
  });

  it("should treat unrecognized non-empty aria-invalid values as true", async () => {
    document.body.innerHTML = `
    <input type="text" aria-label="Name" aria-invalid="unrecognized" />
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("textbox, Name, invalid");

    await virtual.stop();
  });

  it("should not fall back to implicit aria-haspopup when explicitly set to false", async () => {
    document.body.innerHTML = `
    <div role="combobox" aria-label="Country" aria-haspopup="false" aria-expanded="false"></div>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "combobox, Country, not expanded"
    );

    await virtual.stop();
  });

  it("should treat aria-checked=mixed on a switch role as not checked", async () => {
    document.body.innerHTML = `
    <div role="switch" aria-checked="mixed">Power</div>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("switch, Power, not checked");

    await virtual.stop();
  });

  it("should compute implicit midpoint aria-valuenow for slider and focusable separator, and omit range values on non-focusable separator", async () => {
    document.body.innerHTML = `
    <div role="slider" aria-label="Volume" aria-valuemin="0" aria-valuemax="40"></div>
    <div role="spinbutton" aria-label="Count"></div>
    <div role="separator" tabindex="0" aria-label="Pane splitter"></div>
    <div role="separator" aria-valuetext="Ignored"></div>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe(
      "slider, Volume, orientated horizontally, max value 40, min value 0, 20"
    );

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("spinbutton, Count, 0");

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe(
      "separator, Pane splitter, orientated horizontally, max value 100, min value 0, 50"
    );

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe(
      "separator, orientated horizontally"
    );

    await virtual.stop();
  });

  it("should expose input[type=checkbox][switch] with implicit switch role", async () => {
    document.body.innerHTML = `
    <input type="checkbox" switch aria-label="Dark mode" />
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "switch, Dark mode, not checked"
    );

    await virtual.stop();
  });

  it("should not retain implicit cell role for td with aria-label inside a presentational table", async () => {
    document.body.innerHTML = `
    <table role="none">
      <tr><td aria-label="Labeled cell">Cell text</td></tr>
    </table>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("Labeled cell");

    await virtual.stop();
  });
});
