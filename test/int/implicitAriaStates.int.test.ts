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
});
