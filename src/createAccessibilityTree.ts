import {
  getNodeByIdRef,
  invalidateNodeByIdRefIndex,
} from "./getNodeByIdRef";
import type { AccessibleAttributeToLabelMap } from "./getNodeAccessibilityData/getAccessibleAttributeLabels/index";
import { getIdRefsByAttribute } from "./getIdRefsByAttribute";
import { getNodeAccessibilityData } from "./getNodeAccessibilityData/index";
import { isDialogRole } from "./isDialogRole";
import { isElement } from "./isElement";
import { isHiddenFromAccessibilityTree } from "./isHiddenFromAccessibilityTree";

export interface AccessibilityNode {
  accessibleAttributeLabels: string[];
  accessibleAttributeToLabelMap: AccessibleAttributeToLabelMap;
  accessibleDescription: string;
  accessibleName: string;
  accessibleValue: string;
  allowedAccessibilityChildRoles: string[];
  alternateReadingOrderParents: Node[];
  childrenPresentational: boolean;
  isInert: boolean;
  node: Node;
  parentAccessibilityNodeTree: null;
  parent: Node | null;
  parentDialog: HTMLElement | null;
  role: string;
  spokenRole: string;
}

export interface AccessibilityArenaNode extends Omit<
  AccessibilityNode,
  "accessibleAttributeLabels" | "accessibleAttributeToLabelMap" | "parentAccessibilityNodeTree"
> {
  parentIndex: number;
  firstChildIndex: number;
  lastChildIndex: number;
  previousSiblingIndex: number;
  nextSiblingIndex: number;
  childCount: number;
}

export interface AccessibilityArena {
  nodes: AccessibilityArenaNode[];
  rootIndex: number;
}

const EMPTY_NODE_ARRAY: Node[] = [];

interface AccessibilityContext {
  alternateReadingOrderMap: Map<Node, Set<Node>>;
  container: Node;
  ownedNodes: Set<Node>;
  visitedNodes: Set<Node>;
}

function addAlternateReadingOrderNodes(node: Element, map: Map<Node, Set<Node>>, container: Element) {
  getIdRefsByAttribute({ attributeName: "aria-flowto", node }).forEach((idRef) => {
    const childNode = getNodeByIdRef({ container, idRef });
    if (!childNode) return;
    const parents = map.get(childNode) ?? new Set<Node>();
    parents.add(node);
    map.set(childNode, parents);
  });
}

function addOwnedNodes(node: Element, ownedNodes: Set<Node>, container: Element) {
  getIdRefsByAttribute({ attributeName: "aria-owns", node }).forEach((idRef) => {
    const ownedNode = getNodeByIdRef({ container, idRef });
    if (ownedNode && !ownedNodes.has(ownedNode)) ownedNodes.add(ownedNode);
  });
}

function getTreeRelationships(node: Node) {
  const alternateReadingOrderMap = new Map<Node, Set<Node>>();
  const ownedNodes = new Set<Node>();
  if (!isElement(node)) return { alternateReadingOrderMap, ownedNodes };
  node.querySelectorAll("[aria-flowto], [aria-owns]").forEach((element) => {
    if (element.hasAttribute("aria-flowto")) addAlternateReadingOrderNodes(element, alternateReadingOrderMap, node);
    if (element.hasAttribute("aria-owns")) addOwnedNodes(element, ownedNodes, node);
  });
  return { alternateReadingOrderMap, ownedNodes };
}

function getOwnedNodes(node: Node, container: Node) {
  if (!isElement(node) || !isElement(container) || !node.hasAttribute("aria-owns")) {
    return null;
  }
  const ownedNodes = new Set<Node>();
  addOwnedNodes(node, ownedNodes, container);
  return ownedNodes;
}

interface PendingNode {
  index: number;
  parent: PendingNode | null;
  isExplicitPresentational: boolean;
  exit: boolean;
}

function appendChild(nodes: AccessibilityArenaNode[], parentIndex: number, childIndex: number) {
  const parent = nodes[parentIndex];
  const child = nodes[childIndex];
  child.previousSiblingIndex = parent.lastChildIndex;
  if (parent.lastChildIndex === -1) {
    parent.firstChildIndex = childIndex;
  } else {
    nodes[parent.lastChildIndex].nextSiblingIndex = childIndex;
  }
  parent.lastChildIndex = childIndex;
  parent.childCount++;
}

function getAccessibilityParentIndex(frame: PendingNode): number {
  let parent: PendingNode | null = frame;
  while (parent?.isExplicitPresentational) parent = parent.parent;
  return parent?.index ?? -1;
}

function promoteChildren(nodes: AccessibilityArenaNode[], parentIndex: number, presentationalIndex: number) {
  const parent = nodes[parentIndex];
  const presentational = nodes[presentationalIndex];
  if (presentational.firstChildIndex === -1) return;
  const firstChildIndex = presentational.firstChildIndex;
  const lastChildIndex = presentational.lastChildIndex;
  nodes[firstChildIndex].previousSiblingIndex = parent.lastChildIndex;
  if (parent.lastChildIndex === -1) {
    parent.firstChildIndex = firstChildIndex;
  } else {
    nodes[parent.lastChildIndex].nextSiblingIndex = firstChildIndex;
  }
  parent.lastChildIndex = lastChildIndex;
  parent.childCount += presentational.childCount;
  presentational.firstChildIndex = -1;
  presentational.lastChildIndex = -1;
  presentational.childCount = 0;
}

