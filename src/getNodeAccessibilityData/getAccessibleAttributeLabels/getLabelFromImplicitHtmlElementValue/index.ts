import type { AccessibilityArena } from "../../../createAccessibilityTree";
import { getLevelFromDocumentStructure } from "./getLevelFromDocumentStructure";
import { getLocalName } from "../../../getLocalName";
import { getSetPositionAndSize } from "./getSet";
import { hasTreegridAncestor } from "./hasTreegridAncestor";
import { mapAttributeNameAndValueToLabel } from "../mapAttributeNameAndValueToLabel";

const headingLocalNameToLevelMap: Record<string, string> = {
  h1: "1", h2: "2", h3: "3", h4: "4", h5: "5", h6: "6",
};
const levelItemRoles = new Set(["listitem", "treeitem"]);

const getNodeSetInfo = ({ arena, node, parentIndex, role }: {
  arena: AccessibilityArena; node: HTMLElement; parentIndex: number; role: string;
}) => {
  if (parentIndex === -1 || role === "article") return null;
  if (role === "row" && !hasTreegridAncestor(arena, parentIndex)) return null;
  return getSetPositionAndSize({ arena, node, parentIndex, role });
};

const mapHtmlElementAriaToImplicitValue: Record<string, (args: {
  arena: AccessibilityArena; node: HTMLElement; parentIndex: number; role: string;
}) => string> = {
  "aria-level": ({ arena, node, parentIndex, role }) => {
    if (role === "heading") return headingLocalNameToLevelMap[getLocalName(node)];
    if (role === "row" && hasTreegridAncestor(arena, parentIndex)) {
      return getLevelFromDocumentStructure({ arena, parentIndex, role });
    }
    if (levelItemRoles.has(role)) return getLevelFromDocumentStructure({ arena, parentIndex, role });
    return "";
  },
  "aria-posinset": ({ arena, node, parentIndex, role }) => {
    const info = getNodeSetInfo({ arena, node, parentIndex, role });
    return info?.size ? `${info.position}` : "";
  },
  "aria-setsize": ({ arena, node, parentIndex, role }) => {
    const info = getNodeSetInfo({ arena, node, parentIndex, role });
    return info?.size ? `${info.size}` : "";
  },
};

export const getLabelFromImplicitHtmlElementValue = ({
  attributeName, arena, container, node, parentIndex, role,
}: {
  attributeName: string; arena: AccessibilityArena; container: Node;
  node: HTMLElement; parentIndex: number; role: string;
}): { label: string; value: string } => {
  const implicitValue = mapHtmlElementAriaToImplicitValue[attributeName]?.({
    arena, node, parentIndex, role,
  });
  return {
    label: mapAttributeNameAndValueToLabel({
      attributeName, attributeValue: implicitValue, container, node,
    }) ?? "",
    value: implicitValue ?? "",
  };
};
