import type { AccessibilityNodeTree } from "../../../createAccessibilityTree";
import { getLevelFromDocumentStructure } from "./getLevelFromDocumentStructure";
import { getLocalName } from "../../../getLocalName";
import { getSetPositionAndSize } from "./getSet";
import { hasTreegridAncestor } from "./hasTreegridAncestor";
import { isElement } from "../../../isElement";
import { mapAttributeNameAndValueToLabel } from "../mapAttributeNameAndValueToLabel";

const gridCellRoles = new Set(["columnheader", "gridcell", "rowheader"]);
const gridContainerRoles = new Set(["grid", "treegrid"]);

const hasReadOnlyGridAncestor = (
  tree: AccessibilityNodeTree | null
): boolean => {
  let current = tree;

  while (current) {
    if (gridContainerRoles.has(current.role)) {
      return (
        isElement(current.node) &&
        current.node.getAttribute("aria-readonly") === "true"
      );
    }

    current = current.parentAccessibilityNodeTree ?? null;
  }

  return false;
};

const headingLocalNameToLevelMap: Record<string, string> = {
  h1: "1",
  h2: "2",
  h3: "3",
  h4: "4",
  h5: "5",
  h6: "6",
};

const getNodeSetInfo = ({
  node,
  role,
  tree,
}: {
  node: HTMLElement;
  tree: AccessibilityNodeTree | null;
  role: string;
}) => {
  if (!tree) {
    return null;
  }

  /**
   * When an article is in the context of a feed, the author MAY specify
   * values for aria-posinset and aria-setsize.
   *
   * REF: https://www.w3.org/TR/wai-aria-1.2/#article
   *
   * This is interpreted as the author being allowed to specify a value when
   * nested in a feed, but there are no requirements in the specifications
   * for an article role to expose an implicit value, even within a feed.
   */
  if (role === "article") {
    return null;
  }

  /**
   * While the row role can be used in a table, grid, or treegrid, the semantics
   * of aria-expanded, aria-posinset, aria-setsize, and aria-level are only
   * applicable to the hierarchical structure of an interactive tree grid.
   * Therefore, authors MUST NOT apply aria-expanded, aria-posinset,
   * aria-setsize, and aria-level to a row that descends from a table or grid,
   * and user agents SHOULD NOT expose any of these four properties to assistive
   * technologies unless the row descends from a treegrid.
   *
   * REF: https://www.w3.org/TR/wai-aria-1.2/#row
   */
  if (role === "row" && !hasTreegridAncestor(tree)) {
    return null;
  }

  return getSetPositionAndSize({ node, role, tree });
};

const levelItemRoles = new Set(["listitem", "treeitem"]);

type Mapper = ({
  node,
  tree,
  role,
}: {
  node: HTMLElement;
  tree: AccessibilityNodeTree | null;
  role: string;
}) => string;

const mapHtmlElementAriaToImplicitValue: Record<string, Mapper> = {
  /**
   * Used in Roles:
   *
   * - heading
   * - listitem
   * - row
   *
   * Inherits into Roles:
   *
   * - treeitem
   *
   * REF: https://www.w3.org/TR/wai-aria-1.2/#aria-level
   */
  "aria-level": ({ role, tree, node }) => {
    if (role === "heading") {
      const localName = getLocalName(node);

      return headingLocalNameToLevelMap[localName];
    }

    /**
     * While the row role can be used in a table, grid, or treegrid, the semantics
     * of aria-expanded, aria-posinset, aria-setsize, and aria-level are only
     * applicable to the hierarchical structure of an interactive tree grid.
     * Therefore, authors MUST NOT apply aria-expanded, aria-posinset,
     * aria-setsize, and aria-level to a row that descends from a table or grid,
     * and user agents SHOULD NOT expose any of these four properties to assistive
     * technologies unless the row descends from a treegrid.
     *
     * REF: https://www.w3.org/TR/wai-aria-1.2/#row
     */
    if (role === "row" && hasTreegridAncestor(tree)) {
      return getLevelFromDocumentStructure({
        role,
        tree,
      });
    }

    if (levelItemRoles.has(role)) {
      return getLevelFromDocumentStructure({
        role,
        tree,
      });
    }

    return "";
  },
  "aria-readonly": ({ role, tree }) => {
    if (gridCellRoles.has(role) && hasReadOnlyGridAncestor(tree)) {
      return "true";
    }

    return "";
  },
  /**
   * Used in Roles:
   *
   * - article
   * - listitem
   * - menuitem
   * - option
   * - radio
   * - row
   * - tab
   *
   * Inherits into Roles:
   *
   * - menuitemcheckbox
   * - menuitemradio
   * - treeitem
   *
   * REF: https://www.w3.org/TR/wai-aria-1.2/#aria-posinset
   */
  "aria-posinset": ({ node, tree, role }) => {
    const nodeSetInfo = getNodeSetInfo({ node, role, tree });

    if (!nodeSetInfo?.size) {
      return "";
    }

    return `${nodeSetInfo.position}`;
  },
  /**
   * Used in Roles:
   *
   * - article
   * - listitem
   * - menuitem
   * - option
   * - radio
   * - row
   * - tab
   *
   * Inherits into Roles:
   *
   * - menuitemcheckbox
   * - menuitemradio
   * - treeitem
   *
   * REF: https://www.w3.org/TR/wai-aria-1.2/#aria-setsize
   */
  "aria-setsize": ({ node, tree, role }) => {
    const nodeSetInfo = getNodeSetInfo({ node, role, tree });

    if (!nodeSetInfo?.size) {
      return "";
    }

    return `${nodeSetInfo.size}`;
  },
  /**
   * A `<progress>` or `<meter>` without a `max` attribute has a maximum value
   * of 1, not the default of 100 for the progressbar and meter roles.
   *
   * A `<progress>` without a `value` attribute is indeterminate, so is
   * left with the role default.
   *
   * REFs:
   * - https://www.w3.org/TR/html-aam-1.0/#el-progress
   * - https://html.spec.whatwg.org/multipage/form-elements.html#concept-progress-maximum
   * - https://html.spec.whatwg.org/multipage/form-elements.html#concept-meter-maximum
   */
  "aria-valuemax": ({ node }) => {
    const localName = getLocalName(node);

    if (
      localName === "meter" ||
      (localName === "progress" && node.hasAttribute("value"))
    ) {
      return `${(node as HTMLMeterElement | HTMLProgressElement).max}`;
    }

    return "";
  },
};

export const getLabelFromImplicitHtmlElementValue = ({
  attributeName,
  container,
  node,
  parentAccessibilityNodeTree,
  role,
}: {
  attributeName: string;
  container: Node;
  node: HTMLElement;
  parentAccessibilityNodeTree: AccessibilityNodeTree | null;
  role: string;
}): { label: string; value: string } => {
  const implicitValue = mapHtmlElementAriaToImplicitValue[attributeName]?.({
    node,
    tree: parentAccessibilityNodeTree,
    role,
  });

  if (!implicitValue) {
    return {
      label: "",
      value: "",
    };
  }

  // Every non-empty implicit value maps to a label for its declared ARIA property.
  return {
    label:
      mapAttributeNameAndValueToLabel({
        attributeName,
        attributeValue: implicitValue,
        container,
        node,
      })!,
    value: implicitValue,
  };
};
