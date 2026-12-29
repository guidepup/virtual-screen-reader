import type { AccessibilityNodeTree } from "./createAccessibilityTree";
import { isElement } from "./isElement";

export interface AriaSnapshotNode {
  role: string;
  name?: string;
  text?: string;
  children?: AriaSnapshotNode[];
  checked?: boolean | "mixed";
  disabled?: boolean;
  expanded?: boolean;
  pressed?: boolean | "mixed";
  selected?: boolean;
  required?: boolean;
  invalid?: boolean | "grammar" | "spelling";
  level?: number;
  busy?: boolean;
  active?: boolean;
  url?: string;
  placeholder?: string;
  value?: string;
}

const normalizeText = (value: string | null | undefined) =>
  (value ?? "").replace(/\s+/g, " ").trim();

function getState(node: Element, role: string) {
  const aria = (name: string) => node.getAttribute(`aria-${name}`);
  const result: Partial<AriaSnapshotNode> = {};

  const checked = aria("checked");
  if (checked === "mixed") {
    result.checked = "mixed";
  } else if (checked === "true" || checked === "false") {
    result.checked = checked === "true";
  } else if (
    (role === "checkbox" || role === "radio" || role === "switch") &&
    "checked" in node
  ) {
    result.checked = Boolean((node as HTMLInputElement).checked);
  }

  const pressed = aria("pressed");
  if (pressed === "mixed") {
    result.pressed = "mixed";
  } else if (pressed === "true" || pressed === "false") {
    result.pressed = pressed === "true";
  }

  const expanded = aria("expanded");
  if (expanded === "true" || expanded === "false") {
    result.expanded = expanded === "true";
  }

  const selected = aria("selected");
  if (selected === "true" || selected === "false") {
    result.selected = selected === "true";
  } else if (role === "option" && "selected" in node) {
    result.selected = Boolean((node as HTMLOptionElement).selected);
  }

  if (
    aria("disabled") === "true" ||
    ("disabled" in node && Boolean((node as HTMLInputElement).disabled))
  ) {
    result.disabled = true;
  }
  if (
    aria("required") === "true" ||
    ("required" in node && Boolean((node as HTMLInputElement).required))
  ) {
    result.required = true;
  }

  const invalid = aria("invalid");
  if (invalid === "true") {
    result.invalid = true;
  } else if (invalid === "grammar" || invalid === "spelling") {
    result.invalid = invalid;
  }

  if (aria("busy") === "true") {
    result.busy = true;
  }
  if (node.ownerDocument.activeElement === node) {
    result.active = true;
  }

  const level = aria("level");
  if (level && Number.isInteger(Number(level)) && Number(level) > 0) {
    result.level = Number(level);
  } else if (role === "heading" && /^h[1-6]$/.test(node.localName)) {
    result.level = Number(node.localName[1]);
  }

  if (role === "link" && "href" in node) {
    const href = node.getAttribute("href");
    if (href) result.url = href;
  }

  if (role === "textbox" && "placeholder" in node) {
    const placeholder = (node as HTMLInputElement).placeholder;
    if (placeholder) result.placeholder = placeholder;
  }

  if (
    "value" in node &&
    ["textbox", "combobox", "spinbutton", "slider"].includes(role)
  ) {
    const value = (node as HTMLInputElement).value;
    if (value) result.value = value;
  }

  return result;
}

export function toAriaSnapshotJSON(
  tree: AccessibilityNodeTree,
): AriaSnapshotNode[] {
  const visit = (
    entry: AccessibilityNodeTree,
    parentName = "",
    suppressText = false,
  ): AriaSnapshotNode[] => {
    const { node, role } = entry;

    if (node.nodeType === 3) {
      const text = normalizeText(node.textContent);
      return text && !suppressText && !parentName.includes(text)
        ? [{ role: "text", text }]
        : [];
    }

    if (node.nodeType !== 1 && node.nodeType !== 9 && node.nodeType !== 11) {
      return [];
    }

    const name = normalizeText(entry.accessibleName);
    const children = entry.children.flatMap((child) =>
      visit(child, name, suppressText || entry.childrenPresentational),
    );

    if (!role || role === "generic" || role === "none") {
      return children;
    }

    const result: AriaSnapshotNode = { role };
    if (name) result.name = name;
    Object.assign(result, isElement(node) ? getState(node, role) : {});
    if (children.length && children.every((child) => child.role === "text")) {
      result.text = children.map((child) => child.text).join(" ");
    } else if (children.length) {
      result.children = children;
    }

    return [result];
  };

  return visit(tree);
}

function quote(value: string) {
  return JSON.stringify(value);
}

function quoteText(value: string) {
  return /[:#\n\r\[\]{}&,*!|>%@]/.test(value)
    ? quote(value)
    : value;
}

function renderNode(node: AriaSnapshotNode, depth: number): string[] {
  const indent = "  ".repeat(depth);

  if (node.role === "text") {
    return [`${indent}- text: ${quoteText(node.text ?? "")}`];
  }

  const states: string[] = [];
  for (const key of [
    "checked",
    "disabled",
    "expanded",
    "pressed",
    "selected",
    "required",
    "invalid",
    "level",
    "busy",
    "active",
  ] as const) {
    const value = node[key];
    if (value === undefined) continue;
    states.push(value === true ? key : `${key}=${String(value)}`);
  }

  const name = node.name ? ` ${quote(node.name)}` : "";
  const state = states.length ? ` [${states.join(", ")}]` : "";
  const hasChildren = Boolean(
    node.children?.length || node.url || node.placeholder,
  );
  const textContent =
    node.text ?? (node.role === "textbox" ? node.value : undefined);
  const text = textContent
    ? `: ${quoteText(textContent)}`
    : hasChildren
      ? ":"
      : "";
  const lines = [`${indent}- ${node.role}${name}${state}${text}`];

  if (node.url) {
    lines.push(`${indent}  - /url: ${quote(node.url)}`);
  }
  if (node.placeholder) {
    lines.push(`${indent}  - /placeholder: ${quote(node.placeholder)}`);
  }

  for (const child of node.children ?? []) {
    lines.push(...renderNode(child, depth + 1));
  }

  return lines;
}

export function toAriaSnapshot(tree: AccessibilityNodeTree): string {
  return toAriaSnapshotJSON(tree)
    .flatMap((node) => renderNode(node, 0))
    .join("\n");
}
