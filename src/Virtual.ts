import { commands, type VirtualCommands } from "./commands/index";
import { composedContains, getDeepActiveElement } from "./shadowDom";
import { type DOMObserverHandle, observeDOM } from "./observeDOM";
import {
  ERR_VIRTUAL_MISSING_CONTAINER,
  ERR_VIRTUAL_NOT_STARTED,
} from "./errors";
import {
  getInitialAlertSpokenPhrase,
  getLiveSpokenPhrase,
} from "./getLiveSpokenPhrase";
import type { AccessibilityNode } from "./createAccessibilityTree";
import { AccessibilityTree } from "./AccessibilityTree";
import { AccessibilityTreeIndex } from "./AccessibilityTreeIndex";
import { createAriaSnapshot } from "./createAriaSnapshot";
import { flattenTree } from "./flattenTree";
import { FOCUSABLE_SELECTOR } from "./isFocusable";
import { getElementNode } from "./commands/getElementNode";
import { getItemText } from "./getItemText";
import { getSpokenPhrase } from "./getSpokenPhrase";
import { isElement } from "./isElement";
import type { NavigateOptions } from "./NavigateOptions";
import { navigateUntil } from "./navigateUntil";
import type { SpokenPhraseMatcher } from "./SpokenPhraseMatcher";
import { tick } from "./tick";
import { userEvent } from "@testing-library/user-event";
import { version } from "../package.json";
import type { VirtualCommandArgs } from "./commands/types";

/**
 * Modifiers ported from https://github.com/guidepup/guidepup to prevent ESM
 * issues by Guidepup's usage of node builtins etc.
 */

const MacOSModifiers: Record<string, string> = {
  /**
   * The Command (alias cmd, ⌘) key.
   */
  Command: "command",
  CommandLeft: "command",
  CommandRight: "command",
  Meta: "command",
  /**
   * The Control (alias ctrl, ⌃) key.
   */
  Control: "control",
  ControlLeft: "control",
  ControlRight: "control",
  /**
   * The Option (alias alt, ⌥) key.
   */
  Option: "option",
  OptionLeft: "option",
  OptionRight: "option",
  Alt: "option",
  AltLeft: "option",
  AltRight: "option",
  /**
   * The Shift (alias ⇧) key.
   */
  Shift: "shift",
  ShiftLeft: "shift",
  ShiftRight: "shift",
};

const WindowsModifiers: Record<string, string> = {
  /**
   * Hold down the Control (alias ctrl, ⌃) key.
   */
  Control: "control",
  /**
   * Hold down the Alt (alias ⎇) key.
   */
  Alt: "alt",
  /**
   * Hold down the Shift (alias ⇧) key.
   */
  Shift: "shift",
};

export interface Root {
  document?: Document;
  MutationObserver?: typeof MutationObserver;
}

/**
 * A pointer action to perform through a custom user-event implementation.
 */
export interface VirtualPointerAction {
  /**
   * The element to target with this action.
   */
  target?: Element;
  /**
   * The pointer keys to press or release for this action, in the format
   * supported by the user-event implementation (for example, `[MouseLeft]`).
   */
  keys?: string;
}

/**
 * The user-interaction methods used by the Virtual Screen Reader.
 *
 * Provide an implementation of this interface through `StartOptions.userEvent`
 * to customize how interactions are dispatched.
 */
export interface VirtualUserEvent {
  /**
   * Click the specified element.
   */
  click(element: Element): Promise<void>;
  /**
   * Send keyboard input.
   */
  keyboard(text: string): Promise<void>;
  /**
   * Perform the specified pointer actions.
   */
  pointer(actions: VirtualPointerAction[]): Promise<void>;
  /**
   * Type text into the specified element.
   */
  type(element: Element, text: string): Promise<void>;
}

/**
 * [API Reference](https://www.guidepup.dev/docs/api/class-virtual-start-options)
 *
 * Options for starting a Virtual Screen Reader instance.
 */
export interface StartOptions {
  /**
   * The bounding HTML element to use the Virtual Screen Reader in.
   *
   * To use the entire page pass `document.body`.
   */
  container: Node;

  /**
   * The window instance.
   *
   * Only required if the `window` instance is not already globally available.
   * For example, when you are in a Node environment and using a custom DOM
   * implementation that is not attached to the global scope.
   *
   * Defaults to using the global `window` instance.
   */
  window?: Root;

  /**
   * An implementation of the user interactions required by the Virtual Screen Reader.
   *
   * Defaults to an internal implementation backed by `@testing-library/user-event`.
   */
  userEvent?: VirtualUserEvent;

  /**
   * Display the Virtual Screen Reader cursor visually on the target element.
   *
   * Note: There is a performance overhead to visually rendering the cursor.
   *
   * Defaults to `false`.
   */
  displayCursor?: boolean;

  /**
   * A function to be called internally to advance your fake timers (if applicable)
   *
   * @example jest.advanceTimersByTime
   *
   * Returns a promise that resolves after the specified delay, or void if not asynchronous.
   */
  advanceTimers?: (delay: number) => Promise<void> | void;
}

/**
 * [API Reference](https://www.guidepup.dev/docs/api/class-virtual-aria-snapshot-options)
 *
 * Options for creating an ARIA snapshot.
 **/
export interface AriaSnapshotOptions {
  /**
   * The bounding HTML element to snapshot.
   *
   * To use the entire page pass `document.body`.
   */
  container: Node;
}

const defaultUserEventOptions = {
  delay: 0,
  skipHover: true,
};

/**
 * When an assistive technology reading cursor moves from one article to
 * another, assistive technologies SHOULD set user agent focus on the article
 * that contains the reading cursor. If the reading cursor lands on a focusable
 * element inside the article, the assistive technology MAY set focus on that
 * element in lieu of setting focus on the containing article.
 *
 * REF: https://www.w3.org/TR/wai-aria-1.2/#feed
 */

