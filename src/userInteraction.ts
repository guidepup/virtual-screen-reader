import { fireEvent } from "@testing-library/dom";

const modifierKeys: Record<string, { key: string; code: string; property: string }> = {
  Shift: { key: "Shift", code: "ShiftLeft", property: "shiftKey" },
  ShiftLeft: { key: "Shift", code: "ShiftLeft", property: "shiftKey" },
  ShiftRight: { key: "Shift", code: "ShiftRight", property: "shiftKey" },
  Control: { key: "Control", code: "ControlLeft", property: "ctrlKey" },
  ControlLeft: { key: "Control", code: "ControlLeft", property: "ctrlKey" },
  ControlRight: { key: "Control", code: "ControlRight", property: "ctrlKey" },
  Ctrl: { key: "Control", code: "ControlLeft", property: "ctrlKey" },
  Alt: { key: "Alt", code: "AltLeft", property: "altKey" },
  AltLeft: { key: "Alt", code: "AltLeft", property: "altKey" },
  AltRight: { key: "Alt", code: "AltRight", property: "altKey" },
  Option: { key: "Alt", code: "AltLeft", property: "altKey" },
  OptionLeft: { key: "Alt", code: "AltLeft", property: "altKey" },
  OptionRight: { key: "Alt", code: "AltRight", property: "altKey" },
  Meta: { key: "Meta", code: "MetaLeft", property: "metaKey" },
  MetaLeft: { key: "Meta", code: "MetaLeft", property: "metaKey" },
  MetaRight: { key: "Meta", code: "MetaRight", property: "metaKey" },
  Command: { key: "Meta", code: "MetaLeft", property: "metaKey" },
  CommandLeft: { key: "Meta", code: "MetaLeft", property: "metaKey" },
  CommandRight: { key: "Meta", code: "MetaRight", property: "metaKey" },
};

const isTextControl = (
  target: Element,
): target is HTMLInputElement | HTMLTextAreaElement => {
  const view = target.ownerDocument.defaultView!;
  return (
    (target instanceof view.HTMLInputElement &&
      ["text", "search", "url", "tel", "password"].includes(target.type)) ||
    target instanceof view.HTMLTextAreaElement
  );
};

const editTextControl = (
  target: HTMLInputElement | HTMLTextAreaElement,
  key: string,
) => {
  const start = target.selectionStart ?? target.value.length;
  const end = target.selectionEnd ?? start;
  let value: string | null = null;
  let inputType = "insertText";
  let selectionStart = start;
  let selectionEnd = start;

  if (key === "Backspace") {
    if (start === end && start === 0) return;
    value = target.value.slice(0, start === end ? start - 1 : start) + target.value.slice(end);
    inputType = "deleteContentBackward";
    selectionStart = selectionEnd = start === end ? start - 1 : start;
  } else if (key === "Delete") {
    if (start === end && end === target.value.length) return;
    value = target.value.slice(0, start) + target.value.slice(start === end ? end + 1 : end);
    inputType = "deleteContentForward";
  } else if (key === "Enter" && target instanceof target.ownerDocument.defaultView!.HTMLTextAreaElement) {
    value = target.value.slice(0, start) + "\n" + target.value.slice(end);
    selectionStart = selectionEnd = start + 1;
  } else if (key.length === 1) {
    value = target.value.slice(0, start) + key + target.value.slice(end);
    selectionStart = selectionEnd = start + key.length;
  } else {
    const position =
      key === "ArrowLeft" ? (start === end ? Math.max(0, start - 1) : start) :
      key === "ArrowRight" ? (start === end ? Math.min(target.value.length, end + 1) : end) :
      key === "Home" ? 0 : key === "End" ? target.value.length : null;
    if (position === null) return;
    target.setSelectionRange(position, position);
    return;
  }

  if (value !== null) {
    target.value = value;
    target.setSelectionRange(selectionStart, selectionEnd);
    fireEvent.input(target, {
      inputType,
      data: inputType === "insertText" ? key : null,
    });
  }
};

