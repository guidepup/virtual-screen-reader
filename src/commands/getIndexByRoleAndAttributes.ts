import {
  matchesAccessibleAttributes,
  matchesAccessibleNameRequirement,
  matchesRoles,
} from "./nodeMatchers";
import { AccessibilityNode } from "../createAccessibilityTree";
import type { AriaAttributes } from "./types";
import { END_OF_ROLE_PREFIX } from "../flattenTree";

export interface GetIndexFilters {
  /** Matches a node only if the node has any of these roles */
  roles?: Readonly<string[]>;

  /** Matches a node only if the node has **all** of these aria attributes */
  ariaAttributes?: Readonly<AriaAttributes>;

  /** Matches a node with any of these roles only if it has an accessible name */
  rolesRequiringAccessibleName?: Readonly<string[]>;
}

export function getIndexByRoleAndAttributes({
  filters,
  currentIndex,
  direction,
  tree,
}: {
  filters: GetIndexFilters;
  currentIndex: number;
  direction: 1 | -1;
  tree: AccessibilityNode[];
}) {
  const length = tree.length;

  for (let offset = 1; offset <= length; offset++) {
    const index = ((currentIndex + direction * offset) % length + length) % length;
    const node = tree[index];

    if (
      !node.spokenRole.startsWith(END_OF_ROLE_PREFIX) &&
      matchesRoles(node, filters.roles) &&
      matchesAccessibleAttributes(node, filters.ariaAttributes) &&
      matchesAccessibleNameRequirement(
        node,
        filters.rolesRequiringAccessibleName
      )
    ) {
      return index;
    }
  }

  return null;
}
