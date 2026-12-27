import { AccessibilityNode } from "../createAccessibilityTree";

export function matchesRoles(
  node: AccessibilityNode,
  roles?: Readonly<string[]>,
) {
  if (!roles?.length) {
    return true;
  }

  return roles.includes(node.role);
}

export function matchesAccessibleNameRequirement(
  node: AccessibilityNode,
  rolesRequiringAccessibleName?: Readonly<string[]>,
) {
  if (!rolesRequiringAccessibleName?.includes(node.role)) {
    return true;
  }

  return !!node.accessibleName;
}
