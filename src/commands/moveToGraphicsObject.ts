import type {
  AccessibilityNode,
  AccessibilityNodeTree,
} from "../createAccessibilityTree";
import { END_OF_ROLE_PREFIX } from "../flattenTree";
import type { VirtualCommandArgs } from "./types";

// Follow accessible ownership (including aria-owns) through intervening groups.
// A graphics-document establishes a separate navigation context.
function graphicsParent(node: AccessibilityNode | AccessibilityNodeTree) {
  let parent = node.parentAccessibilityNodeTree;

  while (
    parent?.parentAccessibilityNodeTree &&
    parent.role !== "graphics-object" &&
    parent.role !== "graphics-document" &&
    parent.role !== "document"
  ) {
    parent = parent.parentAccessibilityNodeTree;
  }

  return parent;
}

/** https://www.w3.org/TR/graphics-aria-1.0/#graphics-object */
export function moveToGraphicsObject(
  direction: "firstChild" | "parent" | "nextSibling" | "previousSibling",
) {
  return ({ currentIndex, tree, treeIndex }: Required<VirtualCommandArgs>) => {
    const current = tree[currentIndex];

    if (
      !current ||
      (direction !== "firstChild" && current.role !== "graphics-object")
    ) {
      return null;
    }

    const anchor = direction === "parent" ? graphicsParent(current) : current;

    if (!anchor) {
      return null;
    }

    if (direction === "parent" && anchor.role === "graphics-document") {
      return tree[treeIndex.getIndexByNode(anchor.node)];
    }

    const parent = direction === "firstChild" ? current : graphicsParent(anchor);
    const siblings = treeIndex
      .getCandidateIndices({ roles: ["graphics-object"] })
      .map((index) => tree[index])
      .filter(
        (item) =>
          !item.spokenRole.startsWith(END_OF_ROLE_PREFIX) &&
          graphicsParent(item)?.node === parent?.node,
      );

    let position = 0;

    if (direction !== "firstChild") {
      position = siblings.findIndex((item) => item.node === anchor.node);

      if (position === -1) {
        return null;
      }

      if (direction === "nextSibling") {
        position++;
      } else if (direction === "previousSibling") {
        position--;
      }
    }

    const target = siblings[position];

    if (!target) {
      return null;
    }

    let level = 1;
    let ancestor = parent;

    while (ancestor?.role === "graphics-object") {
      level++;
      ancestor = graphicsParent(ancestor);
    }

    // Keep navigation context out of the cached tree and ordinary reading.
    return {
      ...target,
      accessibleAttributeLabels: [
        ...target.accessibleAttributeLabels,
        `level ${level}`,
        `position ${position + 1}`,
        `set size ${siblings.length}`,
      ],
    };
  };
}
