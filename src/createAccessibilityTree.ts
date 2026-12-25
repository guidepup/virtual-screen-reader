import {
  getNodeByIdRef,
  invalidateNodeByIdRefIndex,
} from "./getNodeByIdRef";
import { AccessibleAttributeToLabelMap } from "./getNodeAccessibilityData/getAccessibleAttributeLabels/index";
import { getIdRefsByAttribute } from "./getIdRefsByAttribute";
import { getLocalName } from "./getLocalName";
import { getNodeAccessibilityData } from "./getNodeAccessibilityData/index";
import { isDialogRole } from "./isDialogRole";
import { isElement } from "./isElement";
import { isFeedRole } from "./isFeedRole";
import { isHiddenFromAccessibilityTree } from "./isHiddenFromAccessibilityTree";

export interface AccessibilityNode {
  accessibleAttributeLabels: string[];
  accessibleAttributeToLabelMap: AccessibleAttributeToLabelMap;
  accessibleDescription: string;
  accessibleName: string;
  accessibleValue: string;
  allowedAccessibilityChildRoles: string[];
  alternateReadingOrderParents: Node[];
  busy: boolean;
  childrenPresentational: boolean;
  isInert: boolean;
  node: Node;
  parentAccessibilityNodeTree: AccessibilityNodeTree | null;
  parent: Node | null;
  parentArticle: HTMLElement | null;
  parentDialog: HTMLElement | null;
  parentFeed: HTMLElement | null;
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

function querySelectorAllDeep(root: Node, selector: string): Element[] {
  const results: Element[] = [];

  if (!isElement(root) && root.nodeType !== 9 && root.nodeType !== 11) {
    return results;
  }

  const container = root as Element | Document | DocumentFragment;

  if (typeof container.querySelectorAll === "function") {
    results.push(...Array.from(container.querySelectorAll(selector)));

    const allDescendants = container.querySelectorAll("*");

    for (const el of allDescendants) {
      if (el.shadowRoot) {
        results.push(...querySelectorAllDeep(el.shadowRoot, selector));
      }
    }
  }

  if (isElement(container) && container.shadowRoot) {
    results.push(...querySelectorAllDeep(container.shadowRoot, selector));
  }

  return Array.from(new Set(results));
}

function addAlternateReadingOrderNodes(
  node: Element,
  alternateReadingOrderMap: Map<Node, Set<Node>>,
  container: Node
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
  container: Node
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

  querySelectorAllDeep(node, "[aria-flowto], [aria-owns]").forEach(
    (element) => {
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
    }
  );

  return { alternateReadingOrderMap, ownedNodes };
}

function getOwnedNodes(node: Node, container: Node) {
  const ownedNodes = new Set<Node>();

  if (!isElement(node)) {
    return ownedNodes;
  }

  addOwnedNodes(node, ownedNodes, container);

  return ownedNodes;
}

function getChildNodes(node: Node): Node[] {
  if (isElement(node)) {
    if (node.shadowRoot) {
      return Array.from(node.shadowRoot.childNodes);
    }

    if (getLocalName(node) === "slot") {
      const slot = node as HTMLSlotElement;

      if (typeof slot.assignedNodes === "function") {
        const assignedNodes = slot.assignedNodes({ flatten: true });

        if (assignedNodes.length > 0 || !node.childNodes.length) {
          return assignedNodes;
        }
      }

      return Array.from(node.childNodes);
    }
  }

  return Array.from(node.childNodes);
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

    const parentFeed =
      isFeedRole(frame.tree.role) && isElement(frame.tree.node)
        ? (frame.tree.node as HTMLElement)
        : frame.tree.parentFeed;

    let parentArticle: HTMLElement | null = null;

    if (parentFeed) {
      frame.tree.parentFeed = parentFeed;

      parentArticle =
        frame.tree.role === "article" && isElement(frame.tree.node)
          ? (frame.tree.node as HTMLElement)
          : frame.tree.parentArticle;

      if (parentArticle) {
        frame.tree.parentArticle = parentArticle;
      }
    }

    const childNodes: Node[] = [];

    getChildNodes(frame.node).forEach((childNode) => {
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
        busy,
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
          busy,
          children: [],
          childrenPresentational,
          isInert,
          node: childNode,
          parentAccessibilityNodeTree: null,
          parent: frame.node,
          parentArticle,
          parentDialog,
          parentFeed,
          role,
          spokenRole,
        },
        parent: frame.tree,
        isExplicitPresentational:
          isExplicitPresentational ||
          (isElement(childNode) && getLocalName(childNode) === "slot"),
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

  const { alternateReadingOrderMap, ownedNodes } = getTreeRelationships(node);
  const visitedNodes = new Set<Node>();

  const {
    accessibleDescription,
    accessibleName,
    accessibleValue,
    allowedAccessibilityChildRoles,
    busy,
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
      busy,
      children: [],
      childrenPresentational,
      isInert,
      node,
      parentAccessibilityNodeTree: null,
      parent: null,
      parentArticle: null,
      parentDialog: null,
      parentFeed: null,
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
