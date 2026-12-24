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
  childStart: number;
  childCount: number;
}

export interface AccessibilityArena {
  nodes: AccessibilityArenaNode[];
  childIndices: number[];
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
  parent: PendingNode | null;
  parentIndex: number;
  isExplicitPresentational: boolean;
  exit: boolean;
  childIndices?: number[];
}

function growArena(root: AccessibilityArenaNode, context: AccessibilityContext): AccessibilityArena {
  const nodes = [root];
  const childIndices: number[] = [];
  const rootFrame: PendingNode = {
    index: 0,
    parent: null,
    parentIndex: -1,
    isExplicitPresentational: false,
    exit: false,
  };
  const stack: PendingNode[] = [rootFrame];

  while (stack.length) {
    const frame = stack.pop()!;
    const current = nodes[frame.index];

    if (frame.exit) {
      const children = frame.childIndices!;
      if (frame.isExplicitPresentational) {
        current.childStart = 0;
        current.childCount = 0;
        if (frame.parent) {
          const parentChildren = frame.parent.childIndices!;
          for (let i = 0; i < children.length; i++) {
            const childIndex = children[i];
            nodes[childIndex].parentIndex = frame.parent.index;
            parentChildren.push(childIndex);
          }
        }
      } else {
        current.childStart = childIndices.length;
        current.childCount = children.length;
        for (let i = 0; i < children.length; i++) childIndices.push(children[i]);
        if (frame.parent) frame.parent.childIndices!.push(frame.index);
      }
      continue;
    }

    if (context.visitedNodes.has(current.node)) {
      if (frame.parent && !frame.isExplicitPresentational) frame.parent.childIndices!.push(frame.index);
      continue;
    }
    context.visitedNodes.add(current.node);
    frame.childIndices = [];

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
        childStart: 0,
        childCount: 0,
      });
      pending.push({
        index,
        parent: frame,
        parentIndex: frame.index,
        isExplicitPresentational: data.isExplicitPresentational,
        exit: false,
      });
    }

    stack.push({ ...frame, exit: true });
    for (let i = pending.length - 1; i >= 0; i--) stack.push(pending[i]);
  }

  return { nodes, childIndices, rootIndex: 0 };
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
    childStart: 0,
    childCount: 0,
  };
  return growArena(root, {
    alternateReadingOrderMap,
    container: node,
    ownedNodes,
    visitedNodes: new Set<Node>(),
  });
}
