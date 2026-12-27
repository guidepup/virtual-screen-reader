import { ARIARole, roles } from "html-aria";
import { composedContains, getComposedParentElement } from "./shadowDom";
import type { AccessibilityNode } from "./createAccessibilityTree";
import type { AccessibilityTreeIndex } from "./AccessibilityTreeIndex";
import { getAccessibleName } from "./getNodeAccessibilityData/getAccessibleName";
import { getAccessibleValue } from "./getNodeAccessibilityData/getAccessibleValue";
import { getElementFromNode } from "./getElementFromNode";
import { getItemText } from "./getItemText";
import { getRole } from "./getNodeAccessibilityData/getRole";
import { isElement } from "./isElement";
import { isHiddenFromAccessibilityTree } from "./isHiddenFromAccessibilityTree";
import { sanitizeString } from "./sanitizeString";

type ValueOf<T> = T[keyof T];

/**
 * Live region roles:
 *
 * - alert
 * - log
 * - marquee
 * - status
 * - timer
 * - alertdialog
 *
 * Live region attributes:
 *
 * - aria-atomic
 * - aria-busy
 * - aria-live
 * - aria-relevant
 *
 * When live regions are marked as polite, assistive technologies SHOULD
 * announce updates at the next graceful opportunity, such as at the end of
 * speaking the current sentence or when the user pauses typing. When live
 * regions are marked as assertive, assistive technologies SHOULD notify the
 * user immediately.
 *
 * REF:
 *
 * - https://www.w3.org/TR/wai-aria-1.2/#live_region_roles
 * - https://www.w3.org/TR/wai-aria-1.2/#window_roles
 * - https://www.w3.org/TR/wai-aria-1.2/#attrs_liveregions
 * - https://www.w3.org/TR/wai-aria-1.2/#aria-live
 */

export const LIVE = {
  ASSERTIVE: "assertive",
  OFF: "off",
  POLITE: "polite",
};

const RELEVANT = {
  ADDITIONS: "additions",
  ALL: "all",
  REMOVALS: "removals",
  TEXT: "text",
};

const RELEVANT_VALUES = new Set(Object.values(RELEVANT));
const DEFAULT_ATOMIC = false;
const DEFAULT_BUSY = false;
const DEFAULT_LIVE = LIVE.OFF;
const DEFAULT_RELEVANT = [RELEVANT.ADDITIONS, RELEVANT.TEXT];

function getSpokenPhraseForNode(node: Node) {
  return (
    getAccessibleName(node) ||
    getAccessibleValue(node) ||
    // `node.textContent` is only `null` if the `node` is a `document` or a
    // `doctype`. We don't consider either.
    sanitizeString(node.textContent!)
  );
}

function getAllSpokenPhrase({
  addedNodes,
  removedNodes,
  target,
  type,
}: {
  addedNodes: ArrayLike<Node>;
  removedNodes: NodeList;
  target: Node;
  type: MutationRecordType;
}) {
  return [
    ...getAdditionsSpokenPhrase({
      addedNodes,
    }),
    ...getRemovalsSpokenPhrase({
      removedNodes,
    }),
    ...getTextSpokenPhrase({
      addedNodes,
      target,
      type,
    }),
  ];
}

function getAdditionsSpokenPhrase({
  addedNodes,
}: {
  addedNodes: ArrayLike<Node>;
}) {
  return Array.from(addedNodes).filter(isElement).map(getSpokenPhraseForNode);
}

function getRemovalsSpokenPhrase({ removedNodes }: { removedNodes: NodeList }) {
  return Array.from(removedNodes).map(
    (removedNode) => `removal: ${getSpokenPhraseForNode(removedNode)}`,
  );
}

const TEXT_NODE = 3;

/**
 * TODO: When text changes are denoted as relevant, user agents MUST monitor
 * any descendant node change that affects the text alternative computation of
 * the live region as if the accessible name were determined from contents
 * (nameFrom: contents). For example, a text change would be triggered if the
 * HTML alt attribute of a contained image changed. However, no change would be
 * triggered if there was a text change to a node outside the live region, even
 * if that node was referenced (via aria-labelledby) by an element contained in
 * the live region.
 */
