import type { AccessibilityArena } from "../../../createAccessibilityTree";

export const getLevelFromDocumentStructure = ({
  arena,
  parentIndex,
  role,
}: {
  arena: AccessibilityArena;
  parentIndex: number;
  role: string;
}): string => {
  let level = 1;
  let index = parentIndex;
  while (index !== -1) {
    if (arena.nodes[index].role === role) level++;
    index = arena.nodes[index].parentIndex;
  }
  return `${level}`;
};
