/**
 * Minimal DOM interaction primitives used by Virtual.
 *
 * These intentionally model activation and keyboard input needed by a
 * screen-reader simulator rather than a complete human pointer interaction.
 */
const keyToCode = (key: string) => {
  if (key.length !== 1) {
    return key;
  }

  return key.toUpperCase().replace(/[^A-Z0-9]/g, "");
};

const isContentEditable = (target: HTMLElement) => {
  const editingHost = target.closest("[contenteditable]");

  return editingHost?.getAttribute("contenteditable") !== "false" && !!editingHost;
};

const isTextControl = (
  target: Element,
): target is HTMLInputElement | HTMLTextAreaElement => {
  const view = target.ownerDocument.defaultView!;

  return (
    target instanceof view.HTMLInputElement ||
    target instanceof view.HTMLTextAreaElement
  );
};

const setControlValue = (
  target: HTMLInputElement | HTMLTextAreaElement,
  value: string,
  data: string,
) => {
  const view = target.ownerDocument.defaultView!;
  const prototype =
    target instanceof view.HTMLInputElement
      ? view.HTMLInputElement.prototype
      : view.HTMLTextAreaElement.prototype;

  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(target, value);

  target.dispatchEvent(
    new view.InputEvent("input", {
      bubbles: true,
      inputType: "insertText",
      data,
    }),
  );
};

const updateTextControl = (
  target: HTMLInputElement | HTMLTextAreaElement,
  key: string,
) => {
  const start = target.selectionStart ?? target.value.length;
  const end = target.selectionEnd ?? start;
  let value = target.value;
  let nextStart = start;
  let nextEnd = end;

  if (key === "Backspace") {
    if (start === end && start > 0) {
      nextStart = start - 1;
    }

    value = value.slice(0, nextStart) + value.slice(end);
    nextEnd = nextStart;
  } else if (key === "Delete") {
    if (start === end && end < value.length) {
      nextEnd = end + 1;
    }

    value = value.slice(0, start) + value.slice(nextEnd);
    nextEnd = start;
  } else if (
    key === "Enter" &&
    target instanceof target.ownerDocument.defaultView!.HTMLTextAreaElement
  ) {
    value = value.slice(0, start) + "\n" + value.slice(end);
    nextStart = start + 1;
    nextEnd = nextStart;
  } else if (key.length === 1) {
    value = value.slice(0, start) + key + value.slice(end);
    nextStart = start + key.length;
    nextEnd = nextStart;
  } else {
    if (key === "ArrowLeft") {
      nextStart = Math.max(0, start - 1);
    } else if (key === "ArrowRight") {
      nextStart = Math.min(value.length, end + 1);
    } else if (key === "Home") {
      nextStart = 0;
    } else if (key === "End") {
      nextStart = value.length;
    } else {
      return;
    }

    nextEnd = nextStart;
    target.setSelectionRange(nextStart, nextEnd);
    return;
  }

  setControlValue(target, value, key.length === 1 ? key : "");
  target.setSelectionRange(nextStart, nextEnd);
};

const waitForNextTask = (view: Window) =>
  new Promise<void>((resolve) => view.setTimeout(resolve, 0));

const modifierNames: Record<string, string> = {
  Shift: "shiftKey",
  ShiftLeft: "shiftKey",
  ShiftRight: "shiftKey",
  Control: "ctrlKey",
  ControlLeft: "ctrlKey",
  ControlRight: "ctrlKey",
  Ctrl: "ctrlKey",
  Alt: "altKey",
  AltLeft: "altKey",
  AltRight: "altKey",
  Option: "altKey",
  OptionLeft: "altKey",
  OptionRight: "altKey",
  Meta: "metaKey",
  MetaLeft: "metaKey",
  MetaRight: "metaKey",
  Command: "metaKey",
  CommandLeft: "metaKey",
  CommandRight: "metaKey",
};

const getModifierKey = (modifier: string) => {
  if (modifier === "Control" || modifier === "Ctrl") {
    return "Control";
  }

  if (modifier === "Command" || modifier === "Meta") {
    return "Meta";
  }

  if (modifier === "Option" || modifier === "Alt") {
    return "Alt";
  }

  return "Shift";
};

const getModifierCode = (modifierKey: string) => {
  if (modifierKey === "Control") {
    return "ControlLeft";
  }

  if (modifierKey === "Meta") {
    return "MetaLeft";
  }

  if (modifierKey === "Alt") {
    return "AltLeft";
  }

  return "ShiftLeft";
};

export async function clickElement(
  target: Element,
  button: string = "left",
  clickCount = 1,
) {
  const view = target.ownerDocument.defaultView!;
  const buttonNumber = button === "middle" ? 1 : button === "right" ? 2 : 0;
  const eventOptions = {
    bubbles: true,
    cancelable: true,
    composed: true,
    button: buttonNumber,
  };

  await waitForNextTask(view);

  const createPointerEvent = (type: string) => {
    const options = {
      ...eventOptions,
      pointerId: 1,
      pointerType: "mouse",
      isPrimary: true,
    };

    if (typeof view.PointerEvent === "function") {
      return new view.PointerEvent(type, options);
    }

    const event = new view.MouseEvent(type, options);
    Object.defineProperties(event, {
      pointerId: { value: options.pointerId },
      pointerType: { value: options.pointerType },
      isPrimary: { value: options.isPrimary },
    });
    return event;
  };

  for (let count = 1; count <= clickCount; count++) {
    target.dispatchEvent(createPointerEvent("pointerdown"));
    target.dispatchEvent(new view.MouseEvent("mousedown", eventOptions));

    if (
      target instanceof view.HTMLElement &&
      target.matches("button, input:not([type=hidden]), select, textarea, a[href], [tabindex]")
    ) {
      target.focus();
    }

    target.dispatchEvent(createPointerEvent("pointerup"));
    target.dispatchEvent(new view.MouseEvent("mouseup", eventOptions));
    target.dispatchEvent(
      new view.MouseEvent("click", { ...eventOptions, detail: count }),
    );
  }

  if (button === "right") {
    target.dispatchEvent(
      new view.MouseEvent("contextmenu", { ...eventOptions, detail: 1 }),
    );
  }

  await waitForNextTask(view);
  await waitForNextTask(view);
}