function getTextSpokenPhrase({
  addedNodes,
  target,
  type,
}: {
  addedNodes: ArrayLike<Node>;
  target: Node;
  type: MutationRecordType;
}) {
  switch (type) {
    case "childList": {
      if (!addedNodes.length) {
        break;
      }

      return Array.from(addedNodes)
        .filter((node) => node.nodeType === TEXT_NODE)
        .map(getSpokenPhraseForNode);
    }
    case "characterData": {
      return [getSpokenPhraseForNode(target)];
    }
  }

  return [];
}

const relevantToSpokenPhraseMap = {
  [RELEVANT.ADDITIONS]: getAdditionsSpokenPhrase,
  [RELEVANT.ALL]: getAllSpokenPhrase,
  [RELEVANT.REMOVALS]: getRemovalsSpokenPhrase,
  [RELEVANT.TEXT]: getTextSpokenPhrase,
};

const roleToImplicitLiveRegionStatesAndPropertiesMap: Record<
  string,
  { atomic?: boolean; live: ValueOf<typeof LIVE> }
> = {
  alert: {
    atomic: true,
    live: LIVE.ASSERTIVE,
  },
  log: {
    live: LIVE.POLITE,
  },
  marquee: {
    live: LIVE.OFF,
  },
  status: {
    atomic: true,
    live: LIVE.POLITE,
  },
  timer: {
    live: LIVE.OFF,
  },
  alertdialog: {
    atomic: true,
    live: LIVE.ASSERTIVE,
  },
};

function getLiveRegionAttributes(
  {
    container,
    target,
  }: {
    container: Node | null;
    target: Element;
  },
  {
    atomic,
    busy,
    live,
    liveTarget,
    relevant,
  }: {
    atomic?: boolean;
    busy?: boolean;
    live?: ValueOf<typeof LIVE>;
    liveTarget?: Element;
    relevant?: ValueOf<typeof RELEVANT>[];
  } = {},
): {
  atomic: boolean;
  busy: boolean;
  live: ValueOf<typeof LIVE>;
  liveTarget?: Element;
  relevant: ValueOf<typeof RELEVANT>[];
} {
  // TODO: it would be far better if worked with the accessibility tree rather
  // than reconstructing here and making assumptions (though probable) about
  // the allowed roles or inherited presentational roles.
  const accessibleName = getAccessibleName(target);
  const { role } = getRole({
    accessibleName,
    allowedAccessibilityRoles: [],
    inheritedImplicitPresentational: false,
    node: target,
  });

  const implicitAttributes =
    roleToImplicitLiveRegionStatesAndPropertiesMap[role];

  if (typeof atomic === "undefined" && target.hasAttribute("aria-atomic")) {
    atomic = target.getAttribute("aria-atomic") === "true";
  }

  if (target.getAttribute("aria-busy") === "true") {
    busy = true;
  }

  if (typeof live === "undefined" && target.hasAttribute("aria-live")) {
    live = target.getAttribute("aria-live") as ValueOf<typeof LIVE>;
    liveTarget = target;
  }

  if (typeof live === "undefined" && implicitAttributes) {
    live = implicitAttributes.live;
    liveTarget = target;

    if (typeof atomic === "undefined") {
      atomic = implicitAttributes.atomic;
    }
  }

  if (typeof relevant === "undefined" && target.hasAttribute("aria-relevant")) {
    // The `target.hasAttribute("aria-relevant")` check is sufficient to guard
    // against the `target.getAttribute("aria-relevant")` being null.

    relevant = target
      .getAttribute("aria-relevant")!
      .split(" ")
      .filter(
        (token) => !!RELEVANT_VALUES.has(token as ValueOf<typeof RELEVANT>),
      ) as ValueOf<typeof RELEVANT>[];

    if (relevant.includes(RELEVANT.ALL)) {
      relevant = [RELEVANT.ALL];
    }
  }

  if (
    typeof atomic !== "undefined" &&
    typeof busy !== "undefined" &&
    typeof live !== "undefined" &&
    typeof relevant !== "undefined"
  ) {
    return {
      atomic,
      busy,
      live,
      liveTarget,
      relevant,
    };
  }

  const targetAncestor = getComposedParentElement(target);

  if (target === container || targetAncestor === null) {
    return {
      atomic: atomic ?? DEFAULT_ATOMIC,
      busy: busy ?? DEFAULT_BUSY,
      live: live ?? DEFAULT_LIVE,
      liveTarget,
      relevant: relevant ?? DEFAULT_RELEVANT,
    };
  }

  return getLiveRegionAttributes(
    { container, target: targetAncestor },
    {
      atomic,
      busy,
      live,
      liveTarget,
      relevant,
    },
  );
}

