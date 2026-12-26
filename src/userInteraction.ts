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

const printableKeyCodes: Record<string, string> = {
  ...Object.fromEntries("abcdefghijklmnopqrstuvwxyz".split("").map((key) => [key, `Key${key.toUpperCase()}`])),
  ...Object.fromEntries("ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((key) => [key, `Key${key}`])),
  ...Object.fromEntries("0123456789".split("").map((key) => [key, `Digit${key}`])),
  ...Object.fromEntries("!@#$%^&*()".split("").map((key, index) => [key, `Digit${(index + 1) % 10}`])),
  " ": "Space",
  "-": "Minus",
  "_": "Minus",
  "=": "Equal",
  "+": "Equal",
  "[": "BracketLeft",
  "{": "BracketLeft",
  "]": "BracketRight",
  "}": "BracketRight",
  "\\": "Backslash",
  "|": "Backslash",
  ";": "Semicolon",
  ":": "Semicolon",
  "'": "Quote",
  '"': "Quote",
  "`": "Backquote",
  "~": "Backquote",
  ",": "Comma",
  "<": "Comma",
  ".": "Period",
  ">": "Period",
  "/": "Slash",
  "?": "Slash",
};

const namedKeyCodes: Record<string, string> = {
  Backspace: "Backspace",
  Tab: "Tab",
  Enter: "Enter",
  Escape: "Escape",
  PageUp: "PageUp",
  PageDown: "PageDown",
  End: "End",
  Home: "Home",
  ArrowLeft: "ArrowLeft",
  ArrowUp: "ArrowUp",
  ArrowRight: "ArrowRight",
  ArrowDown: "ArrowDown",
  Delete: "Delete",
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

  if (range.collapsed) {
    let container = range.startContainer;
    let offset = range.startOffset;

    if (container.nodeType === target.ownerDocument.defaultView!.Node.ELEMENT_NODE) {
      const child =
        container.childNodes[offset] ?? container.childNodes[offset - 1];

      if (child?.nodeType === target.ownerDocument.defaultView!.Node.TEXT_NODE) {
        const atStart = offset === 0;
        container = child;
        offset = atStart ? 0 : child.textContent!.length;
      }
    }

    if (container.nodeType === target.ownerDocument.defaultView!.Node.TEXT_NODE) {
      const text = container as Text;
      text.insertData(offset, key);
      range.setStart(text, offset + key.length);
    } else {
      const text = target.ownerDocument.createTextNode(key);
      range.insertNode(text);
      range.setStartAfter(text);
    }
  } else {
    range.deleteContents();
    const text = target.ownerDocument.createTextNode(key);
    range.insertNode(text);
    range.setStartAfter(text);
  }

  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent.input(host, { inputType: "insertText", data: key });
};

export async function clickElement(
  target: Element,
  button: string = "left",
  clickCount = 1,
  onClick?: () => void,
) {
  const buttonNumber = button === "middle" ? 1 : button === "right" ? 2 : 0;

  for (let count = 1; count <= clickCount; count++) {
    const mouseDownAllowed = fireEvent.mouseDown(target, { button: buttonNumber });
    if (mouseDownAllowed && button === "left" && target instanceof target.ownerDocument.defaultView!.HTMLElement) {
      target.focus();
      await new Promise<void>((resolve) =>
        target.ownerDocument.defaultView!.setTimeout(resolve, 0),
      );
    }
    fireEvent.mouseUp(target, { button: buttonNumber });

    if (button === "left") {
      fireEvent.click(target, { detail: count, button: buttonNumber });
      onClick?.();
      await new Promise<void>((resolve) =>
        target.ownerDocument.defaultView!.setTimeout(resolve, 0),
      );
      await new Promise<void>((resolve) =>
        target.ownerDocument.defaultView!.setTimeout(resolve, 0),
      );
    } else if (button === "middle") {
      fireEvent(
        target,
        new target.ownerDocument.defaultView!.MouseEvent("auxclick", {
          bubbles: true,
          cancelable: true,
          view: target.ownerDocument.defaultView,
          detail: count,
          button: buttonNumber,
        }),
      );
    }
  }

  if (button === "right") {
    fireEvent.contextMenu(target, { detail: 1, button: buttonNumber });
  }
}

export async function pressKeys(target: Element, key: string) {
  const activeElement = target.ownerDocument.activeElement;
  const eventTarget =
    activeElement && target.ownerDocument.documentElement.contains(activeElement)
      ? activeElement
      : target;

  await new Promise<void>((resolve) =>
    target.ownerDocument.defaultView!.setTimeout(resolve, 0),
  );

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
    active.add(property);
    fireEvent.keyDown(eventTarget, { ...eventModifiers(), key: modifierKey, code });
  }

  for (const rawKey of keys) {
    const modifiersNow = eventModifiers();
    const keyValue = rawKey.length === 1 && modifiersNow.shiftKey
      ? rawKey.toUpperCase()
      : rawKey;
    const code = printableKeyCodes[rawKey] ?? namedKeyCodes[rawKey];
    const keyCodes: Record<string, number> = {
      Backspace: 8,
      Tab: 9,
      Enter: 13,
      Shift: 16,
      Control: 17,
      Alt: 18,
      Escape: 27,
      " ": 32,
      PageUp: 33,
      PageDown: 34,
      End: 35,
      Home: 36,
      ArrowLeft: 37,
      ArrowUp: 38,
      ArrowRight: 39,
      ArrowDown: 40,
      Delete: 46,
    };
    const keyCode = keyCodes[keyValue] ?? (keyValue.length === 1 ? keyValue.toUpperCase().charCodeAt(0) : 0);
    const options = {
      ...modifiersNow,
      key: keyValue,
      ...(code ? { code } : {}),
      keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true,
    };

    const allowed = fireEvent.keyDown(eventTarget, options);
    await Promise.resolve();
    if (allowed && rawKey.length === 1 && !modifiersNow.ctrlKey && !modifiersNow.metaKey && !modifiersNow.altKey) {
      fireEvent.keyPress(eventTarget, options);
    }

    if (allowed && (modifiersNow.ctrlKey || modifiersNow.metaKey) && rawKey.toLowerCase() === "a" && isTextControl(target)) {
      target.setSelectionRange(0, target.value.length);
    } else if (allowed && !modifiersNow.ctrlKey && !modifiersNow.metaKey && !modifiersNow.altKey && isTextControl(target)) {
      editTextControl(target, keyValue);
    } else if (allowed && target instanceof target.ownerDocument.defaultView!.HTMLElement) {
      insertContentEditableText(target, keyValue);
    }

    fireEvent.keyUp(eventTarget, options);
    await Promise.resolve();
  }

  for (const modifier of [...modifiers].reverse()) {
    const { key: modifierKey, code, property } = modifierKeys[modifier];
    active.delete(property);
    fireEvent.keyUp(eventTarget, { ...eventModifiers(), key: modifierKey, code });
  }
}

export async function typeText(target: Element, text: string) {
  for (const character of text) {
    await pressKeys(target, character);
    await new Promise<void>((resolve) =>
      target.ownerDocument.defaultView!.setTimeout(resolve, 0),
    );
  }
}
