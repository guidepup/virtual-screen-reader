import type {
  AccessibilityTreeIndexFilters,
  AccessibilityTreeLookup,
} from "./types";
import {
  matchesAccessibleAttributes,
  matchesAccessibleNameRequirement,
  matchesRoles,
} from "./nodeMatchers";
import { AccessibilityNode } from "../createAccessibilityTree";
import { END_OF_ROLE_PREFIX } from "../flattenTree";

export type GetIndexFilters = AccessibilityTreeIndexFilters & {
  /** Matches a node with any of these roles only if it has an accessible name */
  rolesRequiringAccessibleName?: Readonly<string[]>;
};

export function getIndexByRoleAndAttributes({
  filters,
  currentIndex,
  direction,
  tree,
  treeIndex,
}: {
  filters: GetIndexFilters;
  currentIndex: number;
  direction: 1 | -1;
  tree: AccessibilityNode[];
  treeIndex: AccessibilityTreeLookup;
}) {
  const candidates = treeIndex.getCandidateIndices(filters);

  if (!candidates.length) {
    return null;
  }

  let low = 0;
  let high = candidates.length;

  while (low < high) {
    const middle = (low + high) >>> 1;

    if (
      direction === 1
        ? candidates[middle] <= currentIndex
        : candidates[middle] < currentIndex
    ) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  const start = direction === 1 ? low : low - 1;

  for (let offset = 0; offset < candidates.length; offset++) {
    const candidatePosition =
      (start + direction * offset + candidates.length) % candidates.length;
    const index = candidates[candidatePosition];
    const node = tree[index];

    if (
      !node.spokenRole.startsWith(END_OF_ROLE_PREFIX) &&
      matchesRoles(node, filters.roles) &&
      matchesAccessibleAttributes(node, filters.ariaAttributes) &&
      matchesAccessibleNameRequirement(
        node,
        filters.rolesRequiringAccessibleName,
      )
    ) {
      return index;
    }
  }

  return null;
}
