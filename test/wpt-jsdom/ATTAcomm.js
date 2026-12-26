const ACCESSIBILITY_API = "ATK";
const ATK_PROPERTY = "property";
const ATK_RESULT = "result";
const ATK_ACCESSIBLE = "accessible";
const ATK_NAME = "name";
const ATK_DESCRIPTION = "description";
const ATK_ROLE = "role";
const ATK_STATES = "states";
const ATK_OBJECT_ATTRIBUTES = "objectAttributes";

const atkRoleToWaiAriaMap = {
  ROLE_NOTIFICATION: "alert",
  ROLE_ALERT: "alertdialog",
  ROLE_EMBEDDED: "application",
  ROLE_ARTICLE: "article",
  ROLE_LANDMARK: [
    "banner",
    "complementary",
    "contentinfo",
    "form",
    "main",
    "navigation",
    "region",
    "search",
    "doc-acknowledgments",
    "doc-afterword",
    "doc-appendix",
    "doc-bibliography",
    "doc-chapter",
    "doc-conclusion",
    "doc-credits",
    "doc-endnotes",
    "doc-epilogue",
    "doc-errata",
    "doc-foreword",
    "doc-glossary",
    "doc-index",
    "doc-introduction",
    "doc-pagelist",
    "doc-part",
    "doc-preface",
    "doc-prologue",
    "doc-toc",
  ],
  ROLE_BLOCK_QUOTE: "blockquote",
  ROLE_PUSH_BUTTON: "button",
  ROLE_TOGGLE_BUTTON: ["button", "switch"],
  ROLE_CAPTION: "caption",
  ROLE_TABLE_CELL: ["cell", "gridcell"],
  ROLE_CHECK_BOX: "checkbox",
  ROLE_STATIC: ["code", "emphasis", "strong", "time"],
  ROLE_COLUMN_HEADER: "columnheader",
  ROLE_COMBO_BOX: "combobox",
  ROLE_COMMENT: ["comment", "note", "doc-notice", "doc-tip"],
  ROLE_DESCRIPTION_VALUE: "definition",
  ROLE_CONTENT_DELETION: "deletion",
  ROLE_DIALOG: ["alertdialog", "dialog"],
  ROLE_LIST: ["directory", "list"],
  ROLE_DOCUMENT_FRAME: ["document", "graphics-document"],
  ROLE_FOOTNOTE: "doc-footnote",
  ROLE_PANEL: [
    "feed",
    "figure",
    "group",
    "radiogroup",
    "rowgroup",
    "graphics-object",
  ],
  ROLE_SECTION: [
    "generic",
    "none",
    "presentation",
    "doc-abstract",
    "doc-colophon",
    "doc-credit",
    "doc-dedication",
    "doc-epigraph",
    "doc-example",
    "doc-pullquote",
    "doc-qna",
  ],
  ROLE_TABLE: ["grid", "table"],
  ROLE_HEADING: ["heading", "doc-subtitle"],
  ROLE_IMAGE: ["image", "img", "doc-cover", "graphics-symbol"],
  ROLE_CONTENT_INSERTION: "insertion",
  ROLE_LINK: ["link", "doc-backlink", "doc-biblioref", "doc-glossref", "doc-noteref"],
  ROLE_LIST_BOX: "listbox",
  ROLE_MENU: ["listbox", "menu"],
  ROLE_LIST_ITEM: ["listitem", "option", "doc-biblioentry", "doc-endnote"],
  ROLE_LOG: "log",
  ROLE_MARK: "mark",
  ROLE_MARQUEE: "marquee",
  ROLE_MATH: "math",
  ROLE_MENU_BAR: "menubar",
  ROLE_MENU_ITEM: ["menuitem", "option"],
  ROLE_CHECK_MENU_ITEM: "menuitemcheckbox",
  ROLE_RADIO_MENU_ITEM: "menuitemradio",
  ROLE_LEVEL_BAR: "meter",
  ROLE_PARAGRAPH: "paragraph",
  ROLE_PROGRESS_BAR: "progressbar",
  ROLE_RADIO_BUTTON: "radio",
  ROLE_TABLE_ROW: "row",
  ROLE_ROW_HEADER: "rowheader",
  ROLE_SCROLL_BAR: "scrollbar",
  ROLE_SEPARATOR: ["separator", "doc-pagebreak"],
  ROLE_SLIDER: "slider",
  ROLE_SPIN_BUTTON: "spinbutton",
  ROLE_STATUSBAR: "status",
  ROLE_SUBSCRIPT: "subscript",
  ROLE_SUGGESTION: "suggestion",
  ROLE_SUPERSCRIPT: "superscript",
  ROLE_PAGE_TAB: "tab",
  ROLE_PAGE_TAB_LIST: "tablist",
  ROLE_SCROLL_PANE: "tabpanel",
  ROLE_DESCRIPTION_TERM: "term",
  ROLE_ENTRY: ["searchbox", "textbox"],
  ROLE_TIMER: "timer",
  ROLE_TOOL_BAR: "toolbar",
  ROLE_TOOL_TIP: "tooltip",
  ROLE_TREE: "tree",
  ROLE_TREE_TABLE: "treegrid",
  ROLE_TREE_ITEM: "treeitem",
  ATK_ROLE_STATIC: "abbr",
  ATK_ROLE_FORM: "form",
};

