import {
  type AccessibilityNodeTree,
  createAccessibilityTree,
} from "./createAccessibilityTree";
import {
  composedContains,
  getParentNodeAcrossShadow,
  getSlotChildNodes,
  isShadowRoot,
} from "./shadowDom";
import {
  getFrameElement,
  getIframeDocument,
  getVisibleIframeBody,
  isIframe,
  isIframeDocumentInert,
} from "./iframe";
import type { AccessibleAttributeToLabelMap } from "./getNodeAccessibilityData/getAccessibleAttributeLabels/index";
import { getLocalName } from "./getLocalName";
import { getNodeAccessibilityData } from "./getNodeAccessibilityData/index";
import { invalidateNodeByIdRefIndex } from "./getNodeByIdRef";
import { isDialogRole } from "./isDialogRole";
import { isElement } from "./isElement";
import { isFeedRole } from "./isFeedRole";
import { isHiddenFromAccessibilityTree } from "./isHiddenFromAccessibilityTree";
import { TreeBuildContext } from "./treeBuildContext";

export type CachedAttributeLabels = {
  accessibleAttributeLabels: string[];
  accessibleAttributeToLabelMap: AccessibleAttributeToLabelMap;
};

const TEXT_NODE = 3;

const IDREF_ATTRIBUTES = new Set([
  "aria-labelledby",
  "aria-describedby",
  "aria-activedescendant",
  "aria-controls",
  "aria-details",
  "aria-errormessage",
  "list",
]);

const VISIBILITY_ATTRIBUTES = new Set([
  "hidden",
  "aria-hidden",
  "style",
  "class",
]);

const FULL_REBUILD_ATTRIBUTES = new Set([
  "aria-owns",
  "aria-flowto",
  "for",
  "name",
  "slot",
  "src",
  "srcdoc",
  "type",
]);

const GLOBAL_SET_ROLES = new Set([
  "radio",
  "radiogroup",
  "treeitem",
  "tree",
  "treegrid",
  "row",
  "form",
]);

function resolveAncestorLandmarks(
  node: Node,
  role: string,
  inheritedDialog: HTMLElement | null,
  inheritedFeed: HTMLElement | null,
  inheritedArticle: HTMLElement | null,
) {
  const parentDialog = isDialogRole(role)
    ? (node as HTMLElement)
    : inheritedDialog;

  const parentFeed =
    isFeedRole(role) && isElement(node) ? (node as HTMLElement) : inheritedFeed;

  const parentArticle = parentFeed
    ? role === "article" && isElement(node)
      ? (node as HTMLElement)
      : inheritedArticle
    : null;

  return { parentArticle, parentDialog, parentFeed };
}

function matchesOrContains(node: Node, selector: string): boolean {
  if (!isElement(node)) {
    return false;
  }

  return node.matches(selector) || node.querySelector(selector) !== null;
}

function collectElementIds(node: Node, out: string[]) {
  if (!isElement(node)) {
    return;
  }

  if (node.id) {
    out.push(node.id);
  }

  if (node.childElementCount > 0) {
    const elements = node.querySelectorAll("[id]");

    for (let i = 0; i < elements.length; i++) {
      out.push(elements[i].id);
    }
  }
}

interface BuildFrame {
  node: Node;
  tree: AccessibilityNodeTree;
  parent: AccessibilityNodeTree | null;
  isExplicitPresentational: boolean;
  exit: boolean;
}

export class AccessibilityTree {
  #container: Node;
  #onIframe?: (iframe: HTMLIFrameElement) => void;
  #onShadowRoot?: (shadowRoot: ShadowRoot) => void;
  #rootTree: AccessibilityNodeTree | null = null;
  #nodeToTree = new Map<Node, AccessibilityNodeTree>();
  #presentationalNodes = new Set<Node>();
  #idRefDependents = new Map<string, Set<Element>>();
  #elementIdRefs = new Map<Element, Set<string>>();
  #labelCache = new WeakMap<AccessibilityNodeTree, CachedAttributeLabels>();
  #hasAriaOwns = false;
  #hasAriaFlowto = false;

