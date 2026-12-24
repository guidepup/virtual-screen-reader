import {
  getNodeByIdRef,
  invalidateNodeByIdRefIndex,
} from "./getNodeByIdRef";
import { AccessibleAttributeToLabelMap } from "./getNodeAccessibilityData/getAccessibleAttributeLabels/index";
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
  parentAccessibilityNodeTree: AccessibilityNodeTree | null;
  parent: Node | null;
  parentDialog: HTMLElement | null;
  role: string;
  spokenRole: string;
}

export interface AccessibilityNodeTree
  extends Omit<
    AccessibilityNode,
    "accessibleAttributeLabels" | "accessibleAttributeToLabelMap"
  > {
  children: AccessibilityNodeTree[];
}

interface AccessibilityContext {
  alternateReadingOrderMap: Map<Node, Set<Node>>;
  container: Node;
  ownedNodes: Set<Node>;
  visitedNodes: Set<Node>;
}

function addAlternateReadingOrderNodes(
  node: Element,
  alternateReadingOrderMap: Map<Node, Set<Node>>,
  container: Element
) {
  const idRefs = getIdRefsByAttribute({
    attributeName: "aria-flowto",
    node,
  });

  idRefs.forEach((idRef) => {
    const childNode = getNodeByIdRef({ container, idRef });

    if (!childNode) {
      return;
    }

    const currentParentNodes =
      alternateReadingOrderMap.get(childNode) ?? new Set<Node>();

    currentParentNodes.add(node);

    alternateReadingOrderMap.set(childNode, currentParentNodes);
  });
}

function mapAlternateReadingOrder(node: Node) {
  const alternateReadingOrderMap = new Map<Node, Set<Node>>();

  if (!isElement(node)) {
    return alternateReadingOrderMap;
  }

  node
    .querySelectorAll("[aria-flowto]")
    .forEach((parentNode) =>
      addAlternateReadingOrderNodes(parentNode, alternateReadingOrderMap, node)
    );

  return alternateReadingOrderMap;
}

function addOwnedNodes(
  node: Element,
  ownedNodes: Set<Node>,
  container: Element
) {
  const idRefs = getIdRefsByAttribute({
    attributeName: "aria-owns",
    node,
  });

  idRefs.forEach((idRef) => {
    const ownedNode = getNodeByIdRef({ container, idRef });

    if (!!ownedNode && !ownedNodes.has(ownedNode)) {
      ownedNodes.add(ownedNode);
    }
  });
}

function getAllOwnedNodes(node: Node) {
  const ownedNodes = new Set<Node>();

  if (!isElement(node)) {
    return ownedNodes;
  }

  node
    .querySelectorAll("[aria-owns]")
    .forEach((owningNode) => addOwnedNodes(owningNode, ownedNodes, node));

  return ownedNodes;
}

function getOwnedNodes(node: Node, container: Node) {
  const ownedNodes = new Set<Node>();

  if (!isElement(node) || !isElement(container)) {
    return ownedNodes;
  }

  addOwnedNodes(node, ownedNodes, container);

  return ownedNodes;
}

interface PendingTreeNode {
  node: Node;
  tree: AccessibilityNodeTree;
  parent: AccessibilityNodeTree | null;
  isExplicitPresentational: boolean;
  exit: boolean;
}