const atkAttributeNameToWaiAriaMap = {
  activedescendant: "active descendant",
  autocomplete: "",
  colcount: "column count",
  colindex: "column index",
  colindextext: "column index",
  colspan: "column span",
  current: "",
  haspopup: "",
  invalid: "",
  keyshortcuts: "key shortcuts",
  "placeholder-text": "placeholder",
  posinset: "position",
  rowcount: "row count",
  rowindex: "row index",
  rowindextext: "row index",
  rowspan: "row span",
  setsize: "set size",
  sort: "",
  valuemax: "max value",
  valuemin: "min value",
  valuenow: "current value",
  valuetext: "current value",
};

const atkAttributeValueToWaiAriaMap = {
  autocomplete: {
    inline: "autocomplete inlined",
    list: "autocomplete in list",
    both: "autocomplete inlined and in list",
    none: "no autocomplete",
  },
  current: {
    page: "current page",
    step: "current step",
    location: "current location",
    date: "current date",
    time: "current time",
    true: "current item",
    false: "not current item",
  },
  haspopup: {
    true: "has popup menu",
    menu: "has popup menu",
    listbox: "has popup listbox",
    tree: "has popup tree",
    grid: "has popup grid",
    dialog: "has popup dialog",
  },
  invalid: {
    grammar: "grammatical error detected",
    false: "not invalid",
    spelling: "spelling error detected",
    true: "invalid",
  },
  setsize: {
    "-1": "set size unknown",
  },
  sort: {
    ascending: "sorted in ascending order",
    descending: "sorted in descending order",
    none: "no defined sort order",
    other: "non ascending / descending sort order applied",
  },
};

