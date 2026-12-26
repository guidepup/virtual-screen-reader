import { isElement } from "./isElement";
import { isShadowRoot } from "./shadowDom";

export const getElementFromNode = (node: Node): HTMLElement => {
  if (isElement(node)) {
    return node;
  }

  if (isShadowRoot(node)) {
    return node.host as HTMLElement;
  }

  if (node.parentElement) {
    return node.parentElement;
  }

  if (isShadowRoot(node.parentNode)) {
    return node.parentNode.host as HTMLElement;
  }

  return node.parentElement!;
};
