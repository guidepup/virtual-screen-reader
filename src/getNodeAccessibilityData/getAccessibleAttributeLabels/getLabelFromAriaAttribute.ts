import { mapAttributeNameAndValueToLabel } from "./mapAttributeNameAndValueToLabel";

export const getLabelFromAriaAttribute = ({
  attributeName,
  container,
  node,
}: {
  attributeName: string;
  container: Node;
  node: HTMLElement;
}): { label: string; value: string } => {
  // The caller only invokes this after confirming the attribute is present.
  const attributeValue = node.getAttribute(attributeName)!;

  return {
    label:
      mapAttributeNameAndValueToLabel({
        attributeName,
        attributeValue,
        container,
        node,
      }) ?? "",
    value: attributeValue,
  };
};