  constructor(
    container: Node,
    options?: {
      onIframe?: (iframe: HTMLIFrameElement) => void;
      onShadowRoot?: (shadowRoot: ShadowRoot) => void;
    },
  ) {
    this.#container = container;
    this.#onIframe = options?.onIframe;
    this.#onShadowRoot = options?.onShadowRoot;
    this.rebuild();
  }

  get rootTree() {
    return this.#rootTree;
  }

  get labelCache() {
    return this.#labelCache;
  }

  rebuild() {
    this.#nodeToTree.clear();
    this.#presentationalNodes.clear();
    this.#idRefDependents.clear();
    this.#elementIdRefs.clear();
    this.#labelCache = new WeakMap();
    this.#hasAriaOwns = false;
    this.#hasAriaFlowto = false;

    if (
      isElement(this.#container) &&
      (this.#container.hasAttribute("aria-owns") ||
        this.#container.hasAttribute("aria-flowto"))
    ) {
      this.#hasAriaOwns = this.#container.hasAttribute("aria-owns");
      this.#hasAriaFlowto = this.#container.hasAttribute("aria-flowto");
      this.#rootTree = createAccessibilityTree(this.#container, {
        onIframe: this.#onIframe,
        onShadowRoot: this.#onShadowRoot,
      });

      return;
    }

    const buildContext = new TreeBuildContext(this.#container);

    let fallbackToCreateTree = false;

    const rootTree = buildContext.run<AccessibilityNodeTree | null>(() => {
      if (isHiddenFromAccessibilityTree(this.#container, buildContext)) {
        return null;
      }

      invalidateNodeByIdRefIndex(this.#container);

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
        node: this.#container,
        inheritedImplicitPresentational: false,
        inheritedImplicitInert: false,
      });

      const tree: AccessibilityNodeTree = {
        accessibleDescription,
        accessibleName,
        accessibleValue,
        allowedAccessibilityChildRoles,
        alternateReadingOrderParents: [],
        busy,
        children: [],
        childrenPresentational,
        isInert,
        node: this.#container,
        parentAccessibilityNodeTree: null,
        parent: null,
        parentArticle: null,
        parentDialog: null,
        parentFeed: null,
        role,
        spokenRole,
      };

      if (this.#growSubtree(this.#container, tree, null, false, buildContext)) {
        fallbackToCreateTree = true;

        return null;
      }

      return tree;
    });

    if (fallbackToCreateTree) {
      this.#hasAriaOwns = true;
      this.#nodeToTree.clear();
      this.#presentationalNodes.clear();
      this.#idRefDependents.clear();
      this.#elementIdRefs.clear();

      this.#rootTree = createAccessibilityTree(this.#container, {
        onIframe: this.#onIframe,
        onShadowRoot: this.#onShadowRoot,
      });

      return;
    }