/**
 * [API Reference](https://www.guidepup.dev/docs/api/class-virtual)
 *
 * A Virtual Screen Reader class that can be used to launch and control a
 * headless JavaScript screen reader which is compatible with any specification
 * compliant DOM implementation, e.g. jsdom, Jest, or any modern browser.
 *
 * Here's a typical example:
 *
 * ```ts
 * import { Virtual } from "@guidepup/virtual-screen-reader";
 *
 * function setupBasicPage() {
 *   document.body.innerHTML = `
 *   <nav>Nav Text</nav>
 *   <section>
 *     <h1>Section Heading</h1>
 *     <p>Section Text</p>
 *     <article>
 *       <header>
 *         <h1>Article Header Heading</h1>
 *         <p>Article Header Text</p>
 *       </header>
 *       <p>Article Text</p>
 *     </article>
 *   </section>
 *   <footer>Footer</footer>
 *   `;
 * }
 *
 * describe("Screen Reader Tests", () => {
 *   test("should traverse the page announcing the expected roles and content", async () => {
 *     // Setup a page using a framework and testing library of your choice
 *     setupBasicPage();
 *
 *     // Create a new Virtual Screen Reader instance
 *     const virtual = new Virtual();
 *
 *     // Start your Virtual Screen Reader instance
 *     await virtual.start({ container: document.body });
 *
 *     // Navigate your environment with the Virtual Screen Reader just as your users would
 *     while ((await virtual.lastSpokenPhrase()) !== "end of document") {
 *       await virtual.next();
 *     }
 *
 *     // Assert on what your users would really see and hear when using screen readers
 *     expect(await virtual.spokenPhraseLog()).toEqual([
 *       "document",
 *       "navigation",
 *       "Nav Text",
 *       "end of navigation",
 *       "region",
 *       "heading, Section Heading, level 1",
 *       "Section Text",
 *       "article",
 *       "heading, Article Header Heading, level 1",
 *       "Article Header Text",
 *       "Article Text",
 *       "end of article",
 *       "end of region",
 *       "contentinfo",
 *       "Footer",
 *       "end of contentinfo",
 *       "end of document",
 *     ]);
 *
 *     // Stop your Virtual Screen Reader instance
 *     await virtual.stop();
 *   });
 * });
 * ```
 *
 * When testing an individual component, pass its root element as the `container`. The traversal loop above is specific to `document.body`: a component container does not produce an `end of document` phrase. Instead, use the active node to detect when navigation has returned to the component root:
 *
 * ```ts
 * await virtual.start({ container });
 *
 * await virtual.next();
 *
 * while (virtual.activeNode !== container && virtual.activeNode !== null) {
 *   await virtual.next();
 * }
 * ```
 */
