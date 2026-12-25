/**
 * Minimal DOM interaction primitives used by Virtual.
 *
 * These intentionally model activation and keyboard input needed by a
 * screen-reader simulator rather than a complete human pointer interaction.
 */
export type AdvanceTimers = (delay: number) => Promise<void> | void;

const keyToCode = (key: string) =>
  key.length === 1
    ? key.toUpperCase().replace(/[^A-Z0-9]/g, "")
    : key;

const isTextControl = (target: Element): target is HTMLInputElement | HTMLTextAreaElement =>
  target instanceof target.ownerDocument.defaultView!.HTMLInputElement ||
  target instanceof target.ownerDocument.defaultView!.HTMLTextAreaElement;

const setControlValue = (target: HTMLInputElement | HTMLTextAreaElement, value: string, data: string) => {
  const view = target.ownerDocument.defaultView!;
  const prototype = target instanceof view.HTMLInputElement
    ? view.HTMLInputElement.prototype
    : view.HTMLTextAreaElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  setter?.call(target, value);
  target.dispatchEvent(new view.InputEvent("input", {
    bubbles: true,
    inputType: "insertText",
    data,
  }));
};

const updateTextControl = (target: HTMLInputElement | HTMLTextAreaElement, key: string) => {
  const view = target.ownerDocument.defaultView!;
  const start = target.selectionStart ?? target.value.length;
  const end = target.selectionEnd ?? start;
  let value = target.value;
  let nextStart = start;
  let nextEnd = end;

  if (key === "Backspace") {
    if (start === end && start > 0) nextStart = start - 1;
    value = value.slice(0, nextStart) + value.slice(end);
    nextEnd = nextStart;
  } else if (key === "Delete") {
    if (start === end && end < value.length) nextEnd = end + 1;
    value = value.slice(0, start) + value.slice(nextEnd);
    nextEnd = start;
  } else if (key === "Enter" && target instanceof view.HTMLTextAreaElement) {
    value = value.slice(0, start) + "\n" + value.slice(end);
    nextStart = nextEnd = start + 1;
  } else if (key.length === 1) {
    value = value.slice(0, start) + key + value.slice(end);
    nextStart = nextEnd = start + key.length;
  } else {
    if (key === "ArrowLeft") {
      nextStart = nextEnd = Math.max(0, start - 1);
    } else if (key === "ArrowRight") {
      nextStart = nextEnd = Math.min(value.length, end + 1);
    } else if (key === "Home") {
      nextStart = nextEnd = 0;
    } else if (key === "End") {
      nextStart = nextEnd = value.length;
    } else {
      return;
    }
    target.setSelectionRange(nextStart, nextEnd);
    return;
  }

  setControlValue(target, value, key.length === 1 ? key : "");
  target.setSelectionRange(nextStart, nextEnd);
};

export async function clickElement(
  target: Element,
  button: "left" | "right" | "middle" = "left",
  clickCount = 1,
  advanceTimers?: AdvanceTimers,
) {
  const view = target.ownerDocument.defaultView!;
  const buttonNumber = button === "left" ? 0 : button === "middle" ? 1 : 2;
  const eventOptions = { bubbles: true, cancelable: true, composed: true, button: buttonNumber };

  for (let count = 1; count <= clickCount; count++) {
    target.dispatchEvent(new view.MouseEvent("mousedown", eventOptions));
    if (target instanceof view.HTMLElement && target.matches(
      "button, input:not([type=hidden]), select, textarea, a[href], [tabindex]",
    )) {
      target.focus();
    }
    target.dispatchEvent(new view.MouseEvent("mouseup", eventOptions));
    target.dispatchEvent(new view.MouseEvent("click", { ...eventOptions, detail: count }));
    await advanceTimers?.(0);
  }

  if (button === "right") {
    target.dispatchEvent(new view.MouseEvent("contextmenu", { ...eventOptions, detail: 1 }));
  }
}

