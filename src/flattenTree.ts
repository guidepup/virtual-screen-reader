import type { AccessibilityArena, AccessibilityNode } from "./createAccessibilityTree";
import {
  type AccessibleAttributeToLabelMap,
  getAccessibleAttributeLabels,
} from "./getNodeAccessibilityData/getAccessibleAttributeLabels";
import type { HTMLElementWithValue } from "./getNodeAccessibilityData/getAccessibleValue";
import { isElement } from "./isElement";

export const END_OF_ROLE_PREFIX = "end of";
export const END_OF_NO_ROLE_PREFIX = "end";
const TEXT_NODE = 3;
const EMPTY_ACCESSIBLE_ATTRIBUTE_DATA = {
  accessibleAttributeLabels: [],
  accessibleAttributeToLabelMap: {},
} as {
  accessibleAttributeLabels: string[];
  accessibleAttributeToLabelMap: AccessibleAttributeToLabelMap;
};

function shouldIgnoreChildren(arena: AccessibilityArena, index: number) {
  const record = arena.nodes[index];
  if (!record.accessibleName || record.childCount > 1) return false;
  const childIndex = record.firstChildIndex;
  if (childIndex !== -1 && arena.nodes[childIndex].node.nodeType !== TEXT_NODE) return false;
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

    const { accessibleAttributeLabels, accessibleAttributeToLabelMap } = isElement(record.node)
      ? getAccessibleAttributeLabels({
          ...record,
          arena,
          parentIndex: record.parentIndex,
          container,
        })
      : EMPTY_ACCESSIBLE_ATTRIBUTE_DATA;

    const announced =
      !record.isInert &&
      (!!record.accessibleName ||
        !!record.accessibleDescription ||
        accessibleAttributeLabels.length > 0 ||
        !!record.spokenRole);

    const ignoreChildren = shouldIgnoreChildren(arena, frame.index);
    let node: AccessibilityNode | null = null;
    if (announced) {
      node = {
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
      flattenedTree.push(node);
    }

    if (!ignoreChildren && record.childCount) {
      if (node) {
        stack.push({
          index: frame.index,
          exit: true,
          outputStart: flattenedTree.length,
          announced: true,
          node,
        });
      }
      for (
        let childIndex = record.lastChildIndex;
        childIndex !== -1;
        childIndex = arena.nodes[childIndex].previousSiblingIndex
      ) {
        stack.push({
          index: childIndex,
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
