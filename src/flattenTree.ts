import type {
  AccessibilityNode,
  AccessibilityNodeTree,
} from "./createAccessibilityTree";
import type { CachedAttributeLabels } from "./AccessibilityTree";
import { getAccessibleAttributeLabels } from "./getNodeAccessibilityData/getAccessibleAttributeLabels";
import type { HTMLElementWithValue } from "./getNodeAccessibilityData/getAccessibleValue";

export const END_OF_ROLE_PREFIX = "end of";
export const END_OF_NO_ROLE_PREFIX = "end";

const TEXT_NODE = 3;

function shouldIgnoreChildren(tree: AccessibilityNodeTree) {
  const { accessibleName, children, node } = tree;

  if (!accessibleName || children.length > 1) {
    return false;
  }

  if (children.every((child) => child.node.nodeType !== TEXT_NODE)) {
    return false;
  }

  return (
    accessibleName ===
    (
      node.textContent ||
      children[0]?.node.textContent ||
      `${(node as HTMLElementWithValue).value}`
    ).trim()
  );
}

interface TraversalFrame {
  tree: AccessibilityNodeTree;
  parent: AccessibilityNodeTree | null;
  exit: boolean;
  outputStart: number;
  announced: boolean;
  node: AccessibilityNode | null;
}

export function flattenTree(
  container: Node,
  tree: AccessibilityNodeTree,
  parentAccessibilityNodeTree: AccessibilityNodeTree | null,
  labelCache?: WeakMap<AccessibilityNodeTree, CachedAttributeLabels>,
): AccessibilityNode[] {
  const flattenedTree: AccessibilityNode[] = [];
  const stack: TraversalFrame[] = [
    {
      tree,
      parent: parentAccessibilityNodeTree,
      exit: false,
      outputStart: 0,
      announced: false,
      node: null,
    },
  ];

  while (stack.length) {
    const frame = stack.pop()!;

    if (frame.exit) {
      if (frame.announced && flattenedTree.length > frame.outputStart) {
        flattenedTree.push({
          ...frame.node!,
          spokenRole: frame.node!.spokenRole
            ? `${END_OF_ROLE_PREFIX} ${frame.node!.spokenRole}`
            : END_OF_NO_ROLE_PREFIX,
        });
      }

      continue;
    }

    const { children, ...treeNode } = frame.tree;
    treeNode.parentAccessibilityNodeTree = frame.parent;

    let cachedLabels = labelCache?.get(frame.tree);

    if (!cachedLabels) {
      cachedLabels = getAccessibleAttributeLabels({
        ...treeNode,
        container,
      });
      labelCache?.set(frame.tree, cachedLabels);
    }

    const { accessibleAttributeLabels, accessibleAttributeToLabelMap } =
      cachedLabels;

    const node: AccessibilityNode = {
      ...treeNode,
      accessibleAttributeLabels,
      accessibleAttributeToLabelMap,
    };

    const announced =
      !node.isInert &&
      (!!node.accessibleName ||
        !!node.accessibleDescription ||
        node.accessibleAttributeLabels.length > 0 ||
        !!node.spokenRole);

    const ignoreChildren = shouldIgnoreChildren(frame.tree);

    if (announced) {
      flattenedTree.push(node);
    }

    if (!ignoreChildren && children.length) {
      const parentNode = {
        ...node,
        children,
      } as AccessibilityNodeTree;

      stack.push({
        tree: frame.tree,
        parent: frame.parent,
        exit: true,
        outputStart: flattenedTree.length,
        announced,
        node,
      });

      for (let index = children.length - 1; index >= 0; index--) {
        stack.push({
          tree: children[index],
          parent: parentNode,
          exit: false,
          outputStart: 0,
          announced: false,
          node: null,
        });
      }
    }
  }

  return flattenedTree;
}
