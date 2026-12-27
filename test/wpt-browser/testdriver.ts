import {
  type AccessibilityNodeTree,
  createAccessibilityTree,
} from "../../src/createAccessibilityTree";

function findNode(
  tree: AccessibilityNodeTree | null,
  element: Element,
): AccessibilityNodeTree | undefined {
  if (!tree) {
    return undefined;
  }

  if (tree.node === element) {
    return tree;
  }

  for (const child of tree.children) {
    const match = findNode(child, element);

    if (match) {
      return match;
    }
  }
}

declare const test_driver_internal: Record<string, unknown>;

Object.assign(test_driver_internal, {
  async get_computed_label(element: Element) {
    const node = findNode(createAccessibilityTree(document.body), element);

    return node?.accessibleName ?? node?.accessibleValue ?? "";
  },
  async get_computed_role(element: Element) {
    const node = findNode(createAccessibilityTree(document.body), element);

    return node?.role ?? "";
  },
});
