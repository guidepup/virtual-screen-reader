import {
  getIndexByRoleAndAttributes,
  type GetIndexFilters,
} from "./getIndexByRoleAndAttributes";
import type { GetNextIndexArgs } from "./getNextIndexByRoleAndAttributes";

type GetPreviousIndexArgs = GetNextIndexArgs;

export function getPreviousIndexByRoleAndAttributes(
  filters: Readonly<GetIndexFilters>
) {
  return function getPreviousIndexInner({
    currentIndex,
    tree,
  }: GetPreviousIndexArgs) {
    return getIndexByRoleAndAttributes({
      filters,
      currentIndex,
      direction: -1,
      tree,
    });
  };
}