export async function pressKeys(
  target: Element,
  key: string,
  advanceTimers?: AdvanceTimers,
) {
  const view = target.ownerDocument.defaultView!;
  const rawKeys = key.replace(/{/g, "{{").replace(/\[/g, "[[").split("+");
  const modifiers: string[] = [];
  const keys: string[] = [];
  const modifierNames: Record<string, string> = {
    Shift: "shiftKey", ShiftLeft: "shiftKey", ShiftRight: "shiftKey",
    Control: "ctrlKey", ControlLeft: "ctrlKey", ControlRight: "ctrlKey", Ctrl: "ctrlKey",
    Alt: "altKey", AltLeft: "altKey", AltRight: "altKey",
    Option: "altKey", OptionLeft: "altKey", OptionRight: "altKey",
    Meta: "metaKey", MetaLeft: "metaKey", MetaRight: "metaKey",
    Command: "metaKey", CommandLeft: "metaKey", CommandRight: "metaKey",
  };

  rawKeys.forEach((part) => {
    if (modifierNames[part]) modifiers.push(part);
    else keys.push(part);
  });

  const eventModifiers = {
    shiftKey: modifiers.some((m) => modifierNames[m] === "shiftKey"),
    ctrlKey: modifiers.some((m) => modifierNames[m] === "ctrlKey"),
    altKey: modifiers.some((m) => modifierNames[m] === "altKey"),
    metaKey: modifiers.some((m) => modifierNames[m] === "metaKey"),
  };

  for (const modifier of modifiers) {
    const modifierOptions = {
      bubbles: true,
      cancelable: true,
      ...eventModifiers,
      key: modifier === "Control" || modifier === "Ctrl" ? "Control"
        : modifier === "Command" || modifier === "Meta" ? "Meta"
        : modifier === "Option" || modifier === "Alt" ? "Alt"
        : "Shift",
      code: modifier === "Control" || modifier === "Ctrl" ? "ControlLeft"
        : modifier === "Command" || modifier === "Meta" ? "MetaLeft"
        : modifier === "Option" || modifier === "Alt" ? "AltLeft"
        : "ShiftLeft",
    };
    target.dispatchEvent(new view.KeyboardEvent("keydown", modifierOptions));
  }

  for (const rawKey of keys) {
    const keyValue = rawKey.length === 1 && eventModifiers.shiftKey
      ? rawKey.toUpperCase()
      : rawKey;
    const code = keyToCode(rawKey);
    const options = { bubbles: true, cancelable: true, ...eventModifiers, key: keyValue, code };
    target.dispatchEvent(new view.KeyboardEvent("keydown", options));

    if (rawKey.length === 1 && !eventModifiers.ctrlKey && !eventModifiers.metaKey && !eventModifiers.altKey) {
      target.dispatchEvent(new view.KeyboardEvent("keypress", options));
    }

    if (eventModifiers.ctrlKey && rawKey.toLowerCase() === "a" && isTextControl(target)) {
      target.setSelectionRange(0, target.value.length);
    } else if (!eventModifiers.ctrlKey && !eventModifiers.metaKey && !eventModifiers.altKey &&
      isTextControl(target)) {
      updateTextControl(target, keyValue);
    } else if (target instanceof view.HTMLElement && target.isContentEditable && rawKey.length === 1) {
      target.ownerDocument.execCommand("insertText", false, keyValue);
    }

    target.dispatchEvent(new view.KeyboardEvent("keyup", { ...options, cancelable: false }));
    await advanceTimers?.(0);
  }

  for (const modifier of [...modifiers].reverse()) {
    const modifierKey = modifier === "Control" || modifier === "Ctrl" ? "Control"
      : modifier === "Command" || modifier === "Meta" ? "Meta"
      : modifier === "Option" || modifier === "Alt" ? "Alt"
      : "Shift";
    const modifierCode = modifierKey === "Control" ? "ControlLeft"
      : modifierKey === "Meta" ? "MetaLeft"
      : modifierKey === "Alt" ? "AltLeft"
      : "ShiftLeft";
    target.dispatchEvent(new view.KeyboardEvent("keyup", {
      bubbles: true,
      cancelable: false,
      ...eventModifiers,
      key: modifierKey,
      code: modifierCode,
    }));
  }
}

export async function typeText(
  target: Element,
  text: string,
  advanceTimers?: AdvanceTimers,
) {
  for (const character of text) {
    await pressKeys(target, character, advanceTimers);
  }
}
