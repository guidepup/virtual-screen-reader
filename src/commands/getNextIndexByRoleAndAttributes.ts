import {
  getIndexByRoleAndAttributes,
  type GetIndexFilters,
} from "./getIndexByRoleAndAttributes";
import type { VirtualCommandArgs } from "./types";

export type GetNextIndexArgs = Omit<VirtualCommandArgs, "container">;

export function getNextIndexByRoleAndAttributes(
  filters: Readonly<GetIndexFilters>
) {
  return function getNextIndexByRoleAndAttributesInner({
    currentIndex,
    tree,
    treeIndex,
  }: GetNextIndexArgs) {
    return getIndexByRoleAndAttributes({
      filters,
      currentIndex,
      direction: 1,
      tree,
      treeIndex,
    });
  };
}
