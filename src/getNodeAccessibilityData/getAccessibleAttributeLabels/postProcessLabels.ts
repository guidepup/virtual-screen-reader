import type { AccessibleAttributeToLabelMap } from ".//index";
import { isFocusable } from "../../isFocusable";
import { postProcessAriaValueNow } from "./postProcessAriaValueNow";

const rangeAttributes = [
  "aria-valuemin",
  "aria-valuemax",
  "aria-valuenow",
  "aria-valuetext",
];

const midpointDefaultValueNowRoles = new Set([
  "scrollbar",
  "separator",
  "slider",
]);

const priorityReplacementMap: [string, string][] = [
  ["aria-colindextext", "aria-colindex"],
  ["aria-rowindextext", "aria-rowindex"],
  /**
   * If aria-valuetext is specified, assistive technologies SHOULD render that
   * value instead of the value of aria-valuenow.
   *
   * REF: https://www.w3.org/TR/wai-aria-1.2/#aria-valuetext
   */
  ["aria-valuetext", "aria-valuenow"],
];

export const postProcessLabels = ({
  labels,
  node,
  role,
}: {
  labels: AccessibleAttributeToLabelMap;
  node: HTMLElement;
  role: string;
}) => {
  if (role === "separator" && !isFocusable(node)) {
    for (const attribute of rangeAttributes) {
      delete labels[attribute];
    }
  } else if (
    midpointDefaultValueNowRoles.has(role) &&
    !labels["aria-valuenow"]
  ) {
    const min = parseFloat(labels["aria-valuemin"].value);
    const max = parseFloat(labels["aria-valuemax"].value);
    const midpoint = String((min + max) / 2);

    labels["aria-valuenow"] = {
      label: `current value ${midpoint}`,
      value: midpoint,
    };
  } else if (role === "spinbutton" && !labels["aria-valuenow"]) {
    labels["aria-valuenow"] = {
      label: "current value 0",
      value: "0",
    };
  }

  for (const [preferred, dropped] of priorityReplacementMap) {
    if (labels[preferred] && labels[dropped]) {
      labels[dropped].label = "";
    }
  }

  if (labels["aria-valuenow"]?.label) {
    labels["aria-valuenow"].label = postProcessAriaValueNow({
      value: labels["aria-valuenow"].value,
      min: labels["aria-valuemin"]?.value,
      max: labels["aria-valuemax"]?.value,
      role,
    });
  }

  if (labels["aria-setsize"]?.value === "-1") {
    /**
     * If the total number of items is unknown, authors SHOULD set the value of
     * aria-setsize to -1.
     *
     * REF: https://www.w3.org/TR/wai-aria-1.2/#aria-setsize
     */
    labels["aria-setsize"].label = "set size unknown";
  }

  if (role === "switch" && labels["aria-checked"]?.value === "mixed") {
    /**
     * The switch role does not support the value mixed for aria-checked; user
     * agents MUST treat mixed as false.
     *
     * REF: https://www.w3.org/TR/wai-aria-1.2/#switch
     */
    labels["aria-checked"] = { label: "not checked", value: "false" };
  }

  return labels;
};
