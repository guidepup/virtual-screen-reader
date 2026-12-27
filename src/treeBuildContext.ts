import { getLocalName } from "./getLocalName";
import { isElement } from "./isElement";

const XHTML_NAMESPACE = "http://www.w3.org/1999/xhtml";

const UA_DISPLAY_NONE_TAGS = new Set([
  "datalist",
  "head",
  "link",
  "meta",
  "noframes",
  "param",
  "script",
  "style",
  "template",
  "title",
]);

const UA_EXPLICIT_INLINE_TAGS = new Set(["area", "map", "output", "q"]);

const UA_NON_INLINE_TAGS = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "body",
  "button",
  "caption",
  "center",
  "col",
  "colgroup",
  "dd",
  "details",
  "dialog",
  "div",
  "dl",
  "dt",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hgroup",
  "hr",
  "html",
  "input",
  "layer",
  "legend",
  "li",
  "main",
  "marquee",
  "menu",
  "meter",
  "nav",
  "ol",
  "optgroup",
  "option",
  "p",
  "pre",
  "progress",
  "section",
  "select",
  "summary",
  "table",
  "tbody",
  "td",
  "textarea",
  "tfoot",
  "th",
  "thead",
  "tr",
  "ul",
]);

const LABELABLE_CONSTRUCTORS = [
  "HTMLButtonElement",
  "HTMLInputElement",
  "HTMLMeterElement",
  "HTMLOutputElement",
  "HTMLProgressElement",
  "HTMLSelectElement",
  "HTMLTextAreaElement",
] as const;

const EMPTY_LABELS: readonly HTMLLabelElement[] = Object.freeze([]);

const defaultInlineDisplayByDocument = new WeakMap<Document, string>();

type AccNameOptions = {
  computedStyleSupportsPseudoElements: boolean;
  getComputedStyle: typeof window.getComputedStyle;
};

type StyleRuleLike = {
  cssRules?: CSSRuleList;
  selectorText?: string;
  style?: CSSStyleDeclaration;
  styleSheet?: CSSStyleSheet | null;
};

function collectRelevantSelectors(
  rules: CSSRuleList,
  displaySelectors: string[],
  visibilitySelectors: string[],
) {
  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i] as unknown as StyleRuleLike;
    const nestedRules = rule.styleSheet?.cssRules ?? rule.cssRules;

    if (nestedRules) {
      collectRelevantSelectors(
        nestedRules,
        displaySelectors,
        visibilitySelectors,
      );

      continue;
    }

    if (rule.selectorText && rule.style) {
      if (
        rule.style.getPropertyValue("visibility") !== "" ||
        rule.style.getPropertyValue("all") !== ""
      ) {
        visibilitySelectors.push(rule.selectorText);
      } else if (rule.style.getPropertyValue("display") !== "") {
        displaySelectors.push(rule.selectorText);
      }
    }
  }
}

function createStyleProxy(display: string, visibility: string) {
  return {
    display,
    visibility,
    getPropertyValue(property: string) {
      if (property === "display") {
        return display;
      }

      return property === "visibility" ? visibility : "";
    },
  } as unknown as CSSStyleDeclaration;
}

const VISIBLE_STYLE_CACHE = new Map<string, CSSStyleDeclaration>([
  ["", createStyleProxy("", "visible")],
  ["block", createStyleProxy("block", "visible")],
  ["inline", createStyleProxy("inline", "visible")],
  ["none", createStyleProxy("none", "visible")],
]);

function getStyleProxy(display: string, visibility: string) {
  if (visibility === "visible") {
    return (
      VISIBLE_STYLE_CACHE.get(display) ?? createStyleProxy(display, visibility)
    );
  }

  return createStyleProxy(display, visibility);
}

export class TreeBuildContext {
  #ownerDocument: Document | null;
  #nativeGetComputedStyle: typeof window.getComputedStyle | null;
  #nativeStyleCache = new Map<Element, CSSStyleDeclaration>();
  #nativeStyleElements = new Set<Element>();
  #mustUseNativeStyle = false;
  #hasVisibilityRules = false;
  #scannedDocuments = new Set<Document>();
  #scannedShadowRoots = new Set<ShadowRoot>();
  #labelsByControl: Map<Element, HTMLLabelElement[]> | null = null;
  #defaultInlineDisplay: string | null = null;
  readonly accNameOptions: AccNameOptions;

  constructor(container: Node) {
    this.#ownerDocument =
      container.ownerDocument ??
      (container.nodeType === 9 ? (container as Document) : null);

    if (this.#ownerDocument) {
      this.#scannedDocuments.add(this.#ownerDocument);
    }

    const defaultView = this.#ownerDocument?.defaultView ?? null;

    this.#nativeGetComputedStyle = defaultView?.getComputedStyle
      ? defaultView.getComputedStyle.bind(defaultView)
      : null;

    if (isElement(container) && this.#nativeGetComputedStyle) {
      // Always resolve the root container with native getComputedStyle so
      // inherited visibility or rules matching the container itself are exact.
      this.#nativeStyleElements.add(container);
    }

    if (this.#ownerDocument && this.#nativeGetComputedStyle) {
      this.#scanStyleSheets(
        this.#ownerDocument.styleSheets,
        isElement(container) ? container : this.#ownerDocument,
      );
    }

