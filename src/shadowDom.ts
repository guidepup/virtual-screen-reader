import { getFrameElement, getIframeDocument, isDocument } from "./iframe";
import { isElement } from "./isElement";

const DOCUMENT_FRAGMENT_NODE = 11;

export function isShadowRoot(
  node: Node | null | undefined,
): node is ShadowRoot {
  return !!node && node.nodeType === DOCUMENT_FRAGMENT_NODE && "host" in node;
}

export function getParentNodeAcrossShadow(
  node: Node,
  container?: Node,
): Node | null {
  const parent = node.parentNode;

  if (isShadowRoot(parent)) {
    return parent.host;
  }

  if (
    parent &&
    parent !== container &&
    isElement(parent) &&
    parent === parent.ownerDocument.body
  ) {
    const frameElement = getFrameElement(parent.ownerDocument);

    if (frameElement) {
      return frameElement;
    }
  }

  return parent;
}

export function getComposedParentElement(node: Element): HTMLElement | null {
  if (node.assignedSlot) {
    return node.assignedSlot;
  }

  if (node.parentElement) {
    return node.parentElement;
  }

  if (isShadowRoot(node.parentNode)) {
    return node.parentNode.host as HTMLElement;
  }

  if (isDocument(node.parentNode)) {
    return getFrameElement(node.parentNode) as HTMLElement | null;
  }

  return null;
}

export function composedContains(root: Node, target: Node): boolean {
  if (root.contains(target)) {
    return true;
  }

  let current: Node | null = target;

  while (current) {
    const currentRoot = current.getRootNode();

    current = isShadowRoot(currentRoot)
      ? currentRoot.host
      : isDocument(currentRoot)
        ? getFrameElement(currentRoot)
        : null;

    if (current && root.contains(current)) {
      return true;
    }
  }

  return false;
}

export function getSlotChildNodes(
  slot: HTMLSlotElement,
): NodeListOf<ChildNode> | Node[] {
  const assignedNodes = slot.assignedNodes({ flatten: true });

  return assignedNodes.length > 0 ? assignedNodes : slot.childNodes;
}

export function getDeepActiveElement(doc: Document): Element | null {
  let active = doc.activeElement;

  while (active) {
    if (active.shadowRoot?.activeElement) {
      active = active.shadowRoot.activeElement;
      continue;
    }

    const iframeDoc = getIframeDocument(active);

    if (iframeDoc?.activeElement) {
      active = iframeDoc.activeElement;
      continue;
    }

    break;
  }

  return active;
}
