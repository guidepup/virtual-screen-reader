import {
  getIframeDocument,
  getVisibleIframeBody,
  isIframeDocumentInert,
} from "./iframe";
import { getNodeByIdRef, invalidateNodeByIdRefIndex } from "./getNodeByIdRef";
import { AccessibleAttributeToLabelMap } from "./getNodeAccessibilityData/getAccessibleAttributeLabels/index";
import { getIdRefsByAttribute } from "./getIdRefsByAttribute";
import { getLocalName } from "./getLocalName";
import { getNodeAccessibilityData } from "./getNodeAccessibilityData/index";
import { getSlotChildNodes } from "./shadowDom";
import { isDialogRole } from "./isDialogRole";
import { isElement } from "./isElement";
import { isFeedRole } from "./isFeedRole";
import { isHiddenFromAccessibilityTree } from "./isHiddenFromAccessibilityTree";
import { TreeBuildContext } from "./treeBuildContext";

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

export interface AccessibilityNodeTree extends Omit<
  AccessibilityNode,
  "accessibleAttributeLabels" | "accessibleAttributeToLabelMap"
> {
  children: AccessibilityNodeTree[];
}

interface AccessibilityContext {
  alternateReadingOrderMap: Map<Node, Set<Node>>;
  buildContext: TreeBuildContext;
  container: Node;
  onIframe?: (iframe: HTMLIFrameElement) => void;
  onShadowRoot?: (shadowRoot: ShadowRoot) => void;
  ownedNodes: Set<Node>;
  visitedNodes: Set<Node>;
}

function addAlternateReadingOrderNodes(
  node: Element,
  alternateReadingOrderMap: Map<Node, Set<Node>>,
  container: Node,
) {
  const idRefs = getIdRefsByAttribute({
    attributeName: "aria-flowto",
    node,
  });

  idRefs.forEach((idRef) => {
    const childNode = getNodeByIdRef({ container, idRef, node });

    if (!childNode) {
      return;
    }

    const currentParentNodes =
      alternateReadingOrderMap.get(childNode) ?? new Set<Node>();

    currentParentNodes.add(node);

    alternateReadingOrderMap.set(childNode, currentParentNodes);
  });
}

function addOwnedNodes(node: Element, ownedNodes: Set<Node>, container: Node) {
  const idRefs = getIdRefsByAttribute({
    attributeName: "aria-owns",
    node,
  });

  idRefs.forEach((idRef) => {
    const ownedNode = getNodeByIdRef({ container, idRef, node });

    if (ownedNode && !ownedNodes.has(ownedNode)) {
      ownedNodes.add(ownedNode);
    }
  });
}

function isElementOrAncestorHidden(
  element: Element,
  container: Node,
  buildContext: TreeBuildContext,
): boolean {
  let current: Element | null = element;

  while (current) {
    if (isHiddenFromAccessibilityTree(current, buildContext)) {
      return true;
    }

    if (current === container) {
      break;
    }

    current = current.parentElement;
  }

  return false;
}

function collectTreeRelationships(
  root: Element | ShadowRoot,
  alternateReadingOrderMap: Map<Node, Set<Node>>,
  ownedNodes: Set<Node>,
  buildContext: TreeBuildContext,
) {
  root.querySelectorAll("[aria-flowto], [aria-owns]").forEach((element) => {
    if (element.hasAttribute("aria-flowto")) {
      addAlternateReadingOrderNodes(element, alternateReadingOrderMap, root);
    }

    if (
      element.hasAttribute("aria-owns") &&
      !isElementOrAncestorHidden(element, root, buildContext)
    ) {
      addOwnedNodes(element, ownedNodes, root);
    }
  });
}

function getTreeRelationships(node: Element, buildContext: TreeBuildContext) {
  const alternateReadingOrderMap = new Map<Node, Set<Node>>();
  const ownedNodes = new Set<Node>();

  collectTreeRelationships(
    node,
    alternateReadingOrderMap,
    ownedNodes,
    buildContext,
  );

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

    let rawChildNodes: NodeListOf<ChildNode> | Node[] = frame.node.childNodes;
    let inheritedImplicitInert = frame.tree.isInert;

    if (isElement(frame.node)) {
      if (frame.node.shadowRoot) {
        const shadowRoot = frame.node.shadowRoot;

        context.onShadowRoot?.(shadowRoot);
        context.buildContext.addShadowRoot(shadowRoot);

        collectTreeRelationships(
          shadowRoot,
          context.alternateReadingOrderMap,
          context.ownedNodes,
          context.buildContext,
        );

        rawChildNodes = shadowRoot.childNodes;
      } else if (getLocalName(frame.node) === "slot") {
        rawChildNodes = getSlotChildNodes(frame.node as HTMLSlotElement);
      } else if (getLocalName(frame.node) === "iframe") {
        const iframe = frame.node as HTMLIFrameElement;

        context.onIframe?.(iframe);

        const iframeDoc = getIframeDocument(iframe);

        rawChildNodes = [];

        if (iframeDoc) {
          context.buildContext.addIframeDocument(iframeDoc);

          const iframeBody = getVisibleIframeBody(
            iframeDoc,
            context.buildContext,
          );

          if (iframeBody) {
            if (isIframeDocumentInert(iframeDoc)) {
              inheritedImplicitInert = true;
            }

            collectTreeRelationships(
              iframeBody,
              context.alternateReadingOrderMap,
              context.ownedNodes,
              context.buildContext,
            );

            rawChildNodes = iframeBody.childNodes;
          }
        }
      }
    }

    rawChildNodes.forEach((childNode) => {
      if (
        !isHiddenFromAccessibilityTree(childNode, context.buildContext) &&
        !context.ownedNodes.has(childNode)
      ) {
        childNodes.push(childNode);
      }
    });

    getOwnedNodes(frame.node, context.container).forEach((childNode) => {
      if (!isHiddenFromAccessibilityTree(childNode, context.buildContext)) {
        childNodes.push(childNode);
      }
    });

    const pendingChildren: PendingTreeNode[] = [];

    childNodes.forEach((childNode) => {
      const alternateReadingOrderParents = context.alternateReadingOrderMap.get(
        childNode,
      )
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
        context: context.buildContext,
        inheritedImplicitInert,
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
  node: Node,
  options?: {
    onIframe?: (iframe: HTMLIFrameElement) => void;
    onShadowRoot?: (shadowRoot: ShadowRoot) => void;
  },
): AccessibilityNodeTree | null {
  const buildContext = new TreeBuildContext(node);

  return buildContext.run(() => {
    if (isHiddenFromAccessibilityTree(node, buildContext)) {
      return null;
    }

    invalidateNodeByIdRefIndex(node);

    // Only element roots reach this collector; non-element roots are handled
    // before relationship processing by the tree-building caller.
    const { alternateReadingOrderMap, ownedNodes } = getTreeRelationships(
      node as Element,
      buildContext,
    );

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
      context: buildContext,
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
        buildContext,
        container: node,
        onIframe: options?.onIframe,
        onShadowRoot: options?.onShadowRoot,
        ownedNodes,
        visitedNodes,
      },
    );
  });
}
