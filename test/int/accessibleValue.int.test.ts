import { virtual } from "../../src/index.js";

describe("Placeholder Attribute Property", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  it("should use an input button value when determining whether to ignore children", async () => {
    document.body.innerHTML = `
    <input type="button" aria-label="Submit" value="Submit"/>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("button, Submit");

    await virtual.stop();
  });

  it("should announce a non-empty value on a text input", async () => {
    document.body.innerHTML = `
    <div id="label">Label</div>
    <input type="text" aria-labelledby="label" id="search1" value="a11y"/>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("textbox, Label, a11y");

    await virtual.stop();
  });

  it("should not announce an empty value on a text input", async () => {
    document.body.innerHTML = `
    <div id="label">Label</div>
    <input type="text" aria-labelledby="label" id="search1" value=""/>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("textbox, Label");

    await virtual.stop();
  });

  it("should not announce a missing value on a text input", async () => {
    document.body.innerHTML = `
    <div id="label">Label</div>
    <input type="text" aria-labelledby="label" id="search1"/>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("textbox, Label");

    await virtual.stop();
  });

  it("should not announce a value on a checkbox input", async () => {
    document.body.innerHTML = `
    <div id="label">Label</div>
    <input type="checkbox" aria-labelledby="label" id="check1" value="forbidden"/>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "checkbox, Label, not checked"
    );

    await virtual.stop();
  });

  it("should not announce a value on a radio input", async () => {
    document.body.innerHTML = `
    <div id="label">Label</div>
    <input type="radio" aria-labelledby="label" id="radio1" value="forbidden"/>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("radio, Label, not checked");

    await virtual.stop();
  });

  it("should not announce a value on a radio input", async () => {
    document.body.innerHTML = `
    <div id="label">Label</div>
    <input type="radio" aria-labelledby="label" id="radio1" value="forbidden"/>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("radio, Label, not checked");

    await virtual.stop();
  });

  it("should announce the selected value in a select with options", async () => {
    document.body.innerHTML = `
    <select>
      <option value="first">First Value</option>
      <option value="second" selected>Second Value</option>
      <option value="third">Third Value</option>
    </select>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "combobox, second, not expanded, has popup listbox"
    );

    await virtual.stop();
  });

  it("should announce the multiple selected values in a multi-select with options", async () => {
    document.body.innerHTML = `
    <select multiple>
      <option value="first">First Value</option>
      <option value="second" selected>Second Value</option>
      <option value="third" selected>Third Value</option>
    </select>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "listbox, second; third, orientated vertically, multi-selectable"
    );

    await virtual.stop();
  });

  it("should not announce empty selected values in a select with options", async () => {
    document.body.innerHTML = `
    <select>
      <option value="" disabled selected>- Select some value - </option>
      <option value="first">First Value</option>
      <option value="second">Second Value</option>
      <option value="third">Third Value</option>
    </select>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "combobox, not expanded, has popup listbox"
    );

    await virtual.stop();
  });

  it("should announce the value for a progress element", async () => {
    document.body.innerHTML = `
    <label for="element1">Loading:</label>
    <progress id="element1" max="100" value="23"></progress>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "progressbar, Loading:, 23, max value 100, min value 0, current value 23%"
    );

    await virtual.stop();
  });

  it("should announce the value in place of aria-valuenow for a progress element", async () => {
    document.body.innerHTML = `
    <label for="element1">Loading:</label>
    <progress id="element1" max="100" value="23" aria-valuenow="24"></progress>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "progressbar, Loading:, max value 100, min value 0, current value 23%"
    );

    await virtual.stop();
  });

  it("should not announce the value for a progress element which has an aria-valuetext", async () => {
    document.body.innerHTML = `
    <label for="element1">Loading:</label>
    <progress id="element1" max="100" value="23" aria-valuetext="massive"></progress>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "progressbar, Loading:, max value 100, min value 0, current value massive"
    );

    await virtual.stop();
  });

  it("should announce text content as value for a non-native combobox element", async () => {
    document.body.innerHTML = `
    <div id="combo-label">Choose a fruit</div>
    <div role="combobox" aria-labelledby="combo-label" aria-expanded="false">Apple</div>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "combobox, Choose a fruit, Apple, not expanded, has popup listbox"
    );

    await virtual.stop();
  });

  it("should use the default maximum of 1 for a progress element without a max", async () => {
    document.body.innerHTML = `
    <label for="element1">Loading:</label>
    <progress id="element1" value="0.5"></progress>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "progressbar, Loading:, 0.5, max value 1, min value 0, current value 50%"
    );

    await virtual.stop();
  });

  it("should limit the value of a progress element to its maximum", async () => {
    document.body.innerHTML = `
    <label for="element1">Loading:</label>
    <progress id="element1" max="10" value="20"></progress>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "progressbar, Loading:, 10, max value 10, min value 0, current value 100%"
    );

    await virtual.stop();
  });

  it("should use the default maximum of 1 for a meter element without a max", async () => {
    document.body.innerHTML = `
    <label for="element1">Disk usage:</label>
    <meter id="element1" value="0.5"></meter>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "meter, Disk usage:, 0.5, max value 1, min value 0, 0.5"
    );

    await virtual.stop();
  });

  it("should use an explicit aria-valuemax over the default maximum of 1 for a progress element", async () => {
    document.body.innerHTML = `
    <label for="element1">Loading:</label>
    <progress id="element1" value="0.5" aria-valuemax="2"></progress>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "progressbar, Loading:, 0.5, max value 2, min value 0, current value 25%"
    );

    await virtual.stop();
  });

  it("should use the role's default range for an indeterminate progress element", async () => {
    document.body.innerHTML = `
    <label for="element1">Loading:</label>
    <progress id="element1"></progress>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "progressbar, Loading:, 0, max value 100, min value 0"
    );

    await virtual.stop();
  });

  it("should use the default maximum of 1 for a progress element with a negative max", async () => {
    document.body.innerHTML = `
    <label for="element1">Loading:</label>
    <progress id="element1" max="-5" value="5"></progress>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "progressbar, Loading:, 1, max value 1, min value 0, current value 100%"
    );

    await virtual.stop();
  });

  it("should use the default maximum of 1 for a progress element with a max of 0", async () => {
    document.body.innerHTML = `
    <label for="element1">Loading:</label>
    <progress id="element1" max="0" value="5"></progress>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "progressbar, Loading:, 1, max value 1, min value 0, current value 100%"
    );

    await virtual.stop();
  });

  it("should use the default range and value for a meter element without a value", async () => {
    document.body.innerHTML = `
    <label for="element1">Disk usage:</label>
    <meter id="element1"></meter>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "meter, Disk usage:, 0, max value 1, min value 0"
    );

    await virtual.stop();
  });

  it("should raise the maximum of a meter element to its minimum", async () => {
    document.body.innerHTML = `
    <label for="element1">Disk usage:</label>
    <meter id="element1" min="5" max="3" value="4"></meter>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "meter, Disk usage:, 5, max value 5, min value 5, 5"
    );

    await virtual.stop();
  });

  it("should use the default minimum of 0 for a meter element with an invalid min", async () => {
    document.body.innerHTML = `
    <label for="element1">Disk usage:</label>
    <meter id="element1" min="low" max="10" value="4"></meter>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe(
      "meter, Disk usage:, 4, max value 10, min value 0, 4"
    );

    await virtual.stop();
  });
});