    this.#indexLabels(container);

    this.accNameOptions = {
      computedStyleSupportsPseudoElements: false,
      getComputedStyle: this.#getComputedStyleForAccName,
    };
  }

  addIframeDocument(iframeDoc: Document) {
    if (this.#scannedDocuments.has(iframeDoc)) {
      return;
    }

    this.#scannedDocuments.add(iframeDoc);

    if (this.#nativeGetComputedStyle) {
      this.#nativeStyleElements.add(iframeDoc.documentElement);

      if (iframeDoc.body) {
        this.#nativeStyleElements.add(iframeDoc.body);
      }

      if (iframeDoc.styleSheets.length) {
        this.#scanStyleSheets(iframeDoc.styleSheets, iframeDoc);
      }
    }

    this.#indexLabelsInRoot(iframeDoc);
  }

  addShadowRoot(shadowRoot: ShadowRoot) {
    if (this.#scannedShadowRoots.has(shadowRoot)) {
      return;
    }

    this.#scannedShadowRoots.add(shadowRoot);

    if (this.#nativeGetComputedStyle) {
      const sheets = shadowRoot.styleSheets ?? shadowRoot.adoptedStyleSheets;

      if (sheets?.length) {
        this.#scanStyleSheets(sheets, shadowRoot);
      }
    }

    this.#indexLabelsInRoot(shadowRoot);
  }

  run<T>(fn: () => T): T {
    const defaultView = this.#ownerDocument?.defaultView as
      | (Record<string, { prototype?: object } | undefined> & Window)
      | null;

    if (!defaultView) {
      return fn();
    }

    const restored: Array<{
      descriptor: PropertyDescriptor;
      proto: object;
    }> = [];

    const getLabelsForElement = (element: Element) =>
      this.#labelsByControl?.get(element) ?? EMPTY_LABELS;

    for (let i = 0; i < LABELABLE_CONSTRUCTORS.length; i++) {
      const proto = defaultView[LABELABLE_CONSTRUCTORS[i]]?.prototype;

      if (!proto) {
        continue;
      }

      const descriptor = Object.getOwnPropertyDescriptor(proto, "labels");

      if (!descriptor?.configurable) {
        continue;
      }

      restored.push({ descriptor, proto });

      Object.defineProperty(proto, "labels", {
        configurable: true,
        enumerable: descriptor.enumerable,
        get(this: Element) {
          return getLabelsForElement(this);
        },
      });
    }

    try {
      return fn();
    } finally {
      for (let i = 0; i < restored.length; i++) {
        const { descriptor, proto } = restored[i];

        Object.defineProperty(proto, "labels", descriptor);
      }
    }
  }

  isHiddenByStyle(element: Element): boolean {
    if (!this.#nativeGetComputedStyle) {
      return false;
    }

    if (
      this.#mustUseNativeStyle ||
      element.namespaceURI !== XHTML_NAMESPACE ||
      this.#nativeStyleElements.has(element)
    ) {
      const style = this.#getNativeComputedStyle(element);

      return style.visibility === "hidden" || style.display === "none";
    }

    if (element.hasAttribute("style")) {
      const inlineStyle = (element as HTMLElement).style;

      if (inlineStyle.all) {
        const style = this.#getNativeComputedStyle(element);

        return style.visibility === "hidden" || style.display === "none";
      }

      if (
        inlineStyle.visibility === "hidden" ||
        inlineStyle.display === "none"
      ) {
        return true;
      }

      if (inlineStyle.display !== "") {
        return false;
      }
    }

    return this.#isUaDisplayNone(element);
  }

  #isUaDisplayNone(element: Element): boolean {
    const localName = getLocalName(element);

    if (UA_DISPLAY_NONE_TAGS.has(localName)) {
      return true;
    }

    if (
      localName === "input" &&
      element.getAttribute("type")?.toLowerCase() === "hidden"
    ) {
      return true;
    }

    if (localName === "dialog" && !element.hasAttribute("open")) {
      return true;
    }

    if (localName === "noscript") {
      return this.#getNativeComputedStyle(element).display === "none";
    }

    return (
      localName === "rp" &&
      Boolean(element.parentElement) &&
      getLocalName(element.parentElement!) === "ruby"
    );
  }

  #getNativeComputedStyle(element: Element): CSSStyleDeclaration {
    const cached = this.#nativeStyleCache.get(element);

    if (cached) {
      return cached;
    }

    const elementView =
      element.ownerDocument && element.ownerDocument !== this.#ownerDocument
        ? element.ownerDocument.defaultView
        : null;
    const style = elementView?.getComputedStyle
      ? elementView.getComputedStyle(element)
      : this.#nativeGetComputedStyle!(element);

    this.#nativeStyleCache.set(element, style);

    return style;
  }

  #getDefaultInlineDisplay(sampleElement: Element): string {
    if (this.#defaultInlineDisplay !== null) {
      return this.#defaultInlineDisplay;
    }

    const cached = this.#ownerDocument
      ? defaultInlineDisplayByDocument.get(this.#ownerDocument)
      : undefined;

    if (cached !== undefined) {
      this.#defaultInlineDisplay = cached;

      return cached;
    }

    const probe = this.#getNativeComputedStyle(sampleElement).display;

    if (this.#ownerDocument) {
      defaultInlineDisplayByDocument.set(this.#ownerDocument, probe);
    }

    this.#defaultInlineDisplay = probe;

    return probe;
  }

  #getInheritedInlineVisibility(element: Element): string {
    let current: Element | null = element;

    while (current) {
      if (current.hasAttribute("style")) {
        const visibility = (current as HTMLElement).style.visibility;

        if (visibility && visibility !== "inherit") {
          return visibility;
        }
      }

      current = current.parentElement;
    }

    return "visible";
  }

  #getComputedStyleForAccName = (element: Element): CSSStyleDeclaration => {
    if (!this.#nativeGetComputedStyle) {
      return getStyleProxy("inline", "visible");
    }

    if (
      this.#mustUseNativeStyle ||
      this.#hasVisibilityRules ||
      element.namespaceURI !== XHTML_NAMESPACE ||
      this.#nativeStyleElements.has(element)
    ) {
      return this.#getNativeComputedStyle(element);
    }

    const inlineStyle = element.hasAttribute("style")
      ? (element as HTMLElement).style
      : null;

    if (inlineStyle?.all) {
      return this.#getNativeComputedStyle(element);
    }

    const visibility = this.#getInheritedInlineVisibility(element);
    const display = inlineStyle?.display || this.#resolveUaDisplay(element);

    return getStyleProxy(display, visibility);
  };

  #resolveUaDisplay(element: Element): string {
    if (this.#isUaDisplayNone(element)) {
      return "none";
    }

    const localName = getLocalName(element);

    if (UA_NON_INLINE_TAGS.has(localName)) {
      return "block";
    }

    if (UA_EXPLICIT_INLINE_TAGS.has(localName)) {
      return "inline";
    }

    return this.#getDefaultInlineDisplay(element);
  }

  #scanStyleSheets(
    styleSheets: StyleSheetList | readonly CSSStyleSheet[],
    queryRoot: Document | Element | ShadowRoot,
  ) {
    if (!styleSheets.length) {
      return;
    }

    const displaySelectors: string[] = [];
    const visibilitySelectors: string[] = [];

    for (let i = 0; i < styleSheets.length; i++) {
      const sheet = styleSheets[i];

      if (sheet.disabled) {
        continue;
      }

      try {
        collectRelevantSelectors(
          sheet.cssRules,
          displaySelectors,
          visibilitySelectors,
        );
      } catch {
        this.#mustUseNativeStyle = true;

        return;
      }
    }

    if (visibilitySelectors.length > 0) {
      this.#hasVisibilityRules = true;
    }

    const allSelectors =
      visibilitySelectors.length > 0
        ? displaySelectors.concat(visibilitySelectors)
        : displaySelectors;

    for (let i = 0; i < allSelectors.length; i++) {
      const selector = allSelectors[i];

      try {
        const matches = queryRoot.querySelectorAll(selector);

        for (let j = 0; j < matches.length; j++) {
          this.#nativeStyleElements.add(matches[j]);
        }
      } catch {
        // Pseudo-element-only selectors (e.g. `.x::before`) cannot hide the
        // host element itself; any other unparseable selector (or selector list
        // mixing pseudo-elements with regular selectors) falls back safely.
        if (!selector.includes("::") || selector.includes(",")) {
          this.#mustUseNativeStyle = true;

          return;
        }
      }
    }
  }

  #indexLabels(container: Node) {
    const root = container.getRootNode?.() ?? this.#ownerDocument ?? container;

    if (root.nodeType === 9 || isElement(root) || root.nodeType === 11) {
      this.#indexLabelsInRoot(root as Document | Element | ShadowRoot);
    }
  }

  #indexLabelsInRoot(root: Document | Element | ShadowRoot) {
    const labelElements =
      "getElementsByTagName" in root
        ? root.getElementsByTagName("label")
        : root.querySelectorAll("label");

    if (labelElements.length === 0) {
      return;
    }

    if (!this.#labelsByControl) {
      this.#labelsByControl = new Map<Element, HTMLLabelElement[]>();
    }

    for (let i = 0; i < labelElements.length; i++) {
      const label = labelElements[i] as HTMLLabelElement;
      const control = label.control;

      if (control) {
        let list = this.#labelsByControl.get(control);

        if (!list) {
          list = [];
          this.#labelsByControl.set(control, list);
        }

        list.push(label);
      }
    }
  }
}
