import {
  getIndexByRoleAndAttributes,
  type GetIndexFilters,
} from "./getIndexByRoleAndAttributes";
import type { GetNextIndexArgs } from "./getNextIndexByRoleAndAttributes";

type GetPreviousIndexArgs = GetNextIndexArgs;

export function getPreviousIndexByRoleAndAttributes(
  filters: Readonly<GetIndexFilters>,
) {
  return function getPreviousIndexInner({
    currentIndex,
    tree,
    treeIndex,
  }: GetPreviousIndexArgs) {
    return getIndexByRoleAndAttributes({
      filters,
      currentIndex,
      direction: -1,
      tree,
      treeIndex,
    });
  };
}