export async function pressKeys(
  target: Element,
  key: string,
) {
  const view = target.ownerDocument.defaultView!;
  await waitForNextTask(view);
  const rawKeys = key.split("+");
  const modifiers: string[] = [];
  const keys: string[] = [];

  rawKeys.forEach((part) => {
    if (modifierNames[part]) {
      modifiers.push(part);
      return;
    }

    keys.push(part);
  });

  const eventModifiers = {
    shiftKey: modifiers.some((modifier) => modifierNames[modifier] === "shiftKey"),
    ctrlKey: modifiers.some((modifier) => modifierNames[modifier] === "ctrlKey"),
    altKey: modifiers.some((modifier) => modifierNames[modifier] === "altKey"),
    metaKey: modifiers.some((modifier) => modifierNames[modifier] === "metaKey"),
  };

  const activeModifiers = new Set<string>();
  const getEventModifiers = () => ({
    shiftKey: activeModifiers.has("shiftKey"),
    ctrlKey: activeModifiers.has("ctrlKey"),
    altKey: activeModifiers.has("altKey"),
    metaKey: activeModifiers.has("metaKey"),
  });

  for (const modifier of modifiers) {
    const modifierState = modifierNames[modifier];
    const modifierKey = getModifierKey(modifier);

    target.dispatchEvent(
      new view.KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        ...getEventModifiers(),
        key: modifierKey,
        code: getModifierCode(modifierKey),
      }),
    );
    activeModifiers.add(modifierState);
  }

  const eventModifiers = getEventModifiers();
  for (const rawKey of keys) {
    const keyValue =
      rawKey.length === 1 && eventModifiers.shiftKey
        ? rawKey.toUpperCase()
        : rawKey;
    const options = {
      bubbles: true,
      cancelable: true,
      ...eventModifiers,
      key: keyValue,
      code: keyToCode(rawKey),
    };

    target.dispatchEvent(new view.KeyboardEvent("keydown", options));

    if (
      rawKey.length === 1 &&
      !eventModifiers.ctrlKey &&
      !eventModifiers.metaKey &&
      !eventModifiers.altKey
    ) {
      target.dispatchEvent(new view.KeyboardEvent("keypress", options));
    }

    if (
      eventModifiers.ctrlKey &&
      rawKey.toLowerCase() === "a" &&
      isTextControl(target)
    ) {
      target.setSelectionRange(0, target.value.length);
    } else if (
      !eventModifiers.ctrlKey &&
      !eventModifiers.metaKey &&
      !eventModifiers.altKey &&
      isTextControl(target)
    ) {
      updateTextControl(target, keyValue);
    } else if (
      target instanceof view.HTMLElement &&
      isContentEditable(target) &&
      rawKey.length === 1
    ) {
      const document = target.ownerDocument;
      const inserted = document.execCommand?.("insertText", false, keyValue);

      if (!inserted) {
        const selection = document.getSelection();
        const range = selection?.rangeCount ? selection.getRangeAt(0) : null;

        if (range && target.contains(range.startContainer)) {
          range.deleteContents();

          if (range.startContainer.nodeType === 3) {
            const textNode = range.startContainer as Text;
            const offset = range.startOffset;

            textNode.insertData(offset, keyValue);
            range.setStart(textNode, offset + keyValue.length);
          } else {
            const textNode = document.createTextNode(keyValue);
            range.insertNode(textNode);

            const previousSibling = textNode.previousSibling;

            if (previousSibling?.nodeType === 3) {
              const previousTextNode = previousSibling as Text;
              const offset = previousTextNode.length;

              previousTextNode.appendData(keyValue);
              textNode.remove();
              range.setStart(previousTextNode, offset + keyValue.length);
            } else {
              range.setStartAfter(textNode);
            }
          }

          range.collapse(true);
          selection!.removeAllRanges();
          selection!.addRange(range);
        } else {
          const lastChild = target.lastChild;

          if (lastChild?.nodeType === 3) {
            (lastChild as Text).appendData(keyValue);
          } else {
            target.append(document.createTextNode(keyValue));
          }
        }

        target.dispatchEvent(
          new view.InputEvent("input", {
            bubbles: true,
            inputType: "insertText",
            data: keyValue,
          }),
        );
      }
    }

    target.dispatchEvent(
      new view.KeyboardEvent("keyup", { ...options, cancelable: false }),
    );
  }

  for (const modifier of [...modifiers].reverse()) {
    const modifierKey = getModifierKey(modifier);

    target.dispatchEvent(
      new view.KeyboardEvent("keyup", {
        bubbles: true,
        cancelable: false,
        ...getEventModifiers(),
        key: modifierKey,
        code: getModifierCode(modifierKey),
      }),
    );
    activeModifiers.delete(modifierNames[modifier]);
  }
}

export async function typeText(
  target: Element,
  text: string,
) {
  for (const character of text) {
    await pressKeys(target, character, false);
  }
}
