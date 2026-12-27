import { getIframeDocument, isIframe } from "./iframe";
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
  observeIframe?: (iframe: HTMLIFrameElement) => void;
  observeShadowRoot?: (shadowRoot: ShadowRoot) => void;
}

export interface DOMObserverOptions {
  onIframeDocument?: (doc: Document) => void;
  onIframeLoad?: (iframe: HTMLIFrameElement) => void;
}

export function observeDOM(
  root: Root | undefined,
  node: Node,
  onChange: MutationCallback,
  options?: DOMObserverOptions,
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
  const observedDocuments = new WeakSet<Document>();
  const observedIframes = new Map<HTMLIFrameElement, () => void>();

  const observeShadowRoot = (shadowRoot: ShadowRoot) => {
    if (observedShadowRoots.has(shadowRoot)) {
      return;
    }

    observedShadowRoots.add(shadowRoot);
    mutationObserver.observe(shadowRoot, OBSERVER_OPTIONS);
  };

  const observeDocument = (doc: Document) => {
    if (observedDocuments.has(doc)) {
      return;
    }

    observedDocuments.add(doc);
    mutationObserver.observe(doc, OBSERVER_OPTIONS);
    options?.onIframeDocument?.(doc);
  };

  const observeIframe = (iframe: HTMLIFrameElement) => {
    const iframeDoc = getIframeDocument(iframe);

    if (iframeDoc) {
      observeDocument(iframeDoc);
    }

    if (observedIframes.has(iframe)) {
      return;
    }

    const onLoad = () => {
      const loadedDoc = getIframeDocument(iframe);

      if (loadedDoc) {
        observeDocument(loadedDoc);

        if (loadedDoc.documentElement) {
          observeAddedSubtree(loadedDoc.documentElement);
        }
      }

      options?.onIframeLoad?.(iframe);
    };

    observedIframes.set(iframe, onLoad);
    iframe.addEventListener("load", onLoad);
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
      } else if (isIframe(current)) {
        observeIframe(current);

        const iframeDoc = getIframeDocument(current);

        if (iframeDoc?.documentElement) {
          stack.push(iframeDoc.documentElement);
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

      for (const [iframe, onLoad] of observedIframes) {
        iframe.removeEventListener("load", onLoad);
      }

      observedIframes.clear();
    },
    observeIframe,
    observeShadowRoot,
  };
}
