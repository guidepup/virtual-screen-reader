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
  onIframeDocumentRemoved?: (doc: Document) => void;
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
  const observedDocuments = new Map<Document, MutationObserver>();
  const observedIframes = new Map<
    HTMLIFrameElement,
    { doc: Document | null; onLoad: () => void }
  >();

  const observeShadowRoot = (shadowRoot: ShadowRoot) => {
    if (observedShadowRoots.has(shadowRoot)) {
      return;
    }

    observedShadowRoots.add(shadowRoot);
    mutationObserver.observe(shadowRoot, OBSERVER_OPTIONS);
  };

  const handleMutations = (
    mutations: MutationRecord[],
    observer: MutationObserver,
  ) => {
    for (const mutation of mutations) {
      if (mutation.type === "childList") {
        mutation.removedNodes.forEach(cleanupRemovedSubtree);
        mutation.addedNodes.forEach(observeAddedSubtree);
      }
    }

    onChange(mutations, observer);
  };

  const releaseDocument = (doc: Document) => {
    // A document can only belong to one iframe in normal browsing, but avoid
    // disconnecting it if another observed iframe still points at it.
    for (const entry of observedIframes.values()) {
      if (entry.doc === doc) {
        return;
      }
    }

    const observer = observedDocuments.get(doc);

    if (!observer) {
      return;
    }

    observer.disconnect();
    observedDocuments.delete(doc);
    options?.onIframeDocumentRemoved?.(doc);
  };

  const observeDocument = (doc: Document) => {
    if (observedDocuments.has(doc)) {
      return;
    }

    const observer = new MutationObserver((mutations, currentObserver) => {
      handleMutations(mutations, currentObserver);
    });

    observedDocuments.set(doc, observer);
    observer.observe(doc, OBSERVER_OPTIONS);
    options?.onIframeDocument?.(doc);
  };

  const observeIframe = (iframe: HTMLIFrameElement) => {
    const iframeDoc = getIframeDocument(iframe);
    const existing = observedIframes.get(iframe);

    if (existing) {
      if (existing.doc !== iframeDoc) {
        const previousDoc = existing.doc;
        existing.doc = iframeDoc;

        if (iframeDoc) {
          observeDocument(iframeDoc);

          if (iframeDoc.documentElement) {
            observeAddedSubtree(iframeDoc.documentElement);
          }
        }

        if (previousDoc) {
          releaseDocument(previousDoc);
        }
      }

      return;
    }

    const onLoad = () => {
      const loadedDoc = getIframeDocument(iframe);
      const entry = observedIframes.get(iframe);

      if (!entry) {
        return;
      }

      const previousDoc = entry.doc;
      entry.doc = loadedDoc;

      if (loadedDoc) {
        observeDocument(loadedDoc);

        if (loadedDoc.documentElement) {
          observeAddedSubtree(loadedDoc.documentElement);
        }
      }

      if (previousDoc && previousDoc !== loadedDoc) {
        releaseDocument(previousDoc);
      }

      options?.onIframeLoad?.(iframe);
    };

    observedIframes.set(iframe, { doc: iframeDoc, onLoad });
    iframe.addEventListener("load", onLoad);

    if (iframeDoc) {
      observeDocument(iframeDoc);
    }
  };

  const cleanupIframe = (iframe: HTMLIFrameElement) => {
    const entry = observedIframes.get(iframe);

    if (!entry) {
      return;
    }

    iframe.removeEventListener("load", entry.onLoad);
    observedIframes.delete(iframe);

    if (entry.doc) {
      // Clean up nested browsing contexts before releasing their parent.
      if (entry.doc.documentElement) {
        cleanupRemovedSubtree(entry.doc.documentElement);
      }

      releaseDocument(entry.doc);
    }
  };

  const cleanupRemovedSubtree = (removedNode: Node) => {
    if (!isElement(removedNode)) {
      return;
    }

    const stack: Element[] = [removedNode];

    while (stack.length) {
      const current = stack.pop()!;

      if (isIframe(current)) {
        cleanupIframe(current);
      }

      if (current.shadowRoot) {
        for (let i = 0; i < current.shadowRoot.children.length; i++) {
          stack.push(current.shadowRoot.children[i]);
        }
      }

      for (let i = 0; i < current.children.length; i++) {
        stack.push(current.children[i]);
      }
    }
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
    handleMutations(mutations, observer);
  });

  mutationObserver.observe(node, OBSERVER_OPTIONS);

  return {
    disconnect: () => {
      mutationObserver.disconnect();

      for (const [iframe, entry] of observedIframes) {
        iframe.removeEventListener("load", entry.onLoad);
      }

      observedIframes.clear();

      for (const [doc, observer] of observedDocuments) {
        observer.disconnect();
        options?.onIframeDocumentRemoved?.(doc);
      }

      observedDocuments.clear();
    },
    observeIframe,
    observeShadowRoot,
  };
}
