import type { AccessibilityNode } from "./createAccessibilityTree";
import type { AccessibilityTreeIndexFilters } from "./commands/types";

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
        },
      );
    });
  }

  getIndexByNode(node: Node) {
    return this.#nodeIndices.get(node)?.[0] ?? -1;
  }

  // Callers only query nodes already present in the indexed tree.
  getEndIndexByNode(node: Node) {
    return this.#nodeIndices.get(node)!.at(-1)!;
  }

  getRoleByNode(node: Node) {
    return this.#tree[this.getIndexByNode(node)]?.role;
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

  getIndicesByRole(role: string): readonly number[] {
    return this.#roleIndices.get(role) ?? [];
  }

  /** Attribute-only navigation commands always provide at least one attribute. */
  getCandidateIndices(filters: AccessibilityTreeIndexFilters) {
    if (filters.roles) {
      const candidates: number[] = [];

      filters.roles.forEach((role) => {
        this.getIndicesByRole(role).forEach((index) => candidates.push(index));
      });

      return candidates.sort((a, b) => a - b);
    }

    const [name, value] = Object.entries(filters.ariaAttributes)[0]!;

    return this.#attributeIndices.get(name)?.get(value) ?? [];
  }
}
