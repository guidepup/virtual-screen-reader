import type { AccessibilityArena } from "../../../createAccessibilityTree";
import { isElement } from "../../../isElement";

type NodeSetInfo = { position: number; size: number };
type CachedNodeSetInfo = { positions: Map<Node, number>; size: number };
const nodeSetInfoCache = new WeakMap<AccessibilityArena, Map<string, CachedNodeSetInfo>>();

function parentByRole(arena: AccessibilityArena, parentIndex: number, role?: string) {
  let index = parentIndex;
  while (index !== -1 && arena.nodes[index].role !== role) index = arena.nodes[index].parentIndex;
  return index === -1 ? arena.rootIndex : index;
}

function nestedChildrenByRole(arena: AccessibilityArena, rootIndex: number, role: string) {
  const result: number[] = [];
  const stack: number[] = [];
  const children = arena.nodes[rootIndex].childIndices;
  for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
  while (stack.length) {
    const index = stack.pop()!;
    const record = arena.nodes[index];
    if (record.role === role) {
      result.push(index);
      continue;
    }
    for (let i = record.childIndices.length - 1; i >= 0; i--) stack.push(record.childIndices[i]);
  }
  return result;
}

function descendantsByName(arena: AccessibilityArena, rootIndex: number, name: string) {
  const result: number[] = [];
  const stack: number[] = [];
  const children = arena.nodes[rootIndex].childIndices;
  for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
  while (stack.length) {
    const index = stack.pop()!;
    const record = arena.nodes[index];
    if (isElement(record.node) && record.node.getAttribute("name") === name) result.push(index);
    for (let i = record.childIndices.length - 1; i >= 0; i--) stack.push(record.childIndices[i]);
  }
  return result;
}

function radioGroup(arena: AccessibilityArena, node: HTMLElement, parentIndex: number) {
  if (node.localName !== "input") {
    return nestedChildrenByRole(arena, parentByRole(arena, parentIndex, "radiogroup"), "radio");
  }
  if (!node.hasAttribute("name")) return [];
  const name = node.getAttribute("name")!;
  if (!name) return [];
  return descendantsByName(arena, parentByRole(arena, parentIndex, "form"), name);
}

export const getSetPositionAndSize = ({
  arena,
  node,
  parentIndex,
  role,
}: {
  arena: AccessibilityArena;
  node: HTMLElement;
  parentIndex: number;
  role: string;
}): NodeSetInfo => {
  if (role === "radio") {
    const set = radioGroup(arena, node, parentIndex);
    return { position: set.findIndex((index) => arena.nodes[index].node === node) + 1, size: set.length };
  }

  const setRoot = role === "treeitem" ? parentByRole(arena, parentIndex, role) : parentIndex;
  const cacheKey = `${setRoot}:${role}`;
  let cache = nodeSetInfoCache.get(arena);
  if (!cache) {
    cache = new Map();
    nodeSetInfoCache.set(arena, cache);
  }
  let cached = cache.get(cacheKey);
  if (!cached) {
    const indices = role === "treeitem"
      ? nestedChildrenByRole(arena, setRoot, role)
      : arena.nodes[setRoot].childIndices.filter((index) => arena.nodes[index].role === role);
    const positions = new Map<Node, number>();
    indices.forEach((index, i) => positions.set(arena.nodes[index].node, i + 1));
    cached = { positions, size: indices.length };
    cache.set(cacheKey, cached);
  }
  return { position: cached.positions.get(node)!, size: cached.size };
};
