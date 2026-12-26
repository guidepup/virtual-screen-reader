const DOCUMENT_FRAGMENT_NODE = 11;

export function isShadowRoot(
  node: Node | null | undefined,
): node is ShadowRoot {
  return !!node && node.nodeType === DOCUMENT_FRAGMENT_NODE && "host" in node;
}

export function getComposedParentElement(node: Element): HTMLElement | null {
  const assignedSlot = node.assignedSlot;

  if (assignedSlot) {
    return assignedSlot;
  }

  if (node.parentElement) {
    return node.parentElement;
  }

  if (isShadowRoot(node.parentNode)) {
    return node.parentNode.host as HTMLElement;
  }

  return null;
}

export function composedContains(root: Node, target: Node): boolean {
  if (root.contains(target)) {
    return true;
  }

  let currentRoot = target.getRootNode();

  while (isShadowRoot(currentRoot)) {
    const host = currentRoot.host;

    if (root.contains(host)) {
      return true;
    }

    currentRoot = host.getRootNode();
  }

  return false;
}

export function getDeepActiveElement(doc: Document): Element | null {
  let active = doc.activeElement;

  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }

  return active;
}