export class Virtual {
  #activeNode: AccessibilityNode | null = null;
  #container: Node | null = null;
  #cursor: HTMLDivElement | null = null;
  #itemTextLog: string[] = [];
  #spokenPhraseLog: string[] = [];
  #lastNonLiveSpokenPhrase: string | undefined;
  #accessibilityTree: AccessibilityTree | null = null;
  #pendingMutations: MutationRecord[] = [];
  #treeCache: AccessibilityNode[] | null = null;
  #treeIndexCache: AccessibilityTreeIndex | null = null;
  #liveRegionIndex: AccessibilityTreeIndex | null = null;
  #modalTreeCache: {
    dialog: HTMLElement;
    tree: AccessibilityNode[];
    index: AccessibilityTreeIndex;
  } | null = null;
  #domObserver: DOMObserverHandle | null = null;
  #boundHandleFocusChange: ((event: Event) => Promise<void>) | null = null;
  #userEvent: VirtualUserEvent | null = null;
  #isInternalFocusSetting = false;
  #focusChangeCount = 0;
  #activeModalDialogs = new Set<HTMLElement>();

  #checkContainer() {
    if (!this.#container) {
      throw new Error(ERR_VIRTUAL_NOT_STARTED);
    }
  }

  #createCursor(root: Root | undefined) {
    if (!root?.document) {
      return;
    }

    this.#cursor = root.document.createElement("div");

    this.#cursor.ariaHidden = "true";
    this.#cursor.style.border = "2px dashed #1f1f1f";
    this.#cursor.style.outline = "2px dashed #f0f0f0";
    this.#cursor.style.minHeight = "4px";
    this.#cursor.style.minWidth = "4px";
    this.#cursor.style.position = "absolute";
    this.#cursor.style.left = "0px";
    this.#cursor.style.top = "0px";
    this.#cursor.style.margin = "0px";
    this.#cursor.style.padding = "2px";
    this.#cursor.style.pointerEvents = "none";
    this.#cursor.style.zIndex = "calc(Infinity)";
    this.#cursor.dataset.testid = "virtual-screen-reader-cursor";

    this.#container!.appendChild(this.#cursor);
  }

  #setActiveNode(accessibilityNode: AccessibilityNode) {
    this.#activeNode = accessibilityNode;

    if (!this.#cursor) {
      return;
    }

    const rect = getElementNode(accessibilityNode).getBoundingClientRect();

    this.#cursor.style.top = `${rect.top - 2}px`;
    this.#cursor.style.left = `${rect.left - 4}px`;
    this.#cursor.style.width = `${rect.width}px`;
    this.#cursor.style.height = `${rect.height}px`;
  }

  #getAccessibilityTree() {
    if (!this.#container) {
      return [];
    }

    if (!this.#accessibilityTree) {
      this.#accessibilityTree = new AccessibilityTree(this.#container, {
        onIframe: this.#domObserver?.observeIframe,
        onShadowRoot: this.#domObserver?.observeShadowRoot,
      });

      this.#pendingMutations = [];

      const rootTree = this.#accessibilityTree.rootTree;

      this.#treeCache = rootTree
        ? flattenTree(
            this.#container,
            rootTree,
            null,
            this.#accessibilityTree.labelCache,
          )
        : [];

      this.#treeIndexCache = new AccessibilityTreeIndex(this.#treeCache);
      this.#modalTreeCache = null;

      return this.#treeCache;
    }

    if (this.#pendingMutations.length > 0) {
      const mutations = this.#pendingMutations;

      this.#pendingMutations = [];

      const changed = this.#accessibilityTree.applyMutations(mutations);

      if (changed) {
        const rootTree = this.#accessibilityTree.rootTree;

        this.#treeCache = rootTree
          ? flattenTree(
              this.#container,
              rootTree,
              null,
              this.#accessibilityTree.labelCache,
            )
          : [];

        this.#treeIndexCache = new AccessibilityTreeIndex(this.#treeCache);
        this.#modalTreeCache = null;
      }
    }

    return this.#treeCache!;
  }

  #getModalAccessibilityTree() {
    const tree = this.#getAccessibilityTree();

    if (!this.#activeNode) {
      return tree;
    }

    const dialog = this.#activeNode.parentDialog;

    if (dialog?.getAttribute("aria-modal") !== "true") {
      return tree;
    }

    if (this.#modalTreeCache?.dialog === dialog) {
      return this.#modalTreeCache.tree;
    }

    /**
     * Assistive technologies MAY limit navigation to the modal element's
     * contents.
     *
     * REF: https://www.w3.org/TR/wai-aria-1.2/#aria-modal
     */
    const modalTree = tree.filter(
      ({ parentDialog }) => dialog === parentDialog,
    );

    if (!modalTree.length) {
      return tree;
    }

    this.#modalTreeCache = {
      dialog,
      tree: modalTree,
      index: new AccessibilityTreeIndex(modalTree),
    };

    return modalTree;
  }

  #getTreeIndex(tree: AccessibilityNode[]) {
    if (tree === this.#treeCache) {
      return this.#treeIndexCache!;
    }

    return this.#modalTreeCache!.index;
  }

  #enqueueMutations(mutations: MutationRecord[]) {
    if (this.#accessibilityTree) {
      this.#pendingMutations.push(...mutations);
    }
  }

  #invalidateTreeCache() {
    this.#accessibilityTree = null;
    this.#pendingMutations = [];
    this.#treeCache = null;
    this.#treeIndexCache = null;
    this.#modalTreeCache = null;
  }

  #getModalDialogNodes(tree: AccessibilityNode[]) {
    const modalNodes = new Map<HTMLElement, AccessibilityNode>();

    for (const accessibilityNode of tree) {
      const { node, parentDialog } = accessibilityNode;

      if (
        node === parentDialog &&
        parentDialog?.getAttribute("aria-modal") === "true" &&
        !modalNodes.has(parentDialog)
      ) {
        modalNodes.set(parentDialog, accessibilityNode);
      }
    }

    return modalNodes;
  }

  async #handleDOMChanges(mutations?: MutationRecord[]) {
    const focusChangeCount = this.#focusChangeCount;

    await tick();

    if (!this.#container) {
      return;
    }

    const tree = this.#getAccessibilityTree();

    this.#announceLiveRegions(this.#container, tree, mutations);

    const focusChanged = this.#focusChangeCount !== focusChangeCount;
    const modalNodes = this.#getModalDialogNodes(tree);
    const activeModalDialogs = new Set(modalNodes.keys());
    const newlyDisplayedModalNode = Array.from(modalNodes.entries()).find(
      ([dialog]) => !this.#activeModalDialogs.has(dialog),
    )?.[1];

    this.#activeModalDialogs = activeModalDialogs;

    if (focusChanged || !newlyDisplayedModalNode) {
      return;
    }

    const activeElement = getDeepActiveElement(this.#container.ownerDocument!);

    if (
      activeElement &&
      Array.from(activeModalDialogs).some((activeDialog) =>
        composedContains(activeDialog, activeElement),
      )
    ) {
      return;
    }

    this.#updateState(newlyDisplayedModalNode);
  }

  #observeFocusDocument(doc: Document) {
    // observeDOM registers documents only after start installs this handler.
    doc.addEventListener("focusin", this.#boundHandleFocusChange!);
  }

  #unobserveFocusDocument(doc: Document) {
    doc.removeEventListener("focusin", this.#boundHandleFocusChange!);
  }

  /**
   * Focus events dispatched by the container always have a DOM node target.
   */
  async #handleFocusChange(event: Event) {
    if (this.#isInternalFocusSetting) {
      return;
    }

    const target = event.composedPath()[0] as Node;

    this.#focusChangeCount++;

    await tick();

    this.#focusChangeCount++;

    this.#invalidateTreeCache();
    const tree = this.#getAccessibilityTree();

    if (!tree.length) {
      return;
    }

    const targetIndex = this.#getTreeIndex(tree).getIndexByNode(target);

    if (targetIndex === -1) {
      return;
    }

    this.#updateState(tree[targetIndex], true);
  }

  #focusElement(element: HTMLElement) {
    if (typeof element?.focus !== "function") {
      return;
    }

    this.#isInternalFocusSetting = true;

    try {
      element.focus();
    } finally {
      this.#isInternalFocusSetting = false;
    }
  }

  #focusActiveElement() {
    // Is only called following a null guard for `this.#activeNode`.
    const target = getElementNode(this.#activeNode!);

    this.#focusElement(target);
  }

  #handleFeedRoleFocus(accessibilityNode: AccessibilityNode) {
    const article = accessibilityNode.parentArticle;

    if (!article) {
      return;
    }

    const previousArticle = this.#activeNode?.parentArticle ?? null;

    if (previousArticle === article) {
      return;
    }

    const targetElement = getElementNode(accessibilityNode);
    const focusableCandidate = targetElement.matches?.(FOCUSABLE_SELECTOR)
      ? targetElement
      : (targetElement.closest?.(FOCUSABLE_SELECTOR) as HTMLElement | null);

    const focusableElement =
      focusableCandidate &&
      focusableCandidate !== article &&
      composedContains(article, focusableCandidate)
        ? focusableCandidate
        : null;

    if (focusableElement) {
      this.#focusElement(focusableElement);
    } else {
      this.#focusElement(article);
    }
  }

  #announceLiveRegions(
    container: Node,
    tree: AccessibilityNode[],
    mutations: MutationRecord[] = [],
  ) {
    const previousIndex = this.#liveRegionIndex!;
    const treeIndex = this.#getTreeIndex(tree);

    this.#liveRegionIndex = treeIndex;

    const unprimed = new Set<Node>();
    const initialAlerts = new Map<Node, string>();

    for (const index of treeIndex.getIndicesByRole("alert")) {
      const { node } = tree[index];

      if (
        index !== treeIndex.getIndexByNode(node) ||
        previousIndex.getRoleByNode(node) === "alert"
      ) {
        continue;
      }

      unprimed.add(node);

      initialAlerts.set(
        node,
        getInitialAlertSpokenPhrase(container, tree, treeIndex, index),
      );
    }

    for (const role of ["status", "log", "alertdialog"]) {
      for (const index of treeIndex.getIndicesByRole(role)) {
        const { node } = tree[index];

        if (
          index === treeIndex.getIndexByNode(node) &&
          previousIndex.getRoleByNode(node) !== role
        ) {
          unprimed.add(node);
        }
      }
    }

    // An element inserted, revealed, or given aria-live in one delivery was not primed.
    for (const { addedNodes, attributeName, target, type } of mutations) {
      if (
        type === "attributes" &&
        (attributeName === "hidden" ||
          attributeName === "aria-hidden" ||
          attributeName === "inert" ||
          attributeName === "aria-live")
      ) {
        unprimed.add(target);
      }

      for (const node of addedNodes) {
        if (isElement(node)) {
          unprimed.add(node);
        }
      }
    }

    for (const mutation of mutations) {
      const phrase = getLiveSpokenPhrase({
        container,
        mutation,
        unprimed,
        initialAlerts,
      });

      if (phrase) {
        this.#spokenPhraseLog.push(phrase);
      }
    }

    for (const phrase of initialAlerts.values()) {
      if (phrase) {
        this.#spokenPhraseLog.push(phrase);
      }
    }
  }

  #updateState(accessibilityNode: AccessibilityNode, ignoreIfNoChange = false) {
    /**
     * When the dialog is correctly labeled and focus is moved to an element
     * (often an interactive element, such as a button) inside the dialog,
     * screen readers should announce the dialog's accessible role, name and
     * optionally description, along with announcing the focused element.
     *
     * REF: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Roles/dialog_role#possible_effects_on_user_agents_and_assistive_technology
     */
    if (
      accessibilityNode.parentDialog !== null &&
      accessibilityNode.node !== accessibilityNode.parentDialog &&
      accessibilityNode.parentDialog !== this.#activeNode?.parentDialog
    ) {
      // One of the few cases where you will get two logs for a single
      // interaction.
      //
      // We don't need to perform the `ignoreIfNoChange` check as this will
      // only fire if the parent dialog element has changed, and if that
      // happens we can be fairly confident that item under the virtual
      // cursor has changed.
      const tree = this.#getAccessibilityTree();
      const parentDialogIndex = this.#getTreeIndex(tree).getIndexByNode(
        accessibilityNode.parentDialog,
      );
      const parentDialogNode = tree[parentDialogIndex];

      const spokenPhrase = getSpokenPhrase(parentDialogNode);
      const itemText = getItemText(parentDialogNode);

      this.#itemTextLog.push(itemText);
      this.#spokenPhraseLog.push(spokenPhrase);
      this.#lastNonLiveSpokenPhrase = spokenPhrase;
    }

    this.#handleFeedRoleFocus(accessibilityNode);

    this.#setActiveNode(accessibilityNode);

    const spokenPhrase = getSpokenPhrase(accessibilityNode);
    const itemText = getItemText(accessibilityNode);

    if (
      ignoreIfNoChange &&
      spokenPhrase === this.#lastNonLiveSpokenPhrase &&
      itemText === this.#itemTextLog.at(-1)
    ) {
      return;
    }

    this.#itemTextLog.push(itemText);
    this.#spokenPhraseLog.push(spokenPhrase);
    this.#lastNonLiveSpokenPhrase = spokenPhrase;
  }

  async #refreshState(ignoreIfNoChange: boolean) {
    await tick();

    if (!this.#container) {
      return;
    }

    this.#invalidateTreeCache();
    const tree = this.#getAccessibilityTree();
    const currentIndex = this.#getCurrentIndexByNode(tree);

    if (currentIndex === -1) {
      return;
    }

    const newActiveNode = tree.at(currentIndex)!;

    this.#updateState(newActiveNode, ignoreIfNoChange);
  }

  #getCurrentIndex(tree: AccessibilityNode[]) {
    return this.#activeNode
      ? this.#getTreeIndex(tree).getIndexByNodeAndState(this.#activeNode)
      : -1;
  }

  #getCurrentIndexByNode(tree: AccessibilityNode[]) {
    return this.#activeNode
      ? this.#getTreeIndex(tree).getIndexByNode(this.#activeNode.node)
      : -1;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-name)
   *
   * The screen reader name.
   */
  get name(): string {
    return "Virtual";
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-version)
   *
   * The screen reader version.
   */
  get version(): string {
    return version;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-active-node)
   *
   * Getter for the active node under the Virtual Screen Reader cursor.
   *
   * Note that this is not always the same as the currently focused node.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the next element.
   *   await virtual.next();
   *
   *   // Log the currently focused node.
   *   console.log(virtual.activeNode);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  get activeNode() {
    return this.#activeNode?.node ?? null;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-commands)
   *
   * Getter for all Virtual Screen Reader commands.
   *
   * Use with the `await virtual.perform(command)` command to invoke an action:
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Perform action to move to the next landmark.
   *   await virtual.perform(virtual.commands.moveToNextLandmark);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  get commands() {
    return Object.fromEntries<keyof VirtualCommands>(
      (Object.keys(commands) as (keyof VirtualCommands)[]).map(
        (command: keyof VirtualCommands) => [command, command],
      ),
    ) as { [K in keyof VirtualCommands]: K };
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-detect)
   *
   * Detect whether the screen reader is supported for the current OS:
   *
   * - `true` for all OS
   *
   * ```ts
   * import { Virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", () => {
   *   const isVirtualSupportedScreenReader = Virtual.detect();
   *
   *   console.log(isVirtualSupportedScreenReader);
   * });
   * ```
   */
  static detect(): boolean {
    return true;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-detect)
   *
   * Detect whether the screen reader is supported for the current OS:
   *
   * - `true` for all OS
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", () => {
   *   const isVirtualSupportedScreenReader = virtual.detect();
   *
   *   console.log(isVirtualSupportedScreenReader);
   * });
   * ```
   */
  detect(): boolean {
    return Virtual.detect();
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-default)
   *
   * Detect whether the screen reader is the default screen reader for the current OS.
   *
   * - `false` for all OS
   *
   * ```ts
   * import { Virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", () => {
   *   const isVirtualDefaultScreenReader = Virtual.default();
   *
   *   console.log(isVirtualDefaultScreenReader);
   * });
   * ```
   */
  static default(): boolean {
    return false;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-default)
   *
   * Detect whether the screen reader is the default screen reader for the current OS.
   *
   * - `false` for all OS
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", () => {
   *   const isVirtualDefaultScreenReader = virtual.default();
   *
   *   console.log(isVirtualDefaultScreenReader);
   * });
   * ```
   */
  default(): boolean {
    return Virtual.default();
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-aria-snapshot)
   *
   * Returns a YAML aria snapshot for the provided DOM subtree.
   *
   * Does not require the Virtual Screen Reader to have been started.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example snapshot test", () => {
   *   expect(
   *     virtual.ariaSnapshot({ container: document.body }),
   *   ).toMatchInlineSnapshot(`...`);
   * });
   * ```
   */
  ariaSnapshot(
    { container }: AriaSnapshotOptions = {
      container: null as never,
    },
  ): string {
    if (!container) {
      throw new Error(ERR_VIRTUAL_MISSING_CONTAINER);
    }

    const snapshotTree = new AccessibilityTree(container);
    const flattenedSnapshotTree = flattenTree(
      container,
      snapshotTree.rootTree!,
      null,
      snapshotTree.labelCache,
    );

    return createAriaSnapshot(flattenedSnapshotTree);
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-start)
   *
   * Turn the Virtual Screen Reader on.
   *
   * This must be called before any non-snapshot Virtual command can be issued.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader on the entire page.
   *   await virtual.start({ container: document.body });
   *
   *   // ... perform some commands.
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async start(
    {
      container,
      displayCursor = false,
      window: root,
      advanceTimers,
      userEvent: customUserEvent,
    }: StartOptions = {
      container: null as never,
      displayCursor: false,
    },
  ) {
    if (!container) {
      throw new Error(ERR_VIRTUAL_MISSING_CONTAINER);
    }

    if (!root && typeof window !== "undefined") {
      root = window;
    }

    this.#container = container;

    if (displayCursor) {
      this.#createCursor(root);
    }

    this.#boundHandleFocusChange = this.#handleFocusChange.bind(this);

    this.#domObserver = observeDOM(
      root,
      container,
      (mutations: MutationRecord[]) => {
        this.#enqueueMutations(mutations);
        this.#handleDOMChanges(mutations);
      },
      {
        onIframeDocument: (doc) => this.#observeFocusDocument(doc),
        onIframeDocumentRemoved: (doc) => this.#unobserveFocusDocument(doc),
        onIframeLoad: () => {
          this.#invalidateTreeCache();
          this.#handleDOMChanges();
        },
      },
    );

    this.#userEvent =
      customUserEvent ??
      userEvent.setup({
        ...defaultUserEventOptions,
        document: container.ownerDocument ?? globalThis.document,
        ...(advanceTimers ? { advanceTimers } : {}),
      });

    const tree = this.#getAccessibilityTree();

    this.#liveRegionIndex = this.#getTreeIndex(tree);

    if (!tree.length) {
      return;
    }

    this.#activeModalDialogs = new Set(this.#getModalDialogNodes(tree).keys());

    this.#container.addEventListener("focusin", this.#boundHandleFocusChange);

    this.#updateState(tree[0]);

    return;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-stop)
   *
   * Turn the Virtual Screen Reader off.
   *
   * Calling this method will clear any item text or spoken phrases collected by Virtual.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // ... perform some commands.
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async stop() {
    this.#domObserver?.disconnect();
    this.#domObserver = null;
    this.#container?.removeEventListener(
      "focusin",
      this.#boundHandleFocusChange,
    );
    this.#invalidateTreeCache();
    this.#liveRegionIndex = null;

    if (this.#cursor) {
      this.#container?.removeChild(this.#cursor);
      this.#cursor = null;
    }

    this.#activeNode = null;
    this.#container = null;
    this.#itemTextLog = [];
    this.#spokenPhraseLog = [];
    this.#lastNonLiveSpokenPhrase = undefined;
    this.#boundHandleFocusChange = null;
    this.#userEvent = null;
    this.#isInternalFocusSetting = false;
    this.#focusChangeCount = 0;
    this.#activeModalDialogs.clear();

    return;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-previous)
   *
   * Move the screen reader cursor to the previous location.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the previous item.
   *   await virtual.previous();
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async previous() {
    this.#checkContainer();
    await tick();

    const tree = this.#getModalAccessibilityTree();

    if (!tree.length) {
      return;
    }

    const currentIndex = this.#getCurrentIndex(tree);
    const nextIndex = currentIndex === -1 ? 0 : currentIndex - 1;

    // We've covered the tree having no length so there must be at least one
    // index, and we ensure to zero-guard with the logic above.
    const newActiveNode = tree.at(nextIndex)!;

    this.#updateState(newActiveNode);

    return;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-next)
   *
   * Move the screen reader cursor to the next location.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the next item.
   *   await virtual.next();
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async next() {
    this.#checkContainer();
    await tick();

    const tree = this.#getModalAccessibilityTree();

    if (!tree.length) {
      return;
    }

    const currentIndex = this.#getCurrentIndex(tree);
    const nextIndex =
      currentIndex === -1 || currentIndex === tree.length - 1
        ? 0
        : currentIndex + 1;

    // We've covered the tree having no length so there must be at least one
    // index, and we ensure to zero-guard with the logic above.
    const newActiveNode = tree.at(nextIndex)!;

    this.#updateState(newActiveNode);

    return;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-previous-heading)
   *
   * Move the screen reader cursor to the previous heading.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the previous heading.
   *   await virtual.previousHeading();
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async previousHeading() {
    return await this.perform(this.commands.moveToPreviousHeading);
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-next-heading)
   *
   * Move the screen reader cursor to the next heading.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the next heading.
   *   await virtual.nextHeading();
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async nextHeading() {
    return await this.perform(this.commands.moveToNextHeading);
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-previous-link)
   *
   * Move the screen reader cursor to the previous link.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the previous link.
   *   await virtual.previousLink();
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async previousLink() {
    return await this.perform(this.commands.moveToPreviousLink);
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-next-link)
   *
   * Move the screen reader cursor to the next link.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the next link.
   *   await virtual.nextLink();
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async nextLink() {
    return await this.perform(this.commands.moveToNextLink);
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-previous-landmark)
   *
   * Move the screen reader cursor to the previous landmark.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the previous landmark.
   *   await virtual.previousLandmark();
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async previousLandmark() {
    return await this.perform(this.commands.moveToPreviousLandmark);
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-next-landmark)
   *
   * Move the screen reader cursor to the next landmark.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the next landmark.
   *   await virtual.nextLandmark();
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async nextLandmark() {
    return await this.perform(this.commands.moveToNextLandmark);
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-navigate-previous-until)
   *
   * Move the virtual cursor to the previous location until its spoken phrase
   * matches the provided matcher.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the previous item containing the exact spoken phrase.
   *   await virtual.navigatePreviousUntil(/Submit/);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   *
   * The matcher can be an exact matching string, a regular expression, or a function
   * that returns whether the spoken phrase matches. The command throws if no
   * match is found within `maxNavigationAttempts` (default is `10`). If the last spoken phrase is
   * already a match then no navigation occurs.
   *
   * @param spokenPhraseMatcher Matcher for the phrase spoken at each location.
   * @param options Additional navigation options.
   */
  async navigatePreviousUntil(
    spokenPhraseMatcher: SpokenPhraseMatcher,
    options?: NavigateOptions,
  ) {
    return await navigateUntil(
      this.lastSpokenPhrase.bind(this),
      this.previous.bind(this),
      spokenPhraseMatcher,
      options,
    );
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-navigate-next-until)
   *
   * Move the virtual cursor to the next location until its spoken phrase
   * matches the provided matcher.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the next item containing the exact spoken phrase.
   *   await virtual.navigateNextUntil(/Submit/);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   *
   * The matcher can be an exact matching string, a regular expression, or a function
   * that returns whether the spoken phrase matches. The command throws if no
   * match is found within `maxNavigationAttempts` (default is `10`). If the last spoken phrase is
   * already a match then no navigation occurs.
   *
   * @param spokenPhraseMatcher Matcher for the phrase spoken at each location.
   * @param options Additional navigation options.
   */
  async navigateNextUntil(
    spokenPhraseMatcher: SpokenPhraseMatcher,
    options?: NavigateOptions,
  ) {
    return await navigateUntil(
      this.lastSpokenPhrase.bind(this),
      this.next.bind(this),
      spokenPhraseMatcher,
      options,
    );
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-navigate-previous-heading-until)
   *
   * Move the virtual cursor to the previous heading until its spoken phrase
   * matches the provided matcher.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the previous heading with a matching spoken phrase.
   *   await virtual.navigatePreviousHeadingUntil(/Account/);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   *
   * The matcher can be an exact matching string, a regular expression, or a function
   * that returns whether the spoken phrase matches. The command throws if no
   * match is found within `maxNavigationAttempts` (default is `10`). If the last spoken phrase is
   * already a match then no navigation occurs.
   *
   * @param spokenPhraseMatcher Matcher for the phrase spoken at each location.
   * @param options Additional navigation options.
   */
  async navigatePreviousHeadingUntil(
    spokenPhraseMatcher: SpokenPhraseMatcher,
    options?: NavigateOptions,
  ) {
    return await navigateUntil(
      this.lastSpokenPhrase.bind(this),
      this.previousHeading.bind(this),
      spokenPhraseMatcher,
      options,
    );
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-navigate-next-heading-until)
   *
   * Move the virtual cursor to the next heading until its spoken phrase
   * matches the provided matcher.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the next heading with a matching spoken phrase.
   *   await virtual.navigateNextHeadingUntil(/Account/);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   *
   * The matcher can be an exact matching string, a regular expression, or a function
   * that returns whether the spoken phrase matches. The command throws if no
   * match is found within `maxNavigationAttempts` (default is `10`). If the last spoken phrase is
   * already a match then no navigation occurs.
   *
   * @param spokenPhraseMatcher Matcher for the phrase spoken at each location.
   * @param options Additional navigation options.
   */
  async navigateNextHeadingUntil(
    spokenPhraseMatcher: SpokenPhraseMatcher,
    options?: NavigateOptions,
  ) {
    return await navigateUntil(
      this.lastSpokenPhrase.bind(this),
      this.nextHeading.bind(this),
      spokenPhraseMatcher,
      options,
    );
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-navigate-previous-landmark-until)
   *
   * Move the virtual cursor to the previous landmark until its spoken phrase
   * matches the provided matcher.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the previous landmark with a matching spoken phrase.
   *   await virtual.navigatePreviousLandmarkUntil(/Main/);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   *
   * The matcher can be an exact matching string, a regular expression, or a function
   * that returns whether the spoken phrase matches. The command throws if no
   * match is found within `maxNavigationAttempts` (default is `10`). If the last spoken phrase is
   * already a match then no navigation occurs.
   *
   * @param spokenPhraseMatcher Matcher for the phrase spoken at each location.
   * @param options Additional navigation options.
   */
  async navigatePreviousLandmarkUntil(
    spokenPhraseMatcher: SpokenPhraseMatcher,
    options?: NavigateOptions,
  ) {
    return await navigateUntil(
      this.lastSpokenPhrase.bind(this),
      this.previousLandmark.bind(this),
      spokenPhraseMatcher,
      options,
    );
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-navigate-next-landmark-until)
   *
   * Move the virtual cursor to the next landmark until its spoken phrase
   * matches the provided matcher.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the next landmark with a matching spoken phrase.
   *   await virtual.navigateNextLandmarkUntil(/Main/);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   *
   * The matcher can be an exact matching string, a regular expression, or a function
   * that returns whether the spoken phrase matches. The command throws if no
   * match is found within `maxNavigationAttempts` (default is `10`). If the last spoken phrase is
   * already a match then no navigation occurs.
   *
   * @param spokenPhraseMatcher Matcher for the phrase spoken at each location.
   * @param options Additional navigation options.
   */
  async navigateNextLandmarkUntil(
    spokenPhraseMatcher: SpokenPhraseMatcher,
    options?: NavigateOptions,
  ) {
    return await navigateUntil(
      this.lastSpokenPhrase.bind(this),
      this.nextLandmark.bind(this),
      spokenPhraseMatcher,
      options,
    );
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-navigate-previous-link-until)
   *
   * Move the virtual cursor to the previous link until its spoken phrase
   * matches the provided matcher.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the previous link with a matching spoken phrase.
   *   await virtual.navigatePreviousLinkUntil(/Home/);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   *
   * The matcher can be an exact matching string, a regular expression, or a function
   * that returns whether the spoken phrase matches. The command throws if no
   * match is found within `maxNavigationAttempts` (default is `10`). If the last spoken phrase is
   * already a match then no navigation occurs.
   *
   * @param spokenPhraseMatcher Matcher for the phrase spoken at each location.
   * @param options Additional navigation options.
   */
  async navigatePreviousLinkUntil(
    spokenPhraseMatcher: SpokenPhraseMatcher,
    options?: NavigateOptions,
  ) {
    return await navigateUntil(
      this.lastSpokenPhrase.bind(this),
      this.previousLink.bind(this),
      spokenPhraseMatcher,
      options,
    );
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-navigate-next-link-until)
   *
   * Move the virtual cursor to the next link until its spoken phrase
   * matches the provided matcher.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the next link with a matching spoken phrase.
   *   await virtual.navigateNextLinkUntil(/Home/);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   *
   * The matcher can be an exact matching string, a regular expression, or a function
   * that returns whether the spoken phrase matches. The command throws if no
   * match is found within `maxNavigationAttempts` (default is `10`). If the last spoken phrase is
   * already a match then no navigation occurs.
   *
   * @param spokenPhraseMatcher Matcher for the phrase spoken at each location.
   * @param options Additional navigation options.
   */
  async navigateNextLinkUntil(
    spokenPhraseMatcher: SpokenPhraseMatcher,
    options?: NavigateOptions,
  ) {
    return await navigateUntil(
      this.lastSpokenPhrase.bind(this),
      this.nextLink.bind(this),
      spokenPhraseMatcher,
      options,
    );
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-act)
   *
   * Perform the default action for the item in the Virtual Screen Reader cursor.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the next item.
   *   await virtual.next();
   *
   *   // Perform the default action for the item.
   *   await virtual.act();
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async act() {
    this.#checkContainer();

    await tick();

    if (!this.#activeNode) {
      return;
    }

    const target = getElementNode(this.#activeNode);

    /**
     * The user agent SHOULD simulate a click on the DOM element which is
     * mapped to that accessible object.
     *
     * REF: https://www.w3.org/TR/core-aam-1.2/#mapping_actions
     */
    await this.#userEvent!.click(target);

    return;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-interact)
   *
   * No-op to provide same API across screen readers.
   *
   * The Virtual Screen Reader does not require users to perform an additional
   * command to interact with the item in the Virtual Screen Reader cursor.
   */
  async interact() {
    this.#checkContainer();

    return;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-stop-interacting)
   *
   * No-op to provide same API across screen readers.
   *
   * The Virtual Screen Reader does not require users to perform an additional
   * command to interact with the item in the Virtual Screen Reader cursor.
   */
  async stopInteracting() {
    this.#checkContainer();

    return;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-press)
   *
   * Press a key on the active item.
   *
   * `key` can specify the intended [keyboardEvent.key](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/key)
   * value or a single character to generate the text for. A superset of the `key` values can be found
   * [on the MDN key values page](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/key/Key_Values). Examples of the keys are:
   *
   * `F1` - `F20`, `Digit0` - `Digit9`, `KeyA` - `KeyZ`, `Backquote`, `Minus`, `Equal`, `Backslash`, `Backspace`, `Tab`,
   * `Delete`, `Escape`, `ArrowDown`, `End`, `Enter`, `Home`, `Insert`, `PageDown`, `PageUp`, `ArrowRight`, `ArrowUp`, etc.
   *
   * Following modification shortcuts are also supported: `Shift`, `Control`, `Alt`, `Meta` (OS permitting).
   *
   * Holding down `Shift` will type the text that corresponds to the `key` in the upper case.
   *
   * If `key` is a single character, it is case-sensitive, so the values `a` and `A` will generate different respective
   * texts.
   *
   * Shortcuts such as `key: "Control+f"` or `key: "Control+Shift+f"` are supported as well. When specified with the
   * modifier, modifier is pressed and being held while the subsequent key is being pressed.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Open a find text modal.
   *   await virtual.press("Command+f");
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async press(key: string) {
    this.#checkContainer();
    await tick();

    if (!this.#activeNode) {
      return;
    }

    const rawKeys = key.replace(/{/g, "{{").replace(/\[/g, "[[").split("+");
    const modifiers: string[] = [];
    const keys: string[] = [];

    rawKeys.forEach((rawKey) => {
      if (
        typeof MacOSModifiers[rawKey] !== "undefined" ||
        typeof WindowsModifiers[rawKey] !== "undefined"
      ) {
        modifiers.push(rawKey);
      } else {
        keys.push(rawKey);
      }
    });

    const isShiftPressed = modifiers.some(
      (modifier) => MacOSModifiers[modifier] === "shift",
    );

    const keyboardCommand = [
      ...modifiers.map((modifier) => `{${modifier}>}`),
      ...keys.map((key) => {
        if (key.length === 1) {
          return isShiftPressed ? key.toUpperCase() : key;
        }

        return `{${key}}`;
      }),
      ...modifiers.reverse().map((modifier) => `{/${modifier}}`),
    ].join("");

    this.#focusActiveElement();
    await this.#userEvent!.keyboard(keyboardCommand);
    await this.#refreshState(true);

    return;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-type)
   *
   * Type text into the active item.
   *
   * To press a special key, like `Control` or `ArrowDown`, use `virtual.press(key)`.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Type a username and key Enter.
   *   await virtual.type("my-username");
   *   await virtual.press("Enter");
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async type(text: string) {
    this.#checkContainer();
    await tick();

    if (!this.#activeNode) {
      return;
    }

    const target = getElementNode(this.#activeNode);
    await this.#userEvent!.type(target, text);
    await this.#refreshState(true);

    return;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-perform)
   *
   * Perform a Virtual Screen Reader command.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Perform action to move to the next landmark.
   *   await virtual.perform(virtual.commands.moveToNextLandmark);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async perform<
    T extends keyof VirtualCommands,
    K extends Omit<Parameters<VirtualCommands[T]>[0], keyof VirtualCommandArgs>,
  >(command: T, options?: { [L in keyof K]: K[L] }) {
    this.#checkContainer();
    await tick();

    const tree = this.#getModalAccessibilityTree();

    if (!tree.length) {
      return;
    }

    const currentIndex = this.#getCurrentIndex(tree);
    const nextIndex = commands[command]?.({
      ...options,
      // `this.#checkContainer();` above null guards us here.
      container: this.#container!,
      currentIndex,
      tree,
      treeIndex: this.#getTreeIndex(tree),
    });

    if (typeof nextIndex !== "number") {
      return;
    }

    // We know the tree has length, and we guard against the command not being
    // able to find an index in the tree so we are fine.
    const newActiveNode = tree.at(nextIndex)!;
    this.#updateState(newActiveNode);

    return;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-click)
   *
   * Click the mouse.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Left-click the mouse.
   *   await virtual.click();
   *
   *   // Left-click the mouse using specific options.
   *   await virtual.click({ button: "left", clickCount: 1 });
   *
   *   // Double-right-click the mouse.
   *   await virtual.click({ button: "right", clickCount: 2 });
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async click({ button = "left", clickCount = 1 } = {}) {
    this.#checkContainer();
    await tick();

    if (!this.#activeNode) {
      return;
    }

    const key = `[Mouse${button[0].toUpperCase()}${button.slice(1)}]`;
    const keys = key.repeat(clickCount);
    const target = getElementNode(this.#activeNode);

    await this.#userEvent!.pointer([{ target }, { keys, target }]);

    return;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-last-spoken-phrase)
   *
   * Get the last spoken phrase.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the next item.
   *   await virtual.next();
   *
   *   // Get the phrase spoken by the Virtual Screen Reader from moving to the next item above.
   *   const lastSpokenPhrase = await virtual.lastSpokenPhrase();
   *   console.log(lastSpokenPhrase);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async lastSpokenPhrase() {
    this.#checkContainer();

    await tick();

    return this.#spokenPhraseLog.at(-1) ?? "";
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-item-text)
   *
   * Get the text of the item in the Virtual Screen Reader cursor.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move to the next item.
   *   await virtual.next();
   *
   *   // Get the text (if any) for the item currently in focus by the Virtual
   *   // screen reader cursor.
   *   const itemText = await virtual.itemText();
   *   console.log(itemText);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async itemText() {
    this.#checkContainer();

    await tick();

    return this.#itemTextLog.at(-1) ?? "";
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-spoken-phrase-log)
   *
   * Get the log of all spoken phrases for this Virtual Screen Reader instance.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move through several items.
   *   for (let i = 0; i < 10; i++) {
   *     await virtual.next();
   *   }
   *
   *   // Get the phrase spoken by the Virtual Screen Reader from moving through the
   *   // items above.
   *   const spokenPhraseLog = await virtual.spokenPhraseLog();
   *   console.log(spokenPhraseLog);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async spokenPhraseLog() {
    this.#checkContainer();

    await tick();

    return this.#spokenPhraseLog;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-item-text-log)
   *
   * Get the log of all visited item text for this Virtual Screen Reader instance.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // Move through several items.
   *   for (let i = 0; i < 10; i++) {
   *     await virtual.next();
   *   }
   *
   *   // Get the text (if any) for all the items visited by the Virtual screen
   *   // reader cursor.
   *   const itemTextLog = await virtual.itemTextLog();
   *   console.log(itemTextLog);
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async itemTextLog() {
    this.#checkContainer();

    await tick();

    return this.#itemTextLog;
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-clear-spoken-phrase-log)
   *
   * Clear the log of all spoken phrases for this Virtual Screen Reader
   * instance.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // ... perform some commands.
   *
   *   // Clear the spoken phrase log.
   *   await virtual.clearSpokenPhraseLog();
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async clearSpokenPhraseLog() {
    this.#checkContainer();

    await tick();

    this.#spokenPhraseLog = [];
  }

  /**
   * [API Reference](https://www.guidepup.dev/docs/api/class-virtual#virtual-clear-item-text-log)
   *
   * Clear the log of all visited item text for this Virtual Screen Reader
   * instance.
   *
   * ```ts
   * import { virtual } from "@guidepup/virtual-screen-reader";
   *
   * test("example test", async () => {
   *   // Start the Virtual Screen Reader.
   *   await virtual.start({ container: document.body });
   *
   *   // ... perform some commands.
   *
   *   // Clear the item text log.
   *   await virtual.clearItemTextLog();
   *
   *   // Stop the Virtual Screen Reader.
   *   await virtual.stop();
   * });
   * ```
   */
  async clearItemTextLog() {
    this.#checkContainer();

    await tick();

    this.#itemTextLog = [];
  }
}
