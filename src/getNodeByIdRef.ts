import { isDocument } from "./iframe";
import { isElement } from "./isElement";
import { isShadowRoot } from "./shadowDom";

const nodeByIdRefIndex = new WeakMap<Element, Map<string, Element>>();

function getNodeByIdRefIndex(container: Element) {
  const cachedIndex = nodeByIdRefIndex.get(container);

  if (cachedIndex) {
    return cachedIndex;
  }

  const index = new Map<string, Element>();

  container.querySelectorAll("[id]").forEach((element) => {
    if (!index.has(element.id)) {
      index.set(element.id, element);
    }
  });

  nodeByIdRefIndex.set(container, index);

  return index;
}

export function invalidateNodeByIdRefIndex(container: Node) {
  if (isElement(container)) {
    nodeByIdRefIndex.delete(container);
  }
}

export function getNodeByIdRef({
  container,
  idRef,
  node,
}: {
  container: Node;
  idRef: string;
  node?: Node;
}) {
  if (!idRef) {
    return null;
  }

  const root = node?.getRootNode?.();

  if (isShadowRoot(root)) {
    return root.getElementById(idRef);
  }

  if (
    isDocument(root) &&
    root !== container &&
    root !== container.ownerDocument
  ) {
    return root.getElementById(idRef);
  }

  // Non-element roots do not produce ID-reference lookups in the accessibility tree.
  return getNodeByIdRefIndex(container as Element).get(idRef) ?? null;
}
