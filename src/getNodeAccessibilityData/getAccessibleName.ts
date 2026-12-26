import { computeAccessibleName } from "dom-accessibility-api";
import { isElement } from "../isElement";
import { sanitizeString } from "../sanitizeString";
import type { TreeBuildContext } from "../treeBuildContext";

export function getAccessibleName(
  node: Node,
  context?: TreeBuildContext,
): string {
  // Feature detect AOM support
  if ("computedName" in node) {
    return node.computedName as string;
  }

  return isElement(node)
    ? computeAccessibleName(node, context?.accNameOptions).replace(
        /^[ \t\n\f\r]+|[ \t\n\f\r]+$/g,
        "",
      )
    : // `node.textContent` is only `null` for `document` and `doctype`.

      sanitizeString(node.textContent!);
}
