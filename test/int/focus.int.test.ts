import { getByText } from "@testing-library/dom";
import { virtual } from "../../src/index.js";

function setupFocusChangePage() {
  document.body.innerHTML = `
  <div id="container">
    <button id="1">1</button>
    <button id="2">2</button>
    <label for="3">3 label</label>
    <input id="3" type="text" value="3" />
    <label for="4">4 label</label>
    <input id="4" type="button" value="4" />
    <textarea id="5">5</textarea>
    <a id="6" href="#">6</a>
    <button id="hidden1" aria-hidden="true">hidden 1</button>
  </div>
  <button id="outside1">outside 1</button>
  `;
}

describe("click", () => {
  beforeEach(() => {
    setupFocusChangePage();
  });

  it("should update the screen reader position when a node not currently active for the screen reader is focussed", async () => {
    const container = document.querySelector("#container")! as HTMLElement;

    await virtual.start({ container });

    expect(await virtual.lastSpokenPhrase()).toEqual("button, 1");

    getByText(container, "4").focus();
    expect(await virtual.lastSpokenPhrase()).toEqual("button, 4");

    await virtual.previous();
    await virtual.previous();
    expect(await virtual.lastSpokenPhrase()).toEqual("textbox, 3 label, 3");

    getByText(container, "6").focus();
    expect(await virtual.lastSpokenPhrase()).toEqual("link, 6");

    await virtual.previous();
    expect(await virtual.lastSpokenPhrase()).toEqual("end of textbox");

    await virtual.stop();
  });

  it("should preserve the active node when focus moves to a node hidden after startup", async () => {
    const container = document.querySelector("#container")! as HTMLElement;
    const hidden = container.querySelector('[id="1"]')! as HTMLElement;

    await virtual.start({ container });

    container.querySelectorAll("*").forEach((node) => {
      node.setAttribute("aria-hidden", "true");
    });

    hidden.focus();

    expect(await virtual.lastSpokenPhrase()).toBe("button, 1");

    await virtual.stop();
  });

  it("should recover when the active node's accessible state changes before focus leaves the container", async () => {
    const container = document.querySelector("#container")! as HTMLElement;
    const active = container.querySelector('[id="1"]')! as HTMLElement;
    const outside = document.querySelector("#outside1")! as HTMLElement;

    await virtual.start({ container });

    active.setAttribute("aria-label", "Updated button");
    outside.focus();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("button, Updated button");

    await virtual.stop();
  });

  it("should recover when the active node is removed before focus leaves the container", async () => {
    const container = document.querySelector("#container")! as HTMLElement;
    const active = container.querySelector('[id="1"]')! as HTMLElement;
    const outside = document.querySelector("#outside1")! as HTMLElement;

    await virtual.start({ container });

    active.remove();
    outside.focus();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("button, 2");

    await virtual.stop();
  });

  it("should not shift the screen reader active node if focus shifted outside the container", async () => {
    const container = document.querySelector("#container")!;

    await virtual.start({ container });

    expect(await virtual.lastSpokenPhrase()).toEqual("button, 1");

    getByText(document.body, "outside 1").focus();
    expect(await virtual.lastSpokenPhrase()).toEqual("button, 1");

    await virtual.stop();
  });

  it("should not shift the screen reader active node if focus shifted to a node hidden from screen readers", async () => {
    const container = document.querySelector("#container")!;

    await virtual.start({ container });

    expect(await virtual.lastSpokenPhrase()).toEqual("button, 1");

    getByText(document.body, "hidden 1").focus();
    expect(await virtual.lastSpokenPhrase()).toEqual("button, 1");

    await virtual.stop();
  });

  it("should return early when focus changes in a container whose accessibility tree becomes empty", async () => {
    const container = document.querySelector("#container")!;
    await virtual.start({ container });

    container.innerHTML = "<input id=\"hiddenInput\" aria-hidden=\"true\" />";
    const hiddenInput = document.querySelector("#hiddenInput")! as HTMLElement;
    hiddenInput.focus();

    await virtual.stop();
  });
});
