import {
  getNodeByIdRef,
  invalidateNodeByIdRefIndex,
} from "./getNodeByIdRef";
import { AccessibleAttributeToLabelMap } from "./getNodeAccessibilityData/getAccessibleAttributeLabels/index";
import { getAccessibleAttributeLabels } from "./getNodeAccessibilityData/getAccessibleAttributeLabels";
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
  flattenSuppressed: boolean;
  flattenSuppressChildren: boolean;
  flattenAnnounced: boolean;
  flattenOutputStart: number;
  flattenNode: AccessibilityNode | null;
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

    if (ownedNode && !ownedNodes.has(ownedNode)) {
      ownedNodes.add(ownedNode);
    }
  });
}

function getTreeRelationships(node: Node) {
  const alternateReadingOrderMap = new Map<Node, Set<Node>>();
  const ownedNodes = new Set<Node>();

  if (!isElement(node)) {
    return { alternateReadingOrderMap, ownedNodes };
  }

  node
    .querySelectorAll("[aria-flowto], [aria-owns]")
    .forEach((element) => {
      if (element.hasAttribute("aria-flowto")) {
        addAlternateReadingOrderNodes(
          element,
          alternateReadingOrderMap,
          node
        );
      }

      if (element.hasAttribute("aria-owns")) {
        addOwnedNodes(element, ownedNodes, node);
      }
    });

  return { alternateReadingOrderMap, ownedNodes };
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
  logicalParent: AccessibilityNodeTree | null;
  isExplicitPresentational: boolean;
  exit: boolean;
}

type TreeTraversalEvent = PendingTreeNode;

function growTree(
  node: Node,
  tree: Omit<
    AccessibilityNodeTree,
    "accessibleAttributeLabels" | "accessibleAttributeToLabelMap"
  >,
  context: AccessibilityContext,
  events?: TreeTraversalEvent[]
): AccessibilityNodeTree {
  const rootTree = tree as AccessibilityNodeTree;
  const stack: PendingTreeNode[] = [
    {
      node,
      tree: rootTree,
      parent: null,
      logicalParent: null,
      isExplicitPresentational: false,
      exit: false,
    },
  ];

  while (stack.length) {
    const frame = stack.pop()!;

    if (frame.exit) {
      events?.push(frame);
      const parent = frame.parent;

      if (!parent) {
        continue;
      }

      if (frame.isExplicitPresentational) {
        frame.tree.children.forEach((child) => parent.children.push(child));
      } else {
        parent.children.push(frame.tree);
      }

      continue;
    }

    events?.push(frame);

    if (context.visitedNodes.has(frame.node)) {
      if (frame.parent && !frame.isExplicitPresentational) {
        frame.parent.children.push(frame.tree);
      }

      events?.push({ ...frame, exit: true });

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
          flattenSuppressed: false,
          flattenSuppressChildren: false,
          flattenAnnounced: false,
          flattenOutputStart: 0,
          flattenNode: null,
          childrenPresentational,
          isInert,
          node: childNode,
          parentAccessibilityNodeTree: events
            ? frame.isExplicitPresentational
              ? frame.logicalParent
              : frame.tree
            : null,
          parent: frame.node,
          parentDialog,
          role,
          spokenRole,
        },
        parent: frame.tree,
        logicalParent: frame.isExplicitPresentational
          ? frame.logicalParent
          : frame.tree,
        isExplicitPresentational,
        exit: false,
      });
    });

    stack.push({ ...frame, exit: true });

    for (let index = pendingChildren.length - 1; index >= 0; index--) {
      stack.push(pendingChildren[index]);
    }
  }

  return rootTree;
}

function createAccessibilityTreeInternal(
  node: Node | null,
  events?: TreeTraversalEvent[]
): AccessibilityNodeTree | null {
  if (isHiddenFromAccessibilityTree(node)) {
    return null;
  }

  invalidateNodeByIdRefIndex(node);

  const { alternateReadingOrderMap, ownedNodes } = getTreeRelationships(node);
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

  return growTree(
    node,
    {
      accessibleDescription,
      accessibleName,
      accessibleValue,
      allowedAccessibilityChildRoles,
      alternateReadingOrderParents: [],
      children: [],
      flattenSuppressed: false,
      flattenSuppressChildren: false,
      flattenAnnounced: false,
      flattenOutputStart: 0,
      flattenNode: null,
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
    },
    events
  );
}

export function createAccessibilityTree(
  node: Node | null
): AccessibilityNodeTree | null {
  return createAccessibilityTreeInternal(node);
}

function shouldIgnoreChildren(tree: AccessibilityNodeTree) {
  const { accessibleName, children, node } = tree;

  if (!accessibleName || children.length > 1) {
    return false;
  }

  if (children.every((child) => child.node.nodeType !== 3)) {
    return false;
  }

  return (
    accessibleName ===
    (node.textContent || `${(node as Node & { value?: string }).value}`).trim()
  );
}

export function createFlattenedAccessibilityTree(
  container: Node | null
): AccessibilityNode[] {
  const events: TreeTraversalEvent[] = [];
  const tree = createAccessibilityTreeInternal(container, events);

  if (!tree || !container) {
    return [];
  }

  const flattenedTree: AccessibilityNode[] = [];
  events.forEach(({ tree, isExplicitPresentational, exit }) => {
    if (isExplicitPresentational) {
      return;
    }

    if (exit) {
      if (
        tree.flattenSuppressed ||
        !tree.flattenAnnounced ||
        flattenedTree.length <= tree.flattenOutputStart ||
        !tree.flattenNode
      ) {
        return;
      }

      const endNode = {
        ...tree.flattenNode,
        spokenRole: tree.flattenNode.spokenRole
          ? `end of ${tree.flattenNode.spokenRole}`
          : "end",
      };
      flattenedTree.push(endNode);

      return;
    }

    const parent = tree.parentAccessibilityNodeTree;
    const suppressed = parent?.flattenSuppressChildren ?? false;

    if (suppressed) {
      tree.flattenSuppressed = true;
      tree.flattenSuppressChildren = true;
      tree.flattenAnnounced = false;
      tree.flattenOutputStart = flattenedTree.length;

      return;
    }

    const { accessibleAttributeLabels, accessibleAttributeToLabelMap } =
      getAccessibleAttributeLabels({
        ...tree,
        container,
      });

    const node: AccessibilityNode = {
      accessibleDescription: tree.accessibleDescription,
      accessibleName: tree.accessibleName,
      accessibleValue: tree.accessibleValue,
      allowedAccessibilityChildRoles: tree.allowedAccessibilityChildRoles,
      alternateReadingOrderParents: tree.alternateReadingOrderParents,
      childrenPresentational: tree.childrenPresentational,
      isInert: tree.isInert,
      node: tree.node,
      parentAccessibilityNodeTree: null,
      parent: tree.parent,
      parentDialog: tree.parentDialog,
      role: tree.role,
      spokenRole: tree.spokenRole,
      accessibleAttributeLabels,
      accessibleAttributeToLabelMap,
    };
    const announced =
      !node.isInert &&
      (!!node.accessibleName ||
        !!node.accessibleDescription ||
        node.accessibleAttributeLabels.length > 0 ||
        !!node.spokenRole);

    if (announced) {
      flattenedTree.push(node);
    }

    tree.flattenSuppressed = false;
    tree.flattenSuppressChildren = shouldIgnoreChildren(tree);
    tree.flattenAnnounced = announced;
    tree.flattenOutputStart = flattenedTree.length;
    tree.flattenNode = node;
  });

  return flattenedTree;
}