const atkStateCheckers = {
  STATE_ACTIVE: (node) =>
    Boolean(
      node?.accessibleAttributeToLabelMap?.["aria-current"]?.label &&
        node.accessibleAttributeToLabelMap["aria-current"].label !==
          "not current item"
    ),
  STATE_BUSY: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-busy"]?.label === "busy",
  STATE_CHECKABLE: (node) => {
    if (!node?.accessibleAttributeToLabelMap?.["aria-checked"]?.label) {
      return false;
    }

    if (
      node?.accessibleAttributeToLabelMap?.["aria-readonly"]?.label ===
      "read only"
    ) {
      return false;
    }

    if (node?.role === "radio") {
      let ancestor = node.parentAccessibilityNodeTree;
      while (ancestor) {
        if (ancestor.role === "radiogroup") {
          if (
            ancestor.accessibleAttributeToLabelMap?.["aria-readonly"]?.label ===
            "read only"
          ) {
            return false;
          }
          break;
        }
        ancestor = ancestor.parentAccessibilityNodeTree;
      }
    }

    return true;
  },
  STATE_CHECKED: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-checked"]?.label === "checked",
  STATE_ENABLED: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-disabled"]?.label !==
    "disabled",
  STATE_EXPANDABLE: (node) =>
    Boolean(node?.accessibleAttributeToLabelMap?.["aria-expanded"]?.label),
  STATE_EXPANDED: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-expanded"]?.label ===
    "expanded",
  STATE_HAS_POPUP: (node) =>
    Boolean(node?.accessibleAttributeToLabelMap?.["aria-haspopup"]?.label),
  STATE_HORIZONTAL: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-orientation"]?.label ===
    "orientated horizontally",
  STATE_INDETERMINATE: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-checked"]?.label ===
      "partially checked" ||
    node?.accessibleAttributeToLabelMap?.["aria-pressed"]?.label ===
      "partially pressed",
  STATE_INVALID_ENTRY: (node) =>
    Boolean(
      node?.accessibleAttributeToLabelMap?.["aria-invalid"]?.label &&
        node.accessibleAttributeToLabelMap["aria-invalid"].label !==
          "not invalid"
    ),
  STATE_MODAL: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-modal"]?.label === "modal",
  STATE_MULTISELECTABLE: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-multiselectable"]?.label ===
    "multi-selectable",
  STATE_PRESSED: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-pressed"]?.label === "pressed",
  STATE_READ_ONLY: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-readonly"]?.label ===
    "read only",
  STATE_REQUIRED: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-required"]?.label ===
    "required",
  STATE_SELECTABLE: (node) =>
    Boolean(node?.accessibleAttributeToLabelMap?.["aria-selected"]?.label) ||
    ["gridcell", "option", "tab", "treeitem"].includes(node?.role),
  STATE_SELECTED: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-selected"]?.label ===
    "selected",
  STATE_SUPPORTS_AUTOCOMPLETION: (node) =>
    Boolean(
      node?.accessibleAttributeToLabelMap?.["aria-autocomplete"]?.label &&
        node.accessibleAttributeToLabelMap["aria-autocomplete"].label !==
          "no autocomplete"
    ),
  STATE_VERTICAL: (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-orientation"]?.label ===
    "orientated vertically",
};

const atkResultReaders = {
  "atk_value_get_minimum_value()": (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-valuemin"]?.value ?? "",
  "atk_value_get_maximum_value()": (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-valuemax"]?.value ?? "",
  "atk_value_get_current_value()": (node) =>
    node?.accessibleAttributeToLabelMap?.["aria-valuenow"]?.value ?? "",
};

const attributeIgnoreList = [
  "atomic",
  "container-atomic",
  "braillelabel",
  "brailleroledescription",
  "describedby",
  "description",
  "dropeffect",
  "grabbed",
  "hidden",
  "label",
  "labelledby",
  "live",
  "container-live",
  "container-live-role",
  "owns",
  "relevant",
  "container-relevant",
];

let accessibilityTreeCache = null;

function getAccessibilityTree() {
  if (!accessibilityTreeCache) {
    const rawTree = window.createAccessibilityTree(window.document.body);
    accessibilityTreeCache = rawTree
      ? window.flattenTreeWithoutIgnores(window.document.body, rawTree, null)
      : [];
  }

  return accessibilityTreeCache;
}

function getNodeUnderTest(element) {
  return getAccessibilityTree().find(({ node }) => node === element);
}

function wrapAssert(assertionCallback) {
  try {
    assertionCallback();
  } catch (error) {
    console.error(error.message);

    throw error;
  }
}

function matchesObjectAttribute(actualAttributeLabels, mappedExpectedAttribute, mappedExpectedValue) {
  if (
    !mappedExpectedAttribute ||
    mappedExpectedValue.startsWith(mappedExpectedAttribute)
  ) {
    return actualAttributeLabels.some((label) => label === mappedExpectedValue);
  }

  const expectedLabel = `${mappedExpectedAttribute} ${mappedExpectedValue}`.trim();
  return actualAttributeLabels.some(
    (label) =>
      label === expectedLabel ||
      (label.includes(mappedExpectedAttribute) &&
        label.includes(mappedExpectedValue))
  );
}

/**
 * Shim of https://github.com/web-platform-tests/wpt/blob/master/wai-aria/scripts/ATTAcomm.js
 */
class ATTAcommShim {
  constructor({ steps, title }) {
    window.test(() => {
      try {
        for (const step of steps) {
          const element = document.getElementById(step.element ?? "test");

          if (step.type === "attribute") {
            if (element && step.attribute) {
              if (step.value === null || step.value === undefined) {
                element.removeAttribute(step.attribute);
              } else {
                const unquotedValue =
                  typeof step.value === "string"
                    ? step.value.replace(/^"(.*)"$/, "$1")
                    : step.value;
                element.setAttribute(step.attribute, unquotedValue);
              }
              accessibilityTreeCache = null;
            }
            continue;
          }

          const { test } = step;
          const assertions = test?.[ACCESSIBILITY_API] ?? [];

          for (const assertion of assertions) {
            const [matcher, rawName, equality, expected] = assertion;

            if (matcher === ATK_RESULT) {
              const reader = atkResultReaders[rawName];
              if (!reader) {
                console.warn(`Unknown result "${rawName}", skipping...`);
                continue;
              }

              const nodeUnderTest = getNodeUnderTest(element);
              const actual = String(reader(nodeUnderTest));

              if (equality === "is") {
                wrapAssert(() => window.assert_equals(actual, String(expected)));
              } else if (equality === "isNot") {
                wrapAssert(() =>
                  window.assert_not_equals(actual, String(expected))
                );
              }

              continue;
            }

            if (matcher === ATK_PROPERTY) {
              const name =
                rawName === "Description" ? ATK_DESCRIPTION : rawName;
              const nodeUnderTest = getNodeUnderTest(element);

              switch (name) {
                case ATK_ACCESSIBLE: {
                  const actual = String(Boolean(nodeUnderTest));

                  if (equality === "is") {
                    wrapAssert(() => window.assert_equals(actual, expected));
                  } else if (equality === "isNot") {
                    wrapAssert(() =>
                      window.assert_not_equals(actual, expected)
                    );
                  }

                  continue;
                }
                case ATK_NAME: {
                  const actual = nodeUnderTest
                    ? nodeUnderTest.accessibleName ??
                      nodeUnderTest.accessibleValue
                    : "";

                  if (equality === "is") {
                    wrapAssert(() => window.assert_equals(actual, expected));
                  } else if (equality === "isNot") {
                    wrapAssert(() =>
                      window.assert_not_equals(actual, expected)
                    );
                  }

                  continue;
                }
                case ATK_DESCRIPTION: {
                  const actual = nodeUnderTest
                    ? nodeUnderTest.accessibleDescription
                    : "";

                  if (equality === "is") {
                    wrapAssert(() => window.assert_equals(actual, expected));
                  } else if (equality === "isNot") {
                    wrapAssert(() =>
                      window.assert_not_equals(actual, expected)
                    );
                  }

                  continue;
                }
                case ATK_ROLE: {
                  const actual = nodeUnderTest ? nodeUnderTest.role : "";

                  if (equality === "is" || equality === "isNot") {
                    const mappedExpected = atkRoleToWaiAriaMap[expected];

                    if (!mappedExpected) {
                      console.warn(
                        `Unknown expected role "${expected}", skipping...`
                      );

                      continue;
                    }

                    if (equality === "is") {
                      if (Array.isArray(mappedExpected)) {
                        wrapAssert(() =>
                          window.assert_in_array(actual, mappedExpected)
                        );
                      } else {
                        wrapAssert(() =>
                          window.assert_equals(actual, mappedExpected)
                        );
                      }
                    } else {
                      if (Array.isArray(mappedExpected)) {
                        wrapAssert(() =>
                          window.assert_false(mappedExpected.includes(actual))
                        );
                      } else {
                        wrapAssert(() =>
                          window.assert_not_equals(actual, mappedExpected)
                        );
                      }
                    }
                  }

                  continue;
                }
                case ATK_STATES: {
                  const checker = atkStateCheckers[expected];

                  if (!checker) {
                    console.warn(`Unknown state "${expected}", skipping...`);
                    continue;
                  }

                  const hasState = Boolean(nodeUnderTest && checker(nodeUnderTest));

                  if (equality === "contains") {
                    wrapAssert(() =>
                      window.assert_true(
                        hasState,
                        `Expected state ${expected} to be present`
                      )
                    );
                  } else if (equality === "doesNotContain") {
                    wrapAssert(() =>
                      window.assert_false(
                        hasState,
                        `Expected state ${expected} not to be present`
                      )
                    );
                  }

                  continue;
                }
                case ATK_OBJECT_ATTRIBUTES: {
                  const actualRole = nodeUnderTest?.role ?? "";
                  const actualSpokenRole = nodeUnderTest?.spokenRole ?? "";
                  const actualAttributeLabels = [
                    ...(nodeUnderTest?.accessibleAttributeLabels ?? []),
                  ];
                  const actualValue = nodeUnderTest?.accessibleValue ?? "";

                  if (
                    (equality === "contains" ||
                      equality === "doesNotContain") &&
                    expected.startsWith("xml-roles:")
                  ) {
                    const mappedExpected = expected.replace("xml-roles:", "");
                    if (equality === "contains") {
                      wrapAssert(() =>
                        window.assert_equals(actualRole, mappedExpected)
                      );
                    } else {
                      wrapAssert(() =>
                        window.assert_not_equals(actualRole, mappedExpected)
                      );
                    }
                  } else if (
                    equality === "contains" ||
                    equality === "doesNotContain"
                  ) {
                    const colonIndex = expected.indexOf(":");
                    const expectedAttribute =
                      colonIndex === -1
                        ? expected
                        : expected.slice(0, colonIndex);
                    const expectedValue =
                      colonIndex === -1 ? "" : expected.slice(colonIndex + 1);

                    if (expectedAttribute === "roledescription") {
                      const hasRoleDescription =
                        Boolean(actualSpokenRole) &&
                        actualSpokenRole !== actualRole &&
                        actualSpokenRole === expectedValue;
                      if (equality === "contains") {
                        wrapAssert(() =>
                          window.assert_true(
                            hasRoleDescription,
                            `Expected roledescription "${expectedValue}", got spokenRole "${actualSpokenRole}"`
                          )
                        );
                      } else {
                        wrapAssert(() =>
                          window.assert_false(
                            hasRoleDescription,
                            `Expected roledescription "${expectedValue}" not to be exposed`
                          )
                        );
                      }
                      continue;
                    }

                    if (
                      expectedAttribute === "haspopup" &&
                      expectedValue === "false"
                    ) {
                      const hasNoPopup =
                        !nodeUnderTest?.accessibleAttributeToLabelMap?.[
                          "aria-haspopup"
                        ]?.label;
                      if (equality === "contains") {
                        wrapAssert(() =>
                          window.assert_true(
                            hasNoPopup,
                            `Expected objectAttributes to contain haspopup:false`
                          )
                        );
                      } else {
                        wrapAssert(() =>
                          window.assert_false(
                            hasNoPopup,
                            `Expected objectAttributes not to contain haspopup:false`
                          )
                        );
                      }
                      continue;
                    }

                    if (attributeIgnoreList.includes(expectedAttribute)) {
                      console.warn(
                        `Unsupported attribute for testing "${expectedAttribute}", skipping...`
                      );

                      continue;
                    }

                    const mappedExpectedAttribute =
                      atkAttributeNameToWaiAriaMap?.[expectedAttribute] ??
                      expectedAttribute;

                    const mappedExpectedValue =
                      atkAttributeValueToWaiAriaMap?.[expectedAttribute]?.[
                        expectedValue
                      ] ?? expectedValue;

                    if (expectedAttribute === "valuetext") {
                      actualAttributeLabels.push(
                        `current value ${actualValue}`
                      );
                    }

                    const matched = matchesObjectAttribute(
                      actualAttributeLabels,
                      mappedExpectedAttribute,
                      mappedExpectedValue
                    );

                    if (equality === "contains") {
                      wrapAssert(() =>
                        window.assert_true(
                          matched,
                          `Expected objectAttributes to contain ${expected} (labels: ${JSON.stringify(
                            actualAttributeLabels
                          )})`
                        )
                      );
                    } else {
                      wrapAssert(() =>
                        window.assert_false(
                          matched,
                          `Expected objectAttributes not to contain ${expected} (labels: ${JSON.stringify(
                            actualAttributeLabels
                          )})`
                        )
                      );
                    }
                  }

                  continue;
                }
                default: {
                  console.warn(`Unknown property "${rawName}", skipping...`);

                  continue;
                }
              }
            }

            console.warn(`Unknown matcher "${matcher}", skipping...`);

            continue;
          }
        }
      } finally {
        window.done();
      }
    }, title);
  }
}

window.ATTAcomm = ATTAcommShim;
