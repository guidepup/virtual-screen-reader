import type { AccessibilityArena } from "../../createAccessibilityTree";
import { getAttributesByRole } from "./getAttributesByRole";
import { getLabelFromAriaAttribute } from "./getLabelFromAriaAttribute";
import { getLabelFromHtmlEquivalentAttribute } from "./getLabelFromHtmlEquivalentAttribute";
import { getLabelFromImplicitHtmlElementValue } from "./getLabelFromImplicitHtmlElementValue/index";
import { isElement } from "../../isElement";
import { mapAttributeNameAndValueToLabel } from "./mapAttributeNameAndValueToLabel";
import { postProcessLabels } from "./postProcessLabels";

export type AccessibleAttributeToLabelMap = Record<string, { label: string; value: string }>;

export const getAccessibleAttributeLabels = ({
  accessibleValue,
  alternateReadingOrderParents,
  arena,
  container,
  node,
  parentIndex,
  role,
}: {
  accessibleValue: string;
  alternateReadingOrderParents: Node[];
  arena: AccessibilityArena;
  container: Node;
  node: Node;
  parentIndex: number;
  role: string;
}): {
  accessibleAttributeLabels: string[];
  accessibleAttributeToLabelMap: AccessibleAttributeToLabelMap;
} => {
  if (!isElement(node)) return { accessibleAttributeLabels: [], accessibleAttributeToLabelMap: {} };

  const labels: AccessibleAttributeToLabelMap = {};
  const attributes = getAttributesByRole({ accessibleValue, role });
  attributes.forEach(([attributeName, implicitAttributeValue]) => {
    const html = getLabelFromHtmlEquivalentAttribute({ attributeName, container, node });
    if (html.label) {
      labels[attributeName] = { label: html.label, value: html.value };
      return;
    }
    if (node.hasAttribute(attributeName)) {
      const aria = getLabelFromAriaAttribute({ attributeName, container, node });
      if (aria.label) {
        labels[attributeName] = { label: aria.label, value: aria.value };
        return;
      }
    }
    const implicit = getLabelFromImplicitHtmlElementValue({
      attributeName,
      arena,
      container,
      node,
      parentIndex,
      role,
    });
    if (implicit.label) {
      labels[attributeName] = { label: implicit.label, value: implicit.value };
      return;
    }
    const implicitAria = mapAttributeNameAndValueToLabel({
      attributeName,
      attributeValue: implicitAttributeValue,
      container,
      node,
    });
    if (implicitAria) labels[attributeName] = { label: implicitAria, value: implicitAttributeValue ?? "" };
  });

  const accessibleAttributeToLabelMap = postProcessLabels({ labels, role });
  const accessibleAttributeLabels = Object.values(accessibleAttributeToLabelMap)
    .map(({ label }) => label)
    .filter(Boolean);
  if (alternateReadingOrderParents.length) {
    accessibleAttributeLabels.push(
      `${alternateReadingOrderParents.length} previous alternate reading ${alternateReadingOrderParents.length === 1 ? "order" : "orders"}`
    );
  }
  return { accessibleAttributeLabels, accessibleAttributeToLabelMap };
};
