import { isElement } from "./isElement";

type Container = Element | Document | DocumentFragment;

const nodeByIdRefIndex = new WeakMap<Container, Map<string, Element>>();

function isContainer(node: Node): node is Container {
  return (
    isElement(node) ||
    node.nodeType === 9 || // DOCUMENT_NODE
    node.nodeType === 11 // DOCUMENT_FRAGMENT_NODE
  );
}

function collectNodesById(root: Container, index: Map<string, Element>) {
  const shadowRoots: ShadowRoot[] = [];

  root.querySelectorAll("*").forEach((element) => {
    if (element.id && !index.has(element.id)) {
      index.set(element.id, element);
    }

    if (element.shadowRoot) {
      shadowRoots.push(element.shadowRoot);
    }
  });

  if (isElement(root) && root.id && !index.has(root.id)) {
    index.set(root.id, root);
  }

  if (isElement(root) && root.shadowRoot) {
    collectNodesById(root.shadowRoot, index);
  }

  shadowRoots.forEach((shadowRoot) => {
    collectNodesById(shadowRoot, index);
  });
}

function getNodeByIdRefIndex(container: Container) {
  const cachedIndex = nodeByIdRefIndex.get(container);

  if (cachedIndex) {
    return cachedIndex;
  }

  const index = new Map<string, Element>();

  collectNodesById(container, index);
  nodeByIdRefIndex.set(container, index);

  return index;
}

export function invalidateNodeByIdRefIndex(container: Node) {
  if (isContainer(container)) {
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
  if (!isContainer(container) || !idRef) {
    return null;
  }

  return getNodeByIdRefIndex(container).get(idRef) ?? null;
}