function growTree(
  node: Node,
  tree: Omit<
    AccessibilityNodeTree,
    "accessibleAttributeLabels" | "accessibleAttributeToLabelMap"
  >,
  context: AccessibilityContext
): AccessibilityNodeTree {
  const rootTree = tree as AccessibilityNodeTree;
  const stack: PendingTreeNode[] = [
    {
      node,
      tree: rootTree,
      parent: null,
      isExplicitPresentational: false,
      exit: false,
    },
  ];

  while (stack.length) {
    const frame = stack.pop()!;

    if (frame.exit) {
      if (!frame.parent) {
        continue;
      }

      if (frame.isExplicitPresentational) {
        frame.tree.children.forEach((child) => frame.parent!.children.push(child));
      } else {
        frame.parent.children.push(frame.tree);
      }

      continue;
    }

    if (context.visitedNodes.has(frame.node)) {
      if (frame.parent && !frame.isExplicitPresentational) {
        frame.parent.children.push(frame.tree);
      }

      continue;
    }

    context.visitedNodes.add(frame.node);

    const parentDialog = isDialogRole(frame.tree.role)
      ? (frame.tree.node as HTMLElement)
      : frame.tree.parentDialog;

    if (parentDialog) {
      frame.tree.parentDialog = parentDialog;
    }

    const childNodes: Node[] = [];

    frame.node.childNodes.forEach((childNode) => {
      if (
        !isHiddenFromAccessibilityTree(childNode) &&
        !context.ownedNodes.has(childNode)
      ) {
        childNodes.push(childNode);
      }
    });

    getOwnedNodes(frame.node, context.container).forEach((childNode) => {
      if (!isHiddenFromAccessibilityTree(childNode)) {
        childNodes.push(childNode);
      }
    });

    const pendingChildren: PendingTreeNode[] = [];

    childNodes.forEach((childNode) => {
      const alternateReadingOrderParents =
        context.alternateReadingOrderMap.get(childNode)
          ? Array.from(context.alternateReadingOrderMap.get(childNode)!)
          : [];

      const {
        accessibleDescription,
        accessibleName,
        accessibleValue,
        allowedAccessibilityChildRoles,
        childrenPresentational,
        isExplicitPresentational,
        isInert,
        role,
        spokenRole,
      } = getNodeAccessibilityData({
        allowedAccessibilityRoles: frame.tree.allowedAccessibilityChildRoles,
        inheritedImplicitInert: frame.tree.isInert,
        inheritedImplicitPresentational: frame.tree.childrenPresentational,
        node: childNode,
      });

      pendingChildren.push({
        node: childNode,
        tree: {
          accessibleDescription,
          accessibleName,
          accessibleValue,
          allowedAccessibilityChildRoles,
          alternateReadingOrderParents,
          children: [],
          childrenPresentational,
          isInert,
          node: childNode,
          parentAccessibilityNodeTree: null,
          parent: frame.node,
          parentDialog,
          role,
          spokenRole,
        },
        parent: frame.tree,
        isExplicitPresentational,
        exit: false,
      });
    });

    stack.push({
      node: frame.node,
      tree: frame.tree,
      parent: frame.parent,
      isExplicitPresentational: frame.isExplicitPresentational,
      exit: true,
    });

    for (let index = pendingChildren.length - 1; index >= 0; index--) {
      stack.push(pendingChildren[index]);
    }
  }

  return rootTree;
}

export function createAccessibilityTree(
  node: Node | null
): AccessibilityNodeTree | null {
  if (isHiddenFromAccessibilityTree(node)) {
    return null;
  }

  invalidateNodeByIdRefIndex(node);

  const alternateReadingOrderMap = mapAlternateReadingOrder(node);
  const ownedNodes = getAllOwnedNodes(node);
  const visitedNodes = new Set<Node>();

  const {
    accessibleDescription,
    accessibleName,
    accessibleValue,
    allowedAccessibilityChildRoles,
    childrenPresentational,
    isInert,
    role,
    spokenRole,
  } = getNodeAccessibilityData({
    allowedAccessibilityRoles: [],
    node,
    inheritedImplicitPresentational: false,
    inheritedImplicitInert: false,
  });

  const tree = growTree(
    node,
    {
      accessibleDescription,
      accessibleName,
      accessibleValue,
      allowedAccessibilityChildRoles,
      alternateReadingOrderParents: [],
      children: [],
      childrenPresentational,
      isInert,
      node,
      parentAccessibilityNodeTree: null,
      parent: null,
      parentDialog: null,
      role,
      spokenRole,
    },
    {
      alternateReadingOrderMap,
      container: node,
      ownedNodes,
      visitedNodes,
    }
  );

  return tree;
}
