import {
  getNodeByIdRef,
  invalidateNodeByIdRefIndex,
} from "./getNodeByIdRef";
import { getIdRefsByAttribute } from "./getIdRefsByAttribute";
import { getNodeAccessibilityData } from "./getNodeAccessibilityData/index";
import { isDialogRole } from "./isDialogRole";
import { isElement } from "./isElement";
import { isHiddenFromAccessibilityTree } from "./isHiddenFromAccessibilityTree";
import type { AccessibleAttributeToLabelMap } from "./getNodeAccessibilityData/getAccessibleAttributeLabels/index";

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
  childIndices: number[];
}

export interface AccessibilityArena {
  nodes: AccessibilityArenaNode[];
  rootIndex: number;
}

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
  const ownedNodes = new Set<Node>();
  if (isElement(node) && isElement(container)) addOwnedNodes(node, ownedNodes, container);
  return ownedNodes;
}

interface PendingNode {
  index: number;
  parentIndex: number;
  isExplicitPresentational: boolean;
  exit: boolean;
}

function growArena(root: AccessibilityArenaNode, context: AccessibilityContext): AccessibilityArena {
  const nodes = [root];
  const stack: PendingNode[] = [{
    index: 0,
    parentIndex: -1,
    isExplicitPresentational: false,
    exit: false,
  }];

  while (stack.length) {
    const frame = stack.pop()!;
    const current = nodes[frame.index];

    if (frame.exit) {
      if (frame.parentIndex !== -1) {
        const parent = nodes[frame.parentIndex];
        if (frame.isExplicitPresentational) {
          const children = current.childIndices;
          for (let i = 0; i < children.length; i++) parent.childIndices.push(children[i]);
        } else {
          parent.childIndices.push(frame.index);
        }
      }
      continue;
    }

    if (context.visitedNodes.has(current.node)) {
      if (frame.parentIndex !== -1 && !frame.isExplicitPresentational) {
        nodes[frame.parentIndex].childIndices.push(frame.index);
      }
      continue;
    }
    context.visitedNodes.add(current.node);

    const parentDialog = isDialogRole(current.role)
      ? current.node as HTMLElement
      : current.parentDialog;
    if (parentDialog) current.parentDialog = parentDialog;

    const childNodes: Node[] = [];
    current.node.childNodes.forEach((child) => {
      if (!isHiddenFromAccessibilityTree(child) && !context.ownedNodes.has(child)) childNodes.push(child);
    });
    getOwnedNodes(current.node, context.container).forEach((child) => {
      if (!isHiddenFromAccessibilityTree(child)) childNodes.push(child);
    });

    const pending: PendingNode[] = [];
    for (let i = 0; i < childNodes.length; i++) {
      const childNode = childNodes[i];
      const data = getNodeAccessibilityData({
        allowedAccessibilityRoles: current.allowedAccessibilityChildRoles,
        inheritedImplicitInert: current.isInert,
        inheritedImplicitPresentational: current.childrenPresentational,
        node: childNode,
      });
      const index = nodes.length;
      nodes.push({
        accessibleDescription: data.accessibleDescription,
        accessibleName: data.accessibleName,
        accessibleValue: data.accessibleValue,
        allowedAccessibilityChildRoles: data.allowedAccessibilityChildRoles,
        alternateReadingOrderParents: Array.from(context.alternateReadingOrderMap.get(childNode) ?? []),
        childrenPresentational: data.childrenPresentational,
        isInert: data.isInert,
        node: childNode,
        parent: current.node,
        parentDialog,
        role: data.role,
        spokenRole: data.spokenRole,
        parentIndex: frame.index,
        childIndices: [],
      });
      pending.push({
        index,
        parentIndex: frame.index,
        isExplicitPresentational: data.isExplicitPresentational,
        exit: false,
      });
    }

    stack.push({ ...frame, exit: true });
    for (let i = pending.length - 1; i >= 0; i--) stack.push(pending[i]);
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
  const root: AccessibilityArenaNode = {
    accessibleDescription: data.accessibleDescription,
    accessibleName: data.accessibleName,
    accessibleValue: data.accessibleValue,
    allowedAccessibilityChildRoles: data.allowedAccessibilityChildRoles,
    alternateReadingOrderParents: [],
    childrenPresentational: data.childrenPresentational,
    isInert: data.isInert,
    node,
    parent: null,
    parentDialog: null,
    role: data.role,
    spokenRole: data.spokenRole,
    parentIndex: -1,
    childIndices: [],
  };
  return growArena(root, {
    alternateReadingOrderMap,
    container: node,
    ownedNodes,
    visitedNodes: new Set<Node>(),
  });
}
