import { AccessibilityNode } from "../createAccessibilityTree";

export type AriaAttributes = Record<string, string>;

export type AccessibilityTreeIndexFilters =
  | {
      roles: readonly string[];
      rolesRequiringAccessibleName?: readonly string[];
      ariaAttributes?: never;
    }
  | {
      roles?: never;
      rolesRequiringAccessibleName?: never;
      ariaAttributes: Readonly<AriaAttributes>;
    };

export interface AccessibilityTreeLookup {
  getIndexByNode(node: Node): number;
  getIndexByNodeAndState(node: AccessibilityNode): number;
  getIndexByParent(node: Node): number;
  getCandidateIndices(filters: AccessibilityTreeIndexFilters): number[];
}

export interface VirtualCommandArgs {
  currentIndex: number;
  container: Node;
  tree: AccessibilityNode[];
  treeIndex?: AccessibilityTreeLookup;
}
