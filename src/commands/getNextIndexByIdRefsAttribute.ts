import { getElementNode } from "./getElementNode";
import { getIdRefsByAttribute } from "../getIdRefsByAttribute";
import { getNodeByIdRef } from "../getNodeByIdRef";
import { isElement } from "../isElement";
import { VirtualCommandArgs } from "./types";

export interface GetNextIndexByIdRefsAttributeArgs extends VirtualCommandArgs {
  attributeName: string;
  index?: number;
}

export function getNextIndexByIdRefsAttribute({
  attributeName,
  index = 0,
  container,
  currentIndex,
  tree,
  treeIndex,
}: GetNextIndexByIdRefsAttributeArgs) {
  if (!isElement(container)) {
    return;
  }

  // Degree of trust that this isn't called with a current index that can't
  // actually index the tree.

  const currentAccessibilityNode = tree.at(currentIndex)!;
  const currentNode = getElementNode(currentAccessibilityNode);

  const idRefs = getIdRefsByAttribute({
    attributeName,
    node: currentNode,
  });

  const idRef = idRefs[index];
  const targetNode = getNodeByIdRef({ container, idRef, node: currentNode });

  if (!targetNode) {
    return;
  }

  const nodeIndex =
    treeIndex?.getIndexByNode(targetNode) ??
    tree.findIndex(({ node }) => node === targetNode);

  if (nodeIndex !== -1) {
    return nodeIndex;
  }

  const nodeIndexByParent =
    treeIndex?.getIndexByParent(targetNode) ??
    tree.findIndex(({ parent }) => parent === targetNode);

  if (nodeIndexByParent !== -1) {
    return nodeIndexByParent;
  }

  return;
}
