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
    (target instanceof view.HTMLInputElement &&
      ["text", "search", "url", "tel", "password"].includes(target.type)) ||
    target instanceof view.HTMLTextAreaElement
  );
};

const updateTextControl = (
  target: HTMLInputElement | HTMLTextAreaElement,
  key: string,
) => {
  const start = target.selectionStart ?? target.value.length;
  const end = target.selectionEnd ?? start;
  let replacement = "";
  let inputType = "insertText";

  if (key === "Backspace") {
    if (start === end && start === 0) {
      return;
    }

    target.setRangeText("", start === end ? start - 1 : start, end, "end");
    inputType = "deleteContentBackward";
  } else if (key === "Delete") {
    if (start === end && end === target.value.length) {
      return;
    }

    target.setRangeText("", start, start === end ? end + 1 : end, "end");
    inputType = "deleteContentForward";
  } else if (
    key === "Enter" &&
    target instanceof target.ownerDocument.defaultView!.HTMLTextAreaElement
  ) {
    replacement = "\n";
    target.setRangeText(replacement, start, end, "end");
  } else if (key.length === 1) {
    replacement = key;
    target.setRangeText(replacement, start, end, "end");
  } else {
    let nextPosition: number;

    if (key === "ArrowLeft") {
      nextPosition = start === end ? Math.max(0, start - 1) : start;
    } else if (key === "ArrowRight") {
      nextPosition = start === end ? Math.min(target.value.length, end + 1) : end;
    } else if (key === "Home") {
      nextPosition = 0;
    } else if (key === "End") {
      nextPosition = target.value.length;
    } else {
      return;
    }

    target.setSelectionRange(nextPosition, nextPosition);
    return;
  }

  target.dispatchEvent(
    new target.ownerDocument.defaultView!.InputEvent("input", {
      bubbles: true,
      inputType,
      data: replacement || null,
    }),
  );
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
      button === "left" &&
      target instanceof view.HTMLElement &&
      target.matches("button, input:not([type=hidden]), select, textarea, a[href], [tabindex]")
    ) {
      target.focus();
    }

    target.dispatchEvent(createPointerEvent("pointerup"));
    target.dispatchEvent(new view.MouseEvent("mouseup", eventOptions));

    if (button === "left") {
      target.dispatchEvent(
        new view.MouseEvent("click", { ...eventOptions, detail: count }),
      );
    } else if (button === "middle") {
      target.dispatchEvent(
        new view.MouseEvent("auxclick", { ...eventOptions, detail: count }),
      );
    }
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
  wait = true,
) {
  const view = target.ownerDocument.defaultView!;

  if (wait) {
    await waitForNextTask(view);
  }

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
      (eventModifiers.ctrlKey || eventModifiers.metaKey) &&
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
      const selection = document.getSelection();
      const range = selection?.rangeCount ? selection.getRangeAt(0) : null;

      // Only edit an existing selection wholly inside this editing host.
      if (
        range &&
        target.contains(range.startContainer) &&
        target.contains(range.endContainer)
      ) {
        range.deleteContents();

        let textNode: Text;
        let caretOffset: number;

        if (range.startContainer.nodeType === view.Node.TEXT_NODE) {
          textNode = range.startContainer as Text;
          caretOffset = range.startOffset;
          textNode.insertData(caretOffset, keyValue);
          caretOffset += keyValue.length;
        } else {
          const container = range.startContainer;
          const offset = range.startOffset;
          const previousSibling = container.childNodes[offset - 1];
          const nextSibling = container.childNodes[offset];

          if (previousSibling?.nodeType === view.Node.TEXT_NODE) {
            textNode = previousSibling as Text;
            caretOffset = textNode.length;
            textNode.appendData(keyValue);
            caretOffset += keyValue.length;
          } else if (nextSibling?.nodeType === view.Node.TEXT_NODE) {
            textNode = nextSibling as Text;
            textNode.insertData(0, keyValue);
            caretOffset = keyValue.length;
          } else {
            textNode = document.createTextNode(keyValue);
            range.insertNode(textNode);
            caretOffset = keyValue.length;
          }
        }

        range.setStart(textNode, caretOffset);
        range.collapse(true);
        selection!.removeAllRanges();
        selection!.addRange(range);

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
  if (!text.length) {
    return;
  }

  await waitForNextTask(target.ownerDocument.defaultView!);

  for (const character of text) {
    await pressKeys(target, character, false);
  }
}
