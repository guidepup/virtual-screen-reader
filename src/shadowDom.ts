const DOCUMENT_FRAGMENT_NODE = 11;

export function isShadowRoot(
  node: Node | null | undefined,
): node is ShadowRoot {
  return !!node && node.nodeType === DOCUMENT_FRAGMENT_NODE && "host" in node;
}

export function getParentNodeAcrossShadow(node: Node): Node | null {
  const parent = node.parentNode;

  if (isShadowRoot(parent)) {
    return parent.host;
  }

  return parent;
}

export function getComposedParentElement(node: Element): HTMLElement | null {
  return (
    node.assignedSlot ??
    node.parentElement ??
    (isShadowRoot(node.parentNode)
      ? (node.parentNode.host as HTMLElement)
      : null)
  );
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

export function getSlotChildNodes(
  slot: HTMLSlotElement,
): NodeListOf<ChildNode> | Node[] {
  const assignedNodes = slot.assignedNodes({ flatten: true });

  return assignedNodes.length > 0 ? assignedNodes : slot.childNodes;
}

export function getDeepActiveElement(doc: Document): Element | null {
  let active = doc.activeElement;

  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }

  return active;
}
