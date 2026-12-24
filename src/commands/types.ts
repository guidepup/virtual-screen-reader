import { AccessibilityNode } from "../createAccessibilityTree";

export type AriaAttributes = Record<string, string>;

export interface AccessibilityTreeLookup {
  getIndexByNode(node: Node): number;
  getIndexByNodeAndState(node: AccessibilityNode): number;
  getIndexByParent(node: Node): number;
  getCandidateIndices(
    roles?: readonly string[],
    ariaAttributes?: Readonly<AriaAttributes>
  ): number[] | null;
}

export interface VirtualCommandArgs {
  currentIndex: number;
  container: Node;
  tree: AccessibilityNode[];
  treeIndex?: AccessibilityTreeLookup;
}
