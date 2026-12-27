import { getLocalName } from "./getLocalName";
import { isElement } from "./isElement";
import { isHiddenFromAccessibilityTree } from "./isHiddenFromAccessibilityTree";
import type { TreeBuildContext } from "./treeBuildContext";

const DOCUMENT_NODE = 9;

export function isDocument(node: Node | null | undefined): node is Document {
  return !!node && node.nodeType === DOCUMENT_NODE;
}

export function isIframe(
  node: Node | null | undefined,
): node is HTMLIFrameElement {
  return isElement(node) && getLocalName(node) === "iframe";
}

export function getIframeDocument(
  node: Node | null | undefined,
): Document | null {
  if (!isIframe(node)) {
    return null;
  }

  try {
    const doc = node.contentDocument ?? null;

    return doc?.defaultView ? doc : null;
  } catch {
    return null;
  }
}

export function getFrameElement(doc: Document): Element | null {
  try {
    return doc.defaultView?.frameElement ?? null;
  } catch {
    return null;
  }
}

export function getVisibleIframeBody(
  iframeDoc: Document,
  buildContext?: TreeBuildContext,
): HTMLElement | null {
  const iframeBody = iframeDoc.body;

  if (
    !iframeBody ||
    isHiddenFromAccessibilityTree(iframeDoc.documentElement, buildContext) ||
    isHiddenFromAccessibilityTree(iframeBody, buildContext)
  ) {
    return null;
  }

  return iframeBody;
}

export function isIframeDocumentInert(iframeDoc: Document): boolean {
  return (
    Boolean(iframeDoc.documentElement?.hasAttribute("inert")) ||
    Boolean(iframeDoc.body?.hasAttribute("inert"))
  );
}
