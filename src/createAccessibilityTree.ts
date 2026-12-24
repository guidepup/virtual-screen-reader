import {
  getNodeByIdRef,
  invalidateNodeByIdRefIndex,
} from "./getNodeByIdRef";
import { AccessibleAttributeToLabelMap } from "./getNodeAccessibilityData/getAccessibleAttributeLabels/index";
import { getIdRefsByAttribute } from "./getIdRefsByAttribute";
import { getNodeAccessibilityData } from "./getNodeAccessibilityData/index";
import { getAccessibleAttributeLabels } from "./getNodeAccessibilityData/getAccessibleAttributeLabels";
import type { HTMLElementWithValue } from "./getNodeAccessibilityData/getAccessibleValue";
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

interface TreeTraversalEvent {
  tree: AccessibilityNodeTree;
  isExplicitPresentational: boolean;
  exit: boolean;
}

interface PendingTreeNode {
  node: Node;
  tree: AccessibilityNodeTree;
  parent: AccessibilityNodeTree | null;
  logicalParent: AccessibilityNodeTree | null;
  isExplicitPresentational: boolean;
  exit: boolean;
}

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
      events?.push({
        tree: frame.tree,
        isExplicitPresentational: frame.isExplicitPresentational,
        exit: true,
      });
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

    events?.push({
      tree: frame.tree,
      isExplicitPresentational: frame.isExplicitPresentational,
      exit: false,
    });

    if (context.visitedNodes.has(frame.node)) {
      if (frame.parent && !frame.isExplicitPresentational) {
        frame.parent.children.push(frame.tree);
      }

      events?.push({
        tree: frame.tree,
        isExplicitPresentational: frame.isExplicitPresentational,
        exit: true,
      });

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
          parentAccessibilityNodeTree: events ? frame.logicalParent : null,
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

interface FlattenedNodeState {
  suppressed: boolean;
  suppressChildren: boolean;
  announced: boolean;
  outputStart: number;
  node: AccessibilityNode;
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
    (node.textContent || `${(node as HTMLElementWithValue).value}`).trim()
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
  const states = new Map<AccessibilityNodeTree, FlattenedNodeState>();

  events.forEach(({ tree, isExplicitPresentational, exit }) => {
    if (isExplicitPresentational) {
      return;
    }

    if (exit) {
      const state = states.get(tree);

      if (
        !state ||
        state.suppressed ||
        !state.announced ||
        flattenedTree.length <= state.outputStart
      ) {
        return;
      }

      const endNode = { ...state.node } as AccessibilityNode & {
        children?: AccessibilityNodeTree[];
      };
      delete endNode.children;
      endNode.spokenRole = endNode.spokenRole
        ? `end of ${endNode.spokenRole}`
        : "end";
      flattenedTree.push(endNode);

      return;
    }

    const parentState = tree.parentAccessibilityNodeTree
      ? states.get(tree.parentAccessibilityNodeTree)
      : undefined;
    const suppressed = parentState?.suppressChildren ?? false;

    if (suppressed) {
      states.set(tree, {
        suppressed: true,
        suppressChildren: true,
        announced: false,
        outputStart: flattenedTree.length,
        node: tree as AccessibilityNode,
      });

      return;
    }

    const { accessibleAttributeLabels, accessibleAttributeToLabelMap } =
      getAccessibleAttributeLabels({
        ...tree,
        container,
      });

    Object.assign(tree, {
      accessibleAttributeLabels,
      accessibleAttributeToLabelMap,
    });

    const node = tree as AccessibilityNode;
    const announced =
      !node.isInert &&
      (!!node.accessibleName ||
        !!node.accessibleDescription ||
        node.accessibleAttributeLabels.length > 0 ||
        !!node.spokenRole);

    if (announced) {
      flattenedTree.push(node);
    }

    states.set(tree, {
      suppressed: false,
      suppressChildren: shouldIgnoreChildren(tree),
      announced,
      outputStart: flattenedTree.length,
      node,
    });
  });

  events.forEach(({ tree, exit }) => {
    if (exit) {
      return;
    }

    delete (
      tree as AccessibilityNodeTree & { children?: AccessibilityNodeTree[] }
    ).children;
    tree.parentAccessibilityNodeTree = null;
  });

  return flattenedTree;
}
