import { isElement } from "./isElement";
import type { Root } from "./Virtual";

const OBSERVER_OPTIONS: MutationObserverInit = {
  attributes: true,
  characterData: true,
  childList: true,
  subtree: true,
};

export interface DOMObserverHandle {
  disconnect: () => void;
  observeShadowRoot?: (shadowRoot: ShadowRoot) => void;
}

export function observeDOM(
  root: Root | undefined,
  node: Node,
  onChange: MutationCallback,
): DOMObserverHandle {
  if (!isElement(node)) {
    return { disconnect: () => {} };
  }

  const MutationObserver =
    typeof root !== "undefined" ? root?.MutationObserver : null;

  if (!MutationObserver) {
    return {
      disconnect: () => {
        // gracefully fallback to not supporting Accessibility Tree refreshes if
        // the DOM changes.
      },
    };
  }

  const observedShadowRoots = new WeakSet<ShadowRoot>();

  const observeShadowRoot = (shadowRoot: ShadowRoot) => {
    if (observedShadowRoots.has(shadowRoot)) {
      return;
    }

    observedShadowRoots.add(shadowRoot);
    mutationObserver.observe(shadowRoot, OBSERVER_OPTIONS);
  };

  const observeAddedSubtree = (addedNode: Node) => {
    if (!isElement(addedNode)) {
      return;
    }

    const stack: Element[] = [addedNode];

    while (stack.length) {
      const current = stack.pop()!;

      if (current.shadowRoot) {
        observeShadowRoot(current.shadowRoot);

        for (let i = current.shadowRoot.children.length - 1; i >= 0; i--) {
          stack.push(current.shadowRoot.children[i]);
        }
      }

      for (let i = current.children.length - 1; i >= 0; i--) {
        stack.push(current.children[i]);
      }
    }
  };

  const mutationObserver = new MutationObserver((mutations, observer) => {
    for (const mutation of mutations) {
      if (mutation.type === "childList" && mutation.addedNodes.length > 0) {
        mutation.addedNodes.forEach(observeAddedSubtree);
      }
    }

    onChange(mutations, observer);
  });

  mutationObserver.observe(node, OBSERVER_OPTIONS);

  return {
    disconnect: () => {
      mutationObserver.disconnect();
    },
    observeShadowRoot,
  };
}
