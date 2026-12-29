import { AccessibilityNode } from "./createAccessibilityTree";

const TEXT_LEAF_DUMMY_ROLE = "text";

export function createAriaSnapshot(flattenedTree: AccessibilityNode[]): string {
  let depth = 0;

  const parts = [];

  for (let index = 0; index < flattenedTree.length; index++) {
    const node = flattenedTree[index];

    if (node.spokenRole.startsWith("end of")) {
      depth--;

      continue;
    }

    parts.push(" ".repeat(depth * 4));
    parts.push("- ");
    parts.push(node.spokenRole || TEXT_LEAF_DUMMY_ROLE);

    if (node.accessibleName) {
      parts.push(` "${node.accessibleName}"`);
    }

    const announcedValue =
      node.accessibleName === node.accessibleValue ? "" : node.accessibleValue;

    if (announcedValue) {
      parts.push(` "${announcedValue}"`);
    }

    if (node.accessibleDescription) {
      parts.push(` "${node.accessibleDescription}"`);
    }

    Object.entries(node.accessibleAttributeToLabelMap).forEach(
      ([key, value]) => {
        if (value.value === "false") {
          return;
        }

        if (value.value === "true" || value.value === "") {
          parts.push(` [${key.replace("aria-", "")}]`);

          return;
        }

        parts.push(` [${key.replace("aria-", "")}=${value.value}]`);
      },
    );

    if (
      index + 1 < flattenedTree.length &&
      node.node.contains(flattenedTree[index + 1].node)
    ) {
      parts.push(":");

      depth++;
    }

    parts.push("\n");
  }

  return parts.join("");
}
