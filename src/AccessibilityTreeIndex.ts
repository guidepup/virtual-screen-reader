import type { AccessibilityNode } from "./createAccessibilityTree";
import type { AriaAttributes } from "./commands/types";

export class AccessibilityTreeIndex {
  #tree: AccessibilityNode[];
  #nodeIndices = new Map<Node, number[]>();
  #parentIndices = new Map<Node, number>();
  #roleIndices = new Map<string, number[]>();
  #attributeIndices = new Map<string, Map<string, number[]>>();

  constructor(tree: AccessibilityNode[]) {
    this.#tree = tree;
    tree.forEach((node, index) => {
      const nodeIndices = this.#nodeIndices.get(node.node);

      if (nodeIndices) {
        nodeIndices.push(index);
      } else {
        this.#nodeIndices.set(node.node, [index]);
      }

      if (node.parent && !this.#parentIndices.has(node.parent)) {
        this.#parentIndices.set(node.parent, index);
      }

      const roleIndices = this.#roleIndices.get(node.role);

      if (roleIndices) {
        roleIndices.push(index);
      } else {
        this.#roleIndices.set(node.role, [index]);
      }

      Object.entries(node.accessibleAttributeToLabelMap).forEach(
        ([name, { value }]) => {
          let values = this.#attributeIndices.get(name);

          if (!values) {
            values = new Map<string, number[]>();
            this.#attributeIndices.set(name, values);
          }

          const indices = values.get(value);

          if (indices) {
            indices.push(index);
          } else {
            values.set(value, [index]);
          }
        }
      );
    });
  }

  getIndexByNode(node: Node) {
    return this.#nodeIndices.get(node)?.[0] ?? -1;
  }

  getIndexByNodeAndState(node: AccessibilityNode) {
    const indices = this.#nodeIndices.get(node.node);

    if (!indices) {
      return -1;
    }

    for (const index of indices) {
      const candidate = this.#tree[index];

      if (
        candidate.accessibleDescription === node.accessibleDescription &&
        candidate.accessibleName === node.accessibleName &&
        candidate.accessibleValue === node.accessibleValue &&
        candidate.role === node.role &&
        candidate.spokenRole === node.spokenRole
      ) {
        return index;
      }
    }

    return -1;
  }

  getIndexByParent(node: Node) {
    return this.#parentIndices.get(node) ?? -1;
  }

  getCandidateIndices(
    roles?: readonly string[],
    ariaAttributes?: Readonly<AriaAttributes>
  ) {
    let candidates: number[] | null = null;

    if (roles?.length) {
      const roleCandidates: number[] = [];

      roles.forEach((role) => {
        const indices = this.#roleIndices.get(role);

        if (indices) {
          indices.forEach((index) => roleCandidates.push(index));
        }
      });

      candidates = roleCandidates.sort((a, b) => a - b);
    }

    if (ariaAttributes) {
      Object.entries(ariaAttributes).forEach(([name, value]) => {
        const indices = this.#attributeIndices.get(name)?.get(value) ?? [];

        if (candidates === null || indices.length < candidates.length) {
          candidates = indices;
        }
      });
    }

    return candidates ?? [];
  }
}