function createArenaNode(
  node: Node,
  parent: Node | null,
  parentDialog: HTMLElement | null,
  parentIndex: number,
  alternateReadingOrderParents: Node[],
  data: ReturnType<typeof getNodeAccessibilityData>
): AccessibilityArenaNode {
  return {
    accessibleDescription: data.accessibleDescription,
    accessibleName: data.accessibleName,
    accessibleValue: data.accessibleValue,
    allowedAccessibilityChildRoles: data.allowedAccessibilityChildRoles,
    alternateReadingOrderParents,
    childrenPresentational: data.childrenPresentational,
    isInert: data.isInert,
    node,
    parent,
    parentDialog,
    role: data.role,
    spokenRole: data.spokenRole,
    parentIndex,
    firstChildIndex: -1,
    lastChildIndex: -1,
    previousSiblingIndex: -1,
    nextSiblingIndex: -1,
    childCount: 0,
  };
}

function growArena(root: AccessibilityArenaNode, context: AccessibilityContext): AccessibilityArena {
  const nodes = [root];
  const stack: PendingNode[] = [{
    index: 0,
    parent: null,
    isExplicitPresentational: false,
    exit: false,
  }];

  while (stack.length) {
    const frame = stack.pop()!;
    const current = nodes[frame.index];

    if (frame.exit) {
      if (frame.isExplicitPresentational) {
        if (frame.parent) promoteChildren(nodes, frame.parent.index, frame.index);
      } else if (frame.parent) {
        appendChild(nodes, frame.parent.index, frame.index);
      }
      continue;
    }

    if (context.visitedNodes.has(current.node)) {
      if (frame.parent && !frame.isExplicitPresentational) {
        appendChild(nodes, frame.parent.index, frame.index);
      }
      continue;
    }
    context.visitedNodes.add(current.node);

    const parentDialog = isDialogRole(current.role)
      ? current.node as HTMLElement
      : current.parentDialog;
    if (parentDialog) current.parentDialog = parentDialog;

    stack.push({ ...frame, exit: true });

    const ownedNodes = getOwnedNodes(current.node, context.container);
    if (ownedNodes) {
      const owned = Array.from(ownedNodes);
      for (let i = owned.length - 1; i >= 0; i--) {
        const childNode = owned[i];
        if (isHiddenFromAccessibilityTree(childNode)) continue;
        const data = getNodeAccessibilityData({
          allowedAccessibilityRoles: current.allowedAccessibilityChildRoles,
          inheritedImplicitInert: current.isInert,
          inheritedImplicitPresentational: current.childrenPresentational,
          node: childNode,
        });
        const index = nodes.length;
        nodes.push(createArenaNode(
          childNode,
          current.node,
          parentDialog,
          getAccessibilityParentIndex(frame),
          context.alternateReadingOrderMap.has(childNode)
            ? Array.from(context.alternateReadingOrderMap.get(childNode)!)
            : EMPTY_NODE_ARRAY,
          data
        ));
        stack.push({
          index,
          parent: frame,
          isExplicitPresentational: data.isExplicitPresentational,
          exit: false,
        });
      }
    }

    const childNodes = current.node.childNodes;
    for (let i = childNodes.length - 1; i >= 0; i--) {
      const childNode = childNodes[i];
      if (isHiddenFromAccessibilityTree(childNode) || context.ownedNodes.has(childNode)) continue;
      const data = getNodeAccessibilityData({
        allowedAccessibilityRoles: current.allowedAccessibilityChildRoles,
        inheritedImplicitInert: current.isInert,
        inheritedImplicitPresentational: current.childrenPresentational,
        node: childNode,
      });
      const index = nodes.length;
      nodes.push(createArenaNode(
        childNode,
        current.node,
        parentDialog,
        getAccessibilityParentIndex(frame),
        Array.from(context.alternateReadingOrderMap.get(childNode) ?? []),
        data
      ));
      stack.push({
        index,
        parent: frame,
        isExplicitPresentational: data.isExplicitPresentational,
        exit: false,
      });
    }
  }

  return { nodes, rootIndex: 0 };
}

export function createAccessibilityTree(node: Node | null): AccessibilityArena | null {
  if (isHiddenFromAccessibilityTree(node)) return null;
  invalidateNodeByIdRefIndex(node);
  const { alternateReadingOrderMap, ownedNodes } = getTreeRelationships(node);
  const data = getNodeAccessibilityData({
    allowedAccessibilityRoles: [],
    node,
    inheritedImplicitPresentational: false,
    inheritedImplicitInert: false,
  });
  const root = createArenaNode(node, null, null, -1, [], data);
  return growArena(root, {
    alternateReadingOrderMap,
    container: node,
    ownedNodes,
    visitedNodes: new Set<Node>(),
  });
}
