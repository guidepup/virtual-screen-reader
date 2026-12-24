import type { AccessibilityArena, AccessibilityNode } from "./createAccessibilityTree";
import { getAccessibleAttributeLabels } from "./getNodeAccessibilityData/getAccessibleAttributeLabels";
import type { HTMLElementWithValue } from "./getNodeAccessibilityData/getAccessibleValue";

export const END_OF_ROLE_PREFIX = "end of";
export const END_OF_NO_ROLE_PREFIX = "end";
const TEXT_NODE = 3;

function getChildIndex(arena: AccessibilityArena, recordIndex: number, offset: number) {
  return arena.childIndices[arena.nodes[recordIndex].childStart + offset];
}

function shouldIgnoreChildren(arena: AccessibilityArena, index: number) {
  const record = arena.nodes[index];
  if (!record.accessibleName || record.childCount > 1) return false;
  let hasNonTextChild = false;
  for (let i = 0; i < record.childCount; i++) {
    if (arena.nodes[getChildIndex(arena, index, i)].node.nodeType !== TEXT_NODE) {
      hasNonTextChild = true;
      break;
    }
  }
  if (hasNonTextChild) return false;
  return record.accessibleName === (
    record.node.textContent || `${(record.node as HTMLElementWithValue).value}`
  ).trim();
}

interface TraversalFrame {
  index: number;
  exit: boolean;
  outputStart: number;
  announced: boolean;
  node: AccessibilityNode | null;
}

export function flattenTree(container: Node, arena: AccessibilityArena): AccessibilityNode[] {
  const flattenedTree: AccessibilityNode[] = [];
  const stack: TraversalFrame[] = [{
    index: arena.rootIndex,
    exit: false,
    outputStart: 0,
    announced: false,
    node: null,
  }];

  while (stack.length) {
    const frame = stack.pop()!;
    const record = arena.nodes[frame.index];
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

    const { accessibleAttributeLabels, accessibleAttributeToLabelMap } =
      getAccessibleAttributeLabels({
        ...record,
        arena,
        parentIndex: record.parentIndex,
        container,
      });

    const node: AccessibilityNode = {
      accessibleDescription: record.accessibleDescription,
      accessibleName: record.accessibleName,
      accessibleValue: record.accessibleValue,
      allowedAccessibilityChildRoles: record.allowedAccessibilityChildRoles,
      alternateReadingOrderParents: record.alternateReadingOrderParents,
      childrenPresentational: record.childrenPresentational,
      isInert: record.isInert,
      node: record.node,
      parentAccessibilityNodeTree: null,
      parent: record.parent,
      parentDialog: record.parentDialog,
      role: record.role,
      spokenRole: record.spokenRole,
      accessibleAttributeLabels,
      accessibleAttributeToLabelMap,
    };

    const announced =
      !node.isInert &&
      (!!node.accessibleName ||
        !!node.accessibleDescription ||
        node.accessibleAttributeLabels.length > 0 ||
        !!node.spokenRole);
    const ignoreChildren = shouldIgnoreChildren(arena, frame.index);
    if (announced) flattenedTree.push(node);

    if (!ignoreChildren && record.childCount) {
      stack.push({
        index: frame.index,
        exit: true,
        outputStart: flattenedTree.length,
        announced,
        node,
      });
      for (let i = record.childCount - 1; i >= 0; i--) {
        stack.push({
          index: getChildIndex(arena, frame.index, i),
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
