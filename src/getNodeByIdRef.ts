import { isElement } from "./isElement";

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
}: {
  container: Node;
  idRef: string;
}) {
  if (!isElement(container) || !idRef) {
    return null;
  }

  return getNodeByIdRefIndex(container).get(idRef) ?? null;
}
