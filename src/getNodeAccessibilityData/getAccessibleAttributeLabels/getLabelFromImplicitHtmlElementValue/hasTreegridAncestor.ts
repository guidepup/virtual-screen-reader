import type { AccessibilityArena } from "../../../createAccessibilityTree";

export const hasTreegridAncestor = (arena: AccessibilityArena, parentIndex: number): boolean => {
  let index = parentIndex;
  while (index !== -1) {
    if (arena.nodes[index].role === "treegrid") return true;
    index = arena.nodes[index].parentIndex;
  }
  return false;
};
