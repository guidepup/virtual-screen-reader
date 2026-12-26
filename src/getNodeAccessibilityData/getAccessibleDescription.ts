import { computeAccessibleDescription } from "dom-accessibility-api";
import { isElement } from "../isElement";
import type { TreeBuildContext } from "../treeBuildContext";

export function getAccessibleDescription(
  node: Node,
  context?: TreeBuildContext,
) {
  return isElement(node)
    ? computeAccessibleDescription(node, context?.accNameOptions).trim()
    : "";
}
