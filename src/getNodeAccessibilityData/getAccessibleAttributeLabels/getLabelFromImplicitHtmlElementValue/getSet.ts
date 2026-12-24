import type { AccessibilityArena } from "../../../createAccessibilityTree";
import { isElement } from "../../../isElement";

type NodeSetInfo = { position: number; size: number };
type CachedNodeSetInfo = { positions: Map<Node, number>; size: number };
const nodeSetInfoCache = new WeakMap<AccessibilityArena, Map<string, CachedNodeSetInfo>>();

function childIndex(arena: AccessibilityArena, parentIndex: number, offset: number) {
  return arena.childIndices[arena.nodes[parentIndex].childStart + offset];
}

function parentByRole(arena: AccessibilityArena, parentIndex: number, role?: string) {
  let index = parentIndex;
  while (index !== -1 && arena.nodes[index].role !== role) index = arena.nodes[index].parentIndex;
  return index === -1 ? arena.rootIndex : index;
}

function nestedChildrenByRole(arena: AccessibilityArena, rootIndex: number, role: string) {
  const result: number[] = [];
  const stack: number[] = [];
  const root = arena.nodes[rootIndex];
  for (let i = root.childCount - 1; i >= 0; i--) stack.push(childIndex(arena, rootIndex, i));
  while (stack.length) {
    const index = stack.pop()!;
    const record = arena.nodes[index];
    if (record.role === role) {
      result.push(index);
      continue;
    }
    for (let i = record.childCount - 1; i >= 0; i--) stack.push(childIndex(arena, index, i));
  }
  return result;
}

function descendantsByName(arena: AccessibilityArena, rootIndex: number, name: string) {
  const result: number[] = [];
  const stack: number[] = [];
  const root = arena.nodes[rootIndex];
  for (let i = root.childCount - 1; i >= 0; i--) stack.push(childIndex(arena, rootIndex, i));
  while (stack.length) {
    const index = stack.pop()!;
    const record = arena.nodes[index];
    if (isElement(record.node) && record.node.getAttribute("name") === name) {
      result.push(index);
      continue;
    }
    for (let i = record.childCount - 1; i >= 0; i--) stack.push(childIndex(arena, index, i));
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
    const indices: number[] = [];
    const root = arena.nodes[setRoot];
    if (role === "treeitem") {
      const nested = nestedChildrenByRole(arena, setRoot, role);
      for (let i = 0; i < nested.length; i++) indices.push(nested[i]);
    } else {
      for (let i = 0; i < root.childCount; i++) {
        const index = childIndex(arena, setRoot, i);
        if (arena.nodes[index].role === role) indices.push(index);
      }
    }
    const positions = new Map<Node, number>();
    indices.forEach((index, i) => positions.set(arena.nodes[index].node, i + 1));
    cached = { positions, size: indices.length };
    cache.set(cacheKey, cached);
  }
  return { position: cached.positions.get(node)!, size: cached.size };
};
