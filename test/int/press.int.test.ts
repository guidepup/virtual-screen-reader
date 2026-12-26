import { getByRole } from "@testing-library/dom";
import { virtual } from "../../src/index.js";

function setupInputPage() {
  document.body.innerHTML = `
  <label for="input">Input Some Text</label>
  <input type="text" id="input" value="" />
  <div id="hidden" style="display: none;">Hidden</div>
  `;
}

describe("press", () => {
  beforeEach(() => {
    setupInputPage();
  });

  afterEach(() => {
    document.body.innerHTML = "";

    try {
      virtual.stop();
    } catch {
      // swallow
    }
  });

  it("should press keys on the active element", async () => {
    const container = document.body;

    await virtual.start({ container });

    await virtual.next();
    await virtual.next();

    expect(await virtual.itemText()).toEqual("Input Some Text");

    const input = getByRole(container, "textbox") as HTMLInputElement;
    const inputEvents: InputEvent[] = [];
    input.addEventListener("input", (event) => {
      inputEvents.push(event as InputEvent);
    });

    await virtual.press("Shift+a+b+c");
    expect(input).toHaveValue("ABC");
    expect(inputEvents).toHaveLength(3);
    expect(inputEvents.map(({ inputType, data }) => [inputType, data])).toEqual([
      ["insertText", "A"],
      ["insertText", "B"],
      ["insertText", "C"],
    ]);
    expect(await virtual.itemText()).toEqual("Input Some Text, ABC");

    await virtual.stop();
  });

  it("should handle requests to press on hidden container gracefully", async () => {
    const container = document.querySelector("#hidden")!;

    await virtual.start({ container });

    await virtual.press("Shift+a+b+c");

    expect(await virtual.itemTextLog()).toEqual([]);
    expect(await virtual.spokenPhraseLog()).toEqual([]);

    await virtual.stop();
  });

  it("should handle requests to press on a non-element gracefully", async () => {
    const container = document.createTextNode("text node");

    await virtual.start({ container });

    await virtual.press("Shift+a+b+c");

    expect(await virtual.itemTextLog()).toEqual(["text node"]);
    expect(await virtual.spokenPhraseLog()).toEqual(["text node"]);

    await virtual.stop();
  });



  it("should report modifier state in keyboard events in the correct order", async () => {
    const container = document.body;

    await virtual.start({ container });
    await virtual.next();
    await virtual.next();

    const input = getByRole(container, "textbox");
    const events: Array<[string, string, boolean]> = [];
    input.addEventListener("keydown", (event) => {
      const keyboardEvent = event as KeyboardEvent;
      events.push([keyboardEvent.type, keyboardEvent.key, keyboardEvent.ctrlKey]);
    });
    input.addEventListener("keyup", (event) => {
      const keyboardEvent = event as KeyboardEvent;
      events.push([keyboardEvent.type, keyboardEvent.key, keyboardEvent.ctrlKey]);
    });

    await virtual.press("Control+a");

    expect(events).toEqual([
      ["keydown", "Control", true],
      ["keydown", "a", true],
      ["keyup", "a", true],
      ["keyup", "Control", false],
    ]);

    await virtual.stop();
  });

  it("should report physical keyboard codes for printable keys", async () => {
    const container = document.body;

    await virtual.start({ container });
    await virtual.next();
    await virtual.next();

    const input = getByRole(container, "textbox");
    const events: Array<[string, string | undefined]> = [];
    input.addEventListener("keydown", (event) => {
      const keyboardEvent = event as KeyboardEvent;
      events.push([keyboardEvent.key, keyboardEvent.code]);
    });

    await virtual.press("a+1+!");

    expect(events).toEqual([
      ["a", "KeyA"],
      ["1", "Digit1"],
      ["!", "Digit1"],
    ]);

    await virtual.stop();
  });

  it("should capitalise single character keys when Shift is pressed", async () => {
    const container = document.body;

    await virtual.start({ container });

    await virtual.next();
    await virtual.next();

    expect(await virtual.itemText()).toEqual("Input Some Text");

    await virtual.press("Shift+a");
    expect(getByRole(container, "textbox")).toHaveValue("A");
    expect(await virtual.itemText()).toEqual("Input Some Text, A");

    await virtual.stop();
  });

  it("should preserve uppercase for single character keys already uppercase when Shift is pressed", async () => {
    const container = document.body;

    await virtual.start({ container });

    await virtual.next();
    await virtual.next();

    expect(await virtual.itemText()).toEqual("Input Some Text");

    await virtual.press("Shift+A");
    expect(getByRole(container, "textbox")).toHaveValue("A");
    expect(await virtual.itemText()).toEqual("Input Some Text, A");

    await virtual.stop();
  });

  it("should not capitalise single character keys when Shift is not pressed", async () => {
    const container = document.body;

    await virtual.start({ container });

    await virtual.next();
    await virtual.next();

    expect(await virtual.itemText()).toEqual("Input Some Text");

    await virtual.press("a");
    expect(getByRole(container, "textbox")).toHaveValue("a");
    expect(await virtual.itemText()).toEqual("Input Some Text, a");

    await virtual.stop();
  });

  it("should handle non-shift modifiers when pressing single character keys", async () => {
    const container = document.body;

    await virtual.start({ container });

    await virtual.next();
    await virtual.next();

    expect(await virtual.itemText()).toEqual("Input Some Text");

    const input = getByRole(container, "textbox") as HTMLInputElement;
    input.value = "select me";

    await virtual.press("Control+a");
    expect(input).toHaveValue("select me");
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(input.value.length);

    input.setSelectionRange(0, 0);
    await virtual.press("Meta+a");
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(input.value.length);

    await virtual.stop();
  });

  it("should handle multi-character keys when Shift is pressed", async () => {
    const container = document.body;

    await virtual.start({ container });

    await virtual.next();
    await virtual.next();

    expect(await virtual.itemText()).toEqual("Input Some Text");

    await virtual.press("Shift+Enter");
    expect(getByRole(container, "textbox")).toHaveValue("");

    await virtual.stop();
  });
  it("should support text editing navigation and deletion", async () => {
    document.body.innerHTML = `
      <label for="input">Input Some Text</label>
      <input type="text" id="input" value="hello" />
    `;

    const container = document.body;

    await virtual.start({ container });
    await virtual.next();
    await virtual.next();

    const input = getByRole(container, "textbox") as HTMLInputElement;
    input.setSelectionRange(5, 5);

    await virtual.press("Backspace");
    expect(input).toHaveValue("hell");

    await virtual.press("Home");
    expect(input.selectionStart).toBe(0);

    await virtual.press("Delete");
    expect(input).toHaveValue("ell");

    await virtual.press("End");
    expect(input.selectionStart).toBe(3);

    await virtual.press("ArrowLeft");
    expect(input.selectionStart).toBe(2);

    await virtual.press("ArrowRight");
    expect(input.selectionStart).toBe(3);

    input.setSelectionRange(1, 3);
    await virtual.press("ArrowLeft");
    expect(input.selectionStart).toBe(1);
    expect(input.selectionEnd).toBe(1);

    input.setSelectionRange(1, 3);
    await virtual.press("ArrowRight");
    expect(input.selectionStart).toBe(3);
    expect(input.selectionEnd).toBe(3);

    await virtual.press("Alt+ArrowLeft");
    await virtual.press("Meta+ArrowRight");
    expect(input).toHaveValue("ell");

    await virtual.stop();
  });

  it("should insert line breaks into textareas", async () => {
    document.body.innerHTML = `
      <label for="textarea">Textarea</label>
      <textarea id="textarea">hello</textarea>
    `;

    const container = document.body;

    await virtual.start({ container });
    await virtual.next();
    await virtual.next();

    const textarea = getByRole(container, "textbox") as HTMLTextAreaElement;
    textarea.setSelectionRange(2, 2);

    await virtual.press("Enter");

    expect(textarea).toHaveValue("he\nllo");

    await virtual.stop();
  });

  it("should only insert contenteditable text at an existing selection", async () => {
    document.body.innerHTML = `
      <div id="editable" role="textbox" aria-label="Editable" contenteditable="true" tabindex="0">hello</div>
    `;

    const container = document.body;

    await virtual.start({ container });
    await virtual.next();
    await virtual.next();

    const editable = document.querySelector("#editable")!;

    for (let i = 0; i < 3 && virtual.activeNode !== editable; i++) {
      await virtual.next();
    }

    expect(virtual.activeNode).toBe(editable);

    const selection = window.getSelection()!;
    const range = document.createRange();

    range.setStart(editable.firstChild!, 2);
    range.collapse(true);
    selection.addRange(range);

    await virtual.press("X");
    expect(editable.textContent).toBe("heXllo");

    range.setStart(editable, editable.childNodes.length);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);

    await virtual.press("Y");
    expect(editable.textContent).toBe("heXlloY");

    range.setStart(editable, 0);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);

    await virtual.press("W");
    expect(editable.textContent).toBe("WheXlloY");

    selection.removeAllRanges();
    editable.textContent = "unchanged";

    await virtual.press("Z");
    expect(editable.textContent).toBe("unchanged");

    await virtual.stop();
  });
});