const insertContentEditableText = (target: HTMLElement, key: string) => {
  const host = target.closest<HTMLElement>("[contenteditable]:not([contenteditable='false'])");
  if (!host || key.length !== 1) return;

  const selection = target.ownerDocument.getSelection();
  if (!selection?.rangeCount) return;
  const range = selection.getRangeAt(0);
  if (!host.contains(range.startContainer) || !host.contains(range.endContainer)) return;

  range.deleteContents();
  const text = target.ownerDocument.createTextNode(key);
  range.insertNode(text);
  range.setStartAfter(text);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent.input(host, { inputType: "insertText", data: key });
};

export async function clickElement(
  target: Element,
  button: string = "left",
  clickCount = 1,
) {
  const buttonNumber = button === "middle" ? 1 : button === "right" ? 2 : 0;

  for (let count = 1; count <= clickCount; count++) {
    fireEvent.mouseDown(target, { button: buttonNumber });
    if (button === "left" && target instanceof target.ownerDocument.defaultView!.HTMLElement) {
      target.focus();
    }
    fireEvent.mouseUp(target, { button: buttonNumber });

    if (button === "left") {
      fireEvent.click(target, { detail: count, button: buttonNumber });
    } else if (button === "middle") {
      fireEvent.auxClick(target, { detail: count, button: buttonNumber });
    }
  }

  if (button === "right") {
    fireEvent.contextMenu(target, { detail: 1, button: buttonNumber });
  }
}

export async function pressKeys(target: Element, key: string) {
  const parts = key.split("+");
  const modifiers = parts.filter((part) => modifierKeys[part]);
  const keys = parts.filter((part) => !modifierKeys[part]);
  const active = new Set<string>();
  const eventModifiers = () => ({
    shiftKey: active.has("shiftKey"),
    ctrlKey: active.has("ctrlKey"),
    altKey: active.has("altKey"),
    metaKey: active.has("metaKey"),
  });

  for (const modifier of modifiers) {
    const { key: modifierKey, code, property } = modifierKeys[modifier];
    fireEvent.keyDown(target, { ...eventModifiers(), key: modifierKey, code });
    active.add(property);
  }

  for (const rawKey of keys) {
    const modifiersNow = eventModifiers();
    const keyValue = rawKey.length === 1 && modifiersNow.shiftKey
      ? rawKey.toUpperCase()
      : rawKey;
    const code = rawKey.length === 1
      ? rawKey.toUpperCase().replace(/[^A-Z0-9]/g, "")
      : rawKey;
    const options = { ...modifiersNow, key: keyValue, code };

    const allowed = fireEvent.keyDown(target, options);
    if (allowed && rawKey.length === 1 && !modifiersNow.ctrlKey && !modifiersNow.metaKey && !modifiersNow.altKey) {
      fireEvent.keyPress(target, options);
    }

    if (allowed && (modifiersNow.ctrlKey || modifiersNow.metaKey) && rawKey.toLowerCase() === "a" && isTextControl(target)) {
      target.setSelectionRange(0, target.value.length);
    } else if (allowed && !modifiersNow.ctrlKey && !modifiersNow.metaKey && !modifiersNow.altKey && isTextControl(target)) {
      editTextControl(target, keyValue);
    } else if (allowed && target instanceof target.ownerDocument.defaultView!.HTMLElement) {
      insertContentEditableText(target, keyValue);
    }

    fireEvent.keyUp(target, options);
  }

  for (const modifier of [...modifiers].reverse()) {
    const { key: modifierKey, code, property } = modifierKeys[modifier];
    fireEvent.keyUp(target, { ...eventModifiers(), key: modifierKey, code });
    active.delete(property);
  }
}

export async function typeText(target: Element, text: string) {
  for (const character of text) {
    await pressKeys(target, character);
  }
}
