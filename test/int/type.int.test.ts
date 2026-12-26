import { getByRole } from "@testing-library/dom";
import { typeText } from "../../src/userInteraction";
import { virtual } from "../../src/index.js";

function setupInputPage() {
  document.body.innerHTML = `
  <label for="input">Input Some Text</label>
  <input type="text" id="input" value="" />
  <div id="hidden" style="display: none;">Hidden</div>
  `;
}

describe("type", () => {
  beforeEach(() => {
    setupInputPage();
  });

  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  it("should type on the active element", async () => {
    const container = document.body;

    await virtual.start({ container });

    await virtual.next();
    await virtual.next();

    expect(await virtual.itemText()).toEqual("Input Some Text");

    await virtual.type("Hello World!");
    expect(getByRole(container, "textbox")).toHaveValue("Hello World!");
    expect(await virtual.itemText()).toEqual("Input Some Text, Hello World!");

    await virtual.stop();
  });

  it("should support deleting text with Backspace and Delete", async () => {
    await virtual.start({ container: document.body });
    await virtual.next();
    await virtual.next();

    await virtual.type("Hello");
    await virtual.press("Backspace");
    expect(getByRole(document.body, "textbox")).toHaveValue("Hell");

    const input = getByRole(document.body, "textbox") as HTMLInputElement;
    input.setSelectionRange(0, 0);
    await virtual.press("Delete");
    expect(input).toHaveValue("ell");

    await virtual.press("Backspace");
    expect(input).toHaveValue("ell");

    input.setSelectionRange(input.value.length, input.value.length);
    await virtual.press("Delete");
    expect(input).toHaveValue("ell");
  });

  it("should insert text into an empty contenteditable element", async () => {
    const editor = document.createElement("div");
    editor.setAttribute("contenteditable", "true");
    document.body.replaceChildren(editor);
    editor.focus();

    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(true);
    const selection = document.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);

    await typeText(editor, "Hello");

    expect(editor.textContent).toBe("Hello");
  });

  it("should replace selected content in a contenteditable element", async () => {
    document.body.innerHTML = `
      <div contenteditable="true" tabindex="0">Replace me</div>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();

    const editor = document.querySelector<HTMLElement>("[contenteditable]")!;
    editor.focus();

    const range = document.createRange();
    range.selectNodeContents(editor);
    const selection = document.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);

    await virtual.type("Replaced");

    expect(editor.textContent).toBe("Replaced");
  });

  it("should handle requests to type on hidden container gracefully", async () => {
    const container = document.querySelector("#hidden")!;

    await virtual.start({ container });

    await virtual.type("Hello World!");

    expect(await virtual.itemTextLog()).toEqual([]);
    expect(await virtual.spokenPhraseLog()).toEqual([]);

    await virtual.stop();
  });


});