/**
 * Alert creation is a separate accessibility event, not a content mutation.
 * https://www.w3.org/TR/wai-aria-1.3/#live_region_roles
 */
export function getInitialAlertSpokenPhrase(
  container: Node,
  tree: AccessibilityNode[],
  treeIndex: AccessibilityTreeIndex,
  index: number,
) {
  const alert = tree[index];

  const { live, busy } = getLiveRegionAttributes({
    container,
    target: getElementFromNode(alert.node),
  });

  if (live === LIVE.OFF || busy) {
    return "";
  }

  const alertText = getItemText(alert);

  if (alertText) {
    return `${live}: ${alertText}`;
  }

  const parts: string[] = [];
  const end = treeIndex.getEndIndexByNode(alert.node);

  for (let i = index + 1; i < end; i++) {
    const node = tree[i];

    if (i !== treeIndex.getIndexByNode(node.node)) {
      continue;
    }

    const text = getItemText(node);

    if (text) {
      parts.push(text);

      const nameFrom = roles[node.role as ARIARole]?.nameFrom;

      if (
        node.childrenPresentational ||
        nameFrom === "contents" ||
        nameFrom === "authorAndContents"
      ) {
        i = treeIndex.getEndIndexByNode(node.node);
      }
    }
  }

  return parts.length ? `${live}: ${parts.join(" ")}` : "";
}

function isPrimedLiveRegion(
  liveTarget: Element,
  container: Node,
  unprimed: ReadonlySet<Node>,
) {
  for (
    let current: Element | null = liveTarget;
    current;
    current = getComposedParentElement(current)
  ) {
    if (
      unprimed.has(current) ||
      current.hasAttribute("inert") ||
      isHiddenFromAccessibilityTree(current)
    ) {
      return false;
    }

    if (current === container) {
      break;
    }
  }

  return true;
}

function isOrContainsInitialAlert(
  node: Node,
  initialAlerts: ReadonlyMap<Node, string>,
) {
  if (initialAlerts.has(node)) {
    return true;
  }

  for (const alertNode of initialAlerts.keys()) {
    if (composedContains(node, alertNode)) {
      return true;
    }
  }

  return false;
}

export function getLiveSpokenPhrase({
  container,
  mutation: { addedNodes, removedNodes, target, type },
  unprimed,
  initialAlerts,
}: {
  container: Node;
  mutation: MutationRecord;
  unprimed: ReadonlySet<Node>;
  initialAlerts: ReadonlyMap<Node, string>;
}): string {
  const targetElement = getElementFromNode(target);

  if (!targetElement) {
    return "";
  }

  const { atomic, busy, live, liveTarget, relevant } = getLiveRegionAttributes({
    container,
    target: targetElement,
  });

  if (
    live === LIVE.OFF ||
    !liveTarget ||
    busy ||
    !isPrimedLiveRegion(liveTarget, container, unprimed)
  ) {
    return "";
  }

  // A new alert has its own announcement, separate from additions to its parent.
  const ordinaryAdditions = initialAlerts.size
    ? Array.from(addedNodes).filter(
        (node) => !isOrContainsInitialAlert(node, initialAlerts),
      )
    : addedNodes;

  if (
    type === "childList" &&
    addedNodes.length > 0 &&
    removedNodes.length === 0 &&
    ordinaryAdditions.length === 0
  ) {
    return "";
  }

  /**
   * TODO: Indicates whether assistive technologies will present all, or only
   * parts of, the changed region based on the change notifications defined by
   * the aria-relevant attribute.
   *
   * REF: https://www.w3.org/TR/wai-aria-1.2/#aria-atomic
   *
   * This indicates that the behaviour of aria-atomic is informed by
   * aria-relevant in some way, which is not explained well by the
   * specification.
   *
   * Given the lack of aria-relevant usage this is perhaps not one to dwell on?
   * REF: https://github.com/w3c/aria/issues/712
   */
  if (atomic) {
    return `${live}: ${getSpokenPhraseForNode(liveTarget)}`;
  }

  const spokenPhrases = relevant
    .flatMap((relevantType) =>
      relevantToSpokenPhraseMap[relevantType]({
        addedNodes: ordinaryAdditions,
        removedNodes,
        target,
        type,
      }),
    )
    .filter(Boolean)
    .join(", ");

  if (!spokenPhrases) {
    return "";
  }

  return `${live}: ${spokenPhrases}`;
}