    this.#rootTree = rootTree;
  }

  #registerElementRefs(element: Element): boolean {
    const attrs = element.attributes;

    let refs: Set<string> | undefined;
    let hasOwnsOrFlowto = false;

    for (let i = 0; i < attrs.length; i++) {
      const attr = attrs[i];

      if (attr.name === "aria-owns" || attr.name === "aria-flowto") {
        hasOwnsOrFlowto = true;

        continue;
      }

      if (!IDREF_ATTRIBUTES.has(attr.name)) {
        continue;
      }

      const value = attr.value.trim();

      if (!value) {
        continue;
      }

      for (const idRef of value.split(/\s+/)) {
        if (!refs) {
          refs = new Set<string>();
        }

        refs.add(idRef);

        let dependents = this.#idRefDependents.get(idRef);

        if (!dependents) {
          dependents = new Set<Element>();

          this.#idRefDependents.set(idRef, dependents);
        }

        dependents.add(element);
      }
    }

    if (refs) {
      this.#elementIdRefs.set(element, refs);
    }

    return hasOwnsOrFlowto;
  }

  #unregisterElementRefs(element: Element) {
    const refs = this.#elementIdRefs.get(element);

    if (!refs) {
      return;
    }

    for (const idRef of refs) {
      const dependents = this.#idRefDependents.get(idRef)!;

      dependents.delete(element);

      if (dependents.size === 0) {
        this.#idRefDependents.delete(idRef);
      }
    }

    this.#elementIdRefs.delete(element);
  }

  #growSubtree(
    startNode: Node,
    startTree: AccessibilityNodeTree,
    startParent: AccessibilityNodeTree | null,
    startIsExplicitPresentational: boolean,
    buildContext?: TreeBuildContext,
  ): boolean {
    const stack: BuildFrame[] = [
      {
        node: startNode,
        tree: startTree,
        parent: startParent,
        isExplicitPresentational: startIsExplicitPresentational,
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
          for (let i = 0; i < frame.tree.children.length; i++) {
            parent.children.push(frame.tree.children[i]);
          }
        } else {
          parent.children.push(frame.tree);
        }

        continue;
      }

      if (frame.isExplicitPresentational) {
        this.#presentationalNodes.add(frame.node);
      } else {
        this.#nodeToTree.set(frame.node, frame.tree);
      }

      if (isElement(frame.node) && this.#registerElementRefs(frame.node)) {
        return true;
      }

      const { parentArticle, parentDialog, parentFeed } =
        resolveAncestorLandmarks(
          frame.tree.node,
          frame.tree.role,
          frame.tree.parentDialog,
          frame.tree.parentFeed,
          frame.tree.parentArticle,
        );

      frame.tree.parentDialog = parentDialog;
      frame.tree.parentFeed = parentFeed;
      frame.tree.parentArticle = parentArticle;

      const pendingChildren: BuildFrame[] = [];

      let domChildren: NodeListOf<ChildNode> | Node[] = frame.node.childNodes;
      let inheritedImplicitInert = frame.tree.isInert;

      if (isElement(frame.node)) {
        if (frame.node.shadowRoot) {
          const shadowRoot = frame.node.shadowRoot;

          this.#onShadowRoot?.(shadowRoot);

          if (shadowRoot.querySelector("[aria-owns], [aria-flowto]") !== null) {
            return true;
          }

          buildContext?.addShadowRoot(shadowRoot);
          domChildren = shadowRoot.childNodes;
        } else if (getLocalName(frame.node) === "slot") {
          domChildren = getSlotChildNodes(frame.node as HTMLSlotElement);
        } else if (isIframe(frame.node)) {
          this.#onIframe?.(frame.node);

          const iframeDoc = getIframeDocument(frame.node);

          domChildren = [];

          if (iframeDoc) {
            buildContext?.addIframeDocument(iframeDoc);

            const iframeBody = getVisibleIframeBody(iframeDoc, buildContext);

            if (iframeBody) {
              if (
                iframeBody.querySelector("[aria-owns], [aria-flowto]") !== null
              ) {
                return true;
              }

              if (isIframeDocumentInert(iframeDoc)) {
                inheritedImplicitInert = true;
              }

              domChildren = iframeBody.childNodes;
            }
          }
        }
      }

      for (let i = 0; i < domChildren.length; i++) {
        const childNode = domChildren[i];

        if (isHiddenFromAccessibilityTree(childNode, buildContext)) {
          continue;
        }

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
          context: buildContext,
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
            alternateReadingOrderParents: [],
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
      }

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

    return false;
  }

  #buildChildSubtree(
    childNode: Node,
    parentTree: AccessibilityNodeTree,
    outChildren: AccessibilityNodeTree[],
  ): boolean {
    const { parentArticle, parentDialog, parentFeed } = parentTree;
    const parentIframeDoc = getIframeDocument(parentTree.node);

    const inheritedImplicitInert =
      parentTree.isInert ||
      (parentIframeDoc !== null && isIframeDocumentInert(parentIframeDoc));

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
      allowedAccessibilityRoles: parentTree.allowedAccessibilityChildRoles,
      inheritedImplicitInert,
      inheritedImplicitPresentational: parentTree.childrenPresentational,
      node: childNode,
    });

    const childTree: AccessibilityNodeTree = {
      accessibleDescription,
      accessibleName,
      accessibleValue,
      allowedAccessibilityChildRoles,
      alternateReadingOrderParents: [],
      busy,
      children: [],
      childrenPresentational,
      isInert,
      node: childNode,
      parentAccessibilityNodeTree: null,
      parent: parentTree.node,
      parentArticle,
      parentDialog,
      parentFeed,
      role,
      spokenRole,
    };

    const holder = { children: outChildren } as AccessibilityNodeTree;

    return this.#growSubtree(
      childNode,
      childTree,
      holder,
      isExplicitPresentational ||
        (isElement(childNode) && getLocalName(childNode) === "slot"),
    );
  }

  #detachSubtree(domNode: Node, dirtyNodes?: Set<Node>) {
    const stack: Node[] = [domNode];

    while (stack.length) {
      const current = stack.pop()!;

      dirtyNodes?.delete(current);

      const treeNode = this.#nodeToTree.get(current);

      if (treeNode) {
        if (GLOBAL_SET_ROLES.has(treeNode.role)) {
          this.#labelCache = new WeakMap();
        }

        this.#nodeToTree.delete(current);
        this.#labelCache.delete(treeNode);

        for (let i = 0; i < treeNode.children.length; i++) {
          stack.push(treeNode.children[i].node);
        }
      }

      if (isElement(current)) {
        this.#unregisterElementRefs(current);
      }
    }
  }

  #detachTreeChildren(treeNode: AccessibilityNodeTree) {
    for (let i = 0; i < treeNode.children.length; i++) {
      this.#detachSubtree(treeNode.children[i].node);
    }

    treeNode.children = [];
  }

  #normalizeMutationTarget(target: Node): Node {
    if (isShadowRoot(target)) {
      return target.host;
    }

    if (
      target !== this.#container &&
      isElement(target) &&
      target === target.ownerDocument.body
    ) {
      return getFrameElement(target.ownerDocument) ?? target;
    }

    return target;
  }

  #getDepth(node: Node): number {
    let depth = 0;
    let current: Node | null = node;

    while (current && current !== this.#container) {
      depth++;
      current = getParentNodeAcrossShadow(current, this.#container);
    }

    return depth;
  }

  #shouldFullRebuild(mutations: MutationRecord[]): boolean {
    if (
      !this.#rootTree ||
      this.#hasAriaOwns ||
      this.#hasAriaFlowto ||
      this.#presentationalNodes.size > 0
    ) {
      return true;
    }

    for (let i = 0; i < mutations.length; i++) {
      const mutation = mutations[i];
      const rawTarget = mutation.target;
      const target = this.#normalizeMutationTarget(rawTarget);

      if (
        rawTarget !== this.#container &&
        isElement(rawTarget) &&
        (rawTarget === rawTarget.ownerDocument.documentElement ||
          (mutation.type === "attributes" && target !== rawTarget))
      ) {
        return true;
      }

      if (mutation.type === "attributes") {
        const attr = mutation.attributeName!;

        if (
          target === this.#container ||
          FULL_REBUILD_ATTRIBUTES.has(attr) ||
          (attr === "id" && this.#idRefDependents.size > 0) ||
          (attr === "class" &&
            Boolean(
              this.#container.ownerDocument?.styleSheets.length ||
              (target as Element).ownerDocument.styleSheets.length,
            )) ||
          matchesOrContains(target, "style, link")
        ) {
          return true;
        }
      } else if (mutation.type === "childList") {
        if (matchesOrContains(target, "style, link")) {
          return true;
        }

        for (let j = 0; j < mutation.addedNodes.length; j++) {
          if (
            matchesOrContains(
              mutation.addedNodes[j],
              "style, link, [aria-owns], [aria-flowto]",
            )
          ) {
            return true;
          }
        }

        for (let j = 0; j < mutation.removedNodes.length; j++) {
          if (matchesOrContains(mutation.removedNodes[j], "style, link")) {
            return true;
          }
        }
      } else if (
        target.parentNode &&
        matchesOrContains(target.parentNode, "style, link")
      ) {
        return true;
      }
    }

    return false;
  }

  #collectDependents(
    startNode: Node,
    dirtyNodes: Set<Node>,
    pendingQueue: Node[],
  ) {
    let current: Node | null = startNode;

    while (current) {
      if (isElement(current)) {
        if (current.id) {
          const dependents = this.#idRefDependents.get(current.id);

          if (dependents) {
            const currentRoot = current.getRootNode();

            for (const dep of dependents) {
              if (
                dep.getRootNode() === currentRoot &&
                this.#nodeToTree.has(dep) &&
                !dirtyNodes.has(dep)
              ) {
                dirtyNodes.add(dep);
                pendingQueue.push(dep);
              }
            }
          }
        }

        if (getLocalName(current) === "label") {
          const control = (current as HTMLLabelElement).control;

          if (
            control &&
            this.#nodeToTree.has(control) &&
            !dirtyNodes.has(control)
          ) {
            dirtyNodes.add(control);
            pendingQueue.push(control);
          }
        }
      }

      if (current === this.#container) {
        break;
      }

      current = getParentNodeAcrossShadow(current, this.#container);
    }
  }

  applyMutations(mutations: MutationRecord[]): boolean {
    if (this.#shouldFullRebuild(mutations)) {
      this.rebuild();

      return true;
    }

    const dirtyNodes = new Set<Node>();
    const dirtySubtreeNodes = new Set<Node>();
    const dirtyChildLists = new Map<Node, Set<Node>>();
    const removedNodes = new Set<Node>();
    const visibilityCheckNodes = new Set<Node>();
    const dependencySeedNodes = new Set<Node>();

    let needsIdIndexInvalidation = false;
    let clearAllCachedLabels = false;

    const getAddedSet = (parent: Node) => {
      let set = dirtyChildLists.get(parent);

      if (!set) {
        set = new Set<Node>();

        dirtyChildLists.set(parent, set);
      }

      return set;
    };

    for (let i = 0; i < mutations.length; i++) {
      const mutation = mutations[i];
      const target = this.#normalizeMutationTarget(mutation.target);

      if (mutation.type === "attributes") {
        const attr = mutation.attributeName!;
        const targetElement = target as Element;

        if (attr === "id") {
          needsIdIndexInvalidation = true;
        }

        if (IDREF_ATTRIBUTES.has(attr)) {
          this.#unregisterElementRefs(targetElement);
          this.#registerElementRefs(targetElement);
        }

        if (
          attr === "open" &&
          getLocalName(targetElement) === "details" &&
          this.#nodeToTree.has(target)
        ) {
          dirtySubtreeNodes.add(target);
          dirtyNodes.add(target);
        } else {
          if (VISIBILITY_ATTRIBUTES.has(attr)) {
            visibilityCheckNodes.add(target);
          }

          if (this.#nodeToTree.has(target)) {
            dirtyNodes.add(target);
          }
        }

        dependencySeedNodes.add(target);
      } else if (mutation.type === "characterData") {
        if (target.nodeType === TEXT_NODE) {
          visibilityCheckNodes.add(target);

          if (this.#nodeToTree.has(target)) {
            dirtyNodes.add(target);
          }

          dependencySeedNodes.add(target);
        }
      } else {
        const ids: string[] = [];

        for (let j = 0; j < mutation.removedNodes.length; j++) {
          const removed = mutation.removedNodes[j];

          removedNodes.add(removed);

          collectElementIds(removed, ids);
        }

        for (let j = 0; j < mutation.addedNodes.length; j++) {
          collectElementIds(mutation.addedNodes[j], ids);
        }

        if (ids.length > 0) {
          needsIdIndexInvalidation = true;

          for (let j = 0; j < ids.length; j++) {
            const dependents = this.#idRefDependents.get(ids[j]);

            if (dependents) {
              for (const dep of dependents) {
                if (this.#nodeToTree.has(dep)) {
                  dirtyNodes.add(dep);
                }
              }
            }
          }
        }

        if (this.#nodeToTree.has(target)) {
          if (isElement(target) && getLocalName(target) === "details") {
            dirtySubtreeNodes.add(target);
          } else {
            const addedSet = getAddedSet(target);

            for (let j = 0; j < mutation.addedNodes.length; j++) {
              addedSet.add(mutation.addedNodes[j]);
            }
          }

          dirtyNodes.add(target);
        }

        dependencySeedNodes.add(target);
      }
    }

    if (needsIdIndexInvalidation) {
      invalidateNodeByIdRefIndex(this.#container);
    }

    for (const removed of removedNodes) {
      this.#detachSubtree(removed, dirtyNodes);
    }

    for (const node of visibilityCheckNodes) {
      if (!composedContains(this.#container, node)) {
        continue;
      }

      if (this.#nodeToTree.has(node)) {
        if (isHiddenFromAccessibilityTree(node)) {
          this.#detachSubtree(node);

          dirtyNodes.delete(node);

          const parent = getParentNodeAcrossShadow(node, this.#container);

          if (parent && this.#nodeToTree.has(parent)) {
            getAddedSet(parent);

            dirtyNodes.add(parent);
          }
        }
      } else {
        const parent = getParentNodeAcrossShadow(node, this.#container);

        if (
          parent &&
          this.#nodeToTree.has(parent) &&
          !isHiddenFromAccessibilityTree(node)
        ) {
          getAddedSet(parent).add(node);

          dirtyNodes.add(parent);
        }
      }
    }

    const propagationQueue: Node[] = [];

    for (const seed of dependencySeedNodes) {
      this.#collectDependents(seed, dirtyNodes, propagationQueue);
    }

    for (const node of dirtyNodes) {
      propagationQueue.push(node);
    }

    while (propagationQueue.length) {
      const node = propagationQueue.pop()!;

      this.#collectDependents(node, dirtyNodes, propagationQueue);

      let parent = getParentNodeAcrossShadow(node, this.#container);

      while (parent) {
        if (this.#nodeToTree.has(parent) && !dirtyNodes.has(parent)) {
          dirtyNodes.add(parent);
          propagationQueue.push(parent);
        }

        if (parent === this.#container) {
          break;
        }

        parent = getParentNodeAcrossShadow(parent, this.#container);
      }
    }

    if (dirtyNodes.size === 0) {
      return false;
    }

    const orderedDirty = Array.from(dirtyNodes)
      .map((node) => ({ node, depth: this.#getDepth(node) }))
      .sort((a, b) => a.depth - b.depth);

    const rebuiltSubtrees = new Set<Node>();

    const isInsideRebuiltSubtree = (node: Node) => {
      let current = getParentNodeAcrossShadow(node, this.#container);

      while (current) {
        if (rebuiltSubtrees.has(current)) {
          return true;
        }

        if (current === this.#container) {
          break;
        }

        current = getParentNodeAcrossShadow(current, this.#container);
      }

      return false;
    };

    for (let i = 0; i < orderedDirty.length; i++) {
      const domNode = orderedDirty[i].node;

      if (isInsideRebuiltSubtree(domNode)) {
        continue;
      }

      const treeNode = this.#nodeToTree.get(domNode)!;
      const parentTree = treeNode.parent
        ? this.#nodeToTree.get(treeNode.parent)!
        : null;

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
        allowedAccessibilityRoles:
          parentTree?.allowedAccessibilityChildRoles ?? [],
        inheritedImplicitInert: parentTree?.isInert ?? false,
        inheritedImplicitPresentational:
          parentTree?.childrenPresentational ?? false,
        node: domNode,
      });

      if (isExplicitPresentational && parentTree) {
        this.rebuild();

        return true;
      }

      const {
        parentArticle: newParentArticle,
        parentDialog: newParentDialog,
        parentFeed: newParentFeed,
      } = resolveAncestorLandmarks(
        domNode,
        role,
        parentTree?.parentDialog ?? null,
        parentTree?.parentFeed ?? null,
        parentTree?.parentArticle ?? null,
      );

      const inheritedChanged =
        treeNode.isInert !== isInert ||
        treeNode.childrenPresentational !== childrenPresentational ||
        treeNode.parentDialog !== newParentDialog ||
        treeNode.parentFeed !== newParentFeed ||
        treeNode.parentArticle !== newParentArticle ||
        treeNode.allowedAccessibilityChildRoles !==
          allowedAccessibilityChildRoles;

      const roleChanged = treeNode.role !== role;

      treeNode.accessibleDescription = accessibleDescription;
      treeNode.accessibleName = accessibleName;
      treeNode.accessibleValue = accessibleValue;
      treeNode.allowedAccessibilityChildRoles = allowedAccessibilityChildRoles;
      treeNode.busy = busy;
      treeNode.childrenPresentational = childrenPresentational;
      treeNode.isInert = isInert;
      treeNode.parentArticle = newParentArticle;
      treeNode.parentDialog = newParentDialog;
      treeNode.parentFeed = newParentFeed;
      treeNode.role = role;
      treeNode.spokenRole = spokenRole;
      this.#labelCache.delete(treeNode);

      if (roleChanged) {
        clearAllCachedLabels = true;

        if (parentTree) {
          parentTree.children = [...parentTree.children];
        }
      }

      if (inheritedChanged || dirtySubtreeNodes.has(domNode)) {
        this.#detachTreeChildren(treeNode);

        if (this.#growSubtree(domNode, treeNode, null, false)) {
          this.rebuild();

          return true;
        }

        rebuiltSubtrees.add(domNode);
      } else if (dirtyChildLists.has(domNode)) {
        const addedSet = dirtyChildLists.get(domNode)!;
        const newChildren: AccessibilityNodeTree[] = [];
        let domChildren: NodeListOf<ChildNode> | Node[] = domNode.childNodes;

        if (isElement(domNode)) {
          if (domNode.shadowRoot) {
            domChildren = domNode.shadowRoot.childNodes;
          } else if (isIframe(domNode)) {
            const iframeDoc = getIframeDocument(domNode);
            domChildren =
              (iframeDoc && getVisibleIframeBody(iframeDoc)?.childNodes) || [];
          }
        }

        for (let j = 0; j < domChildren.length; j++) {
          const childDomNode = domChildren[j];
          const existingChildTree = this.#nodeToTree.get(childDomNode);

          if (existingChildTree && !addedSet.has(childDomNode)) {
            newChildren.push(existingChildTree);
          } else if (
            addedSet.has(childDomNode) &&
            !isHiddenFromAccessibilityTree(childDomNode)
          ) {
            if (this.#buildChildSubtree(childDomNode, treeNode, newChildren)) {
              this.rebuild();

              return true;
            }
          }
        }

        treeNode.children = newChildren;

        for (let j = 0; j < newChildren.length; j++) {
          const child = newChildren[j];

          this.#labelCache.delete(child);

          if (GLOBAL_SET_ROLES.has(child.role)) {
            clearAllCachedLabels = true;
          }
        }
      }
    }

    if (clearAllCachedLabels) {
      this.#labelCache = new WeakMap();
    }

    return true;
  }
}
