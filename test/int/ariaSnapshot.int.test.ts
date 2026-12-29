import { ERR_VIRTUAL_MISSING_CONTAINER } from "../../src/errors.js";
import { virtual } from "../../src/index.js";

describe("ariaSnapshot", () => {
  beforeEach(async () => {
    document.body.innerHTML = `
      <span id="label" hidden>Referenced label</span>
      <span id="description" hidden>Referenced description</span>
      <span id="error" hidden>Error details</span>
      <span id="details" hidden>Additional details</span>
      <span id="flow-target" hidden>Alternate reading order target</span>
      <span id="controlled-panel" hidden>Controlled panel</span>

      <div role="button" aria-labelledby="label" aria-describedby="description" aria-description="Direct description" aria-braillelabel="Braille label" aria-brailleroledescription="Braille role" aria-controls="controlled-panel" aria-details="details" aria-flowto="flow-target" aria-owns="owned-item" aria-keyshortcuts="Control+K" aria-dropeffect="move" aria-grabbed="true" aria-disabled="true" aria-expanded="false" aria-haspopup="dialog">Button</div>
      <div role="button" aria-disabled="false">Enabled button</div>
      <div id="owned-item" role="note">Owned note</div>
      <button type="button" disabled="">Disabled button</button>
      <div role="checkbox" aria-checked="mixed">Checkbox</div>
      <div role="checkbox" aria-checked="true">Checked checkbox</div>
      <div role="radio" aria-checked="false">Radio</div>
      <div role="switch" aria-checked="true">Switch</div>
      <div role="button" aria-pressed="false">Unpressed button</div>
      <div role="button" aria-pressed="true">Pressed button</div>
      <div role="dialog" aria-modal="true">Modal dialog</div>
      <div role="dialog" aria-modal="false">Non-modal dialog</div>
      <div role="listbox" aria-multiselectable="false">Single-select listbox</div>
      <div role="textbox" aria-readonly="false" aria-required="false">Optional editable textbox</div>
      <div role="option" aria-selected="false">Unselected option</div>
      <div role="combobox" aria-activedescendant="active-option" aria-autocomplete="both" aria-expanded="true" aria-haspopup="listbox" aria-invalid="true" aria-required="true" aria-readonly="true">Combobox</div>
      <div role="combobox" aria-autocomplete="none" aria-expanded="false">Combobox without autocomplete</div>
      <div role="listbox" aria-multiselectable="true" aria-orientation="vertical">
        <div id="active-option" role="option" aria-selected="true">Active option</div>
      </div>
      <div role="searchbox" aria-autocomplete="inline" aria-placeholder="Search terms">Search</div>
      <div role="textbox" aria-autocomplete="list" aria-placeholder="Text terms" aria-invalid="spelling" aria-errormessage="error">Textbox</div>
      <div role="textbox" aria-invalid="false">Valid textbox</div>
      <div role="heading" aria-level="3">Heading</div>
      <div role="treeitem" aria-level="2" aria-posinset="2" aria-setsize="5" aria-expanded="true">Tree item</div>
      <div role="listitem" aria-posinset="1" aria-setsize="-1">List item</div>
      <div role="grid" aria-colcount="3" aria-rowcount="2" aria-readonly="true">
        <div role="row" aria-rowindex="1" aria-rowindextext="top row">
          <div role="columnheader" aria-colindex="1" aria-rowindex="1" aria-selected="true" aria-sort="ascending">Column</div>
          <div role="gridcell" aria-colindex="2" aria-colindextext="second column" aria-colspan="2" aria-rowspan="1" aria-rowindex="1" aria-rowindextext="top row" aria-selected="true">Cell</div>
        </div>
      </div>
      <div role="button" aria-pressed="mixed">Pressed button</div>
      <div role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" aria-valuetext="halfway">Slider</div>
      <div role="link" aria-current="page">Current page</div>
      <div role="link" aria-current="step">Current step</div>
      <div role="link" aria-current="location">Current location</div>
      <div role="link" aria-current="date">Current date</div>
      <div role="link" aria-current="time">Current time</div>
      <div role="link" aria-current="true">Current item</div>
      <div role="link" aria-current="false">Not current</div>
      <div role="link" aria-details="details">Details link</div>
      <div role="alert" aria-invalid="grammar">Grammar alert</div>
      <div role="button" aria-haspopup="true">Popup button</div>
      <div role="button" aria-haspopup="menu">Menu popup button</div>
      <div role="button" aria-haspopup="tree">Tree popup button</div>
      <div role="button" aria-haspopup="grid">Grid popup button</div>
      <div role="button" aria-haspopup="false">No popup button</div>
      <div role="listbox" aria-orientation="horizontal">Horizontal listbox</div>
      <div role="columnheader" aria-sort="descending">Descending column</div>
      <div role="columnheader" aria-sort="none">Unsorted column</div>
      <div role="columnheader" aria-sort="other">Other sort column</div>
      <div role="progressbar" aria-valuemin="0" aria-valuemax="10" aria-valuenow="5">Progress</div>
      <div role="meter" aria-valuemin="0" aria-valuemax="10" aria-valuenow="8">Meter</div>
      <div role="log" aria-atomic="true" aria-live="polite" aria-relevant="additions text" aria-busy="true" aria-roledescription="activity log">Log entry</div>
      <div role="log" aria-busy="false">Idle log</div>
      <div role="region" aria-label="Labelled region">Region</div>
      <div role="alert" aria-hidden="true">Hidden alert</div>
      ${[
        "button",
        "checkbox",
        "combobox",
        "grid",
        "gridcell",
        "link",
        "listbox",
        "menu",
        "menubar",
        "menuitem",
        "menuitemcheckbox",
        "menuitemradio",
        "option",
        "progressbar",
        "radio",
        "radiogroup",
        "row",
        "scrollbar",
        "searchbox",
        "separator",
        "slider",
        "spinbutton",
        "switch",
        "tab",
        "tablist",
        "tabpanel",
        "textbox",
        "tree",
        "treegrid",
        "treeitem",
        "application",
        "article",
        "blockquote",
        "caption",
        "cell",
        "code",
        "columnheader",
        "comment",
        "definition",
        "deletion",
        "directory",
        "document",
        "emphasis",
        "feed",
        "figure",
        "generic",
        "heading",
        "image",
        "img",
        "insertion",
        "list",
        "listitem",
        "mark",
        "math",
        "meter",
        "none",
        "note",
        "paragraph",
        "presentation",
        "rowgroup",
        "rowheader",
        "sectionfooter",
        "sectionheader",
        "strong",
        "subscript",
        "suggestion",
        "superscript",
        "table",
        "term",
        "time",
        "toolbar",
        "tooltip",
        "banner",
        "complementary",
        "contentinfo",
        "form",
        "main",
        "navigation",
        "region",
        "search",
        "alert",
        "log",
        "marquee",
        "status",
        "timer",
        "alertdialog",
        "dialog",
        "graphics-document",
        "graphics-object",
        "graphics-symbol",
        "doc-abstract",
        "doc-acknowledgments",
        "doc-afterword",
        "doc-appendix",
        "doc-backlink",
        "doc-biblioentry",
        "doc-bibliography",
        "doc-biblioref",
        "doc-chapter",
        "doc-colophon",
        "doc-conclusion",
        "doc-cover",
        "doc-credit",
        "doc-credits",
        "doc-dedication",
        "doc-endnote",
        "doc-endnotes",
        "doc-epigraph",
        "doc-epilogue",
        "doc-errata",
        "doc-example",
        "doc-footnote",
        "doc-foreword",
        "doc-glossary",
        "doc-glossref",
        "doc-index",
        "doc-introduction",
        "doc-noteref",
        "doc-notice",
        "doc-pagebreak",
        "doc-pagefooter",
        "doc-pageheader",
        "doc-pagelist",
        "doc-part",
        "doc-preface",
        "doc-prologue",
        "doc-pullquote",
        "doc-qna",
        "doc-subtitle",
        "doc-tip",
        "doc-toc",
      ]
        .map((role) => `<div role="${role}">${role}</div>`)
        .join("\n")}
    `;
  });

  afterEach(async () => {
    document.body.innerHTML = "";
  });

  it("should throw if started without a configuration object", () => {
    expect(() => virtual.ariaSnapshot()).toThrow(ERR_VIRTUAL_MISSING_CONTAINER);
  });

  it("should generate a YAML aria snapshot for the provided container", () => {
    expect(virtual.ariaSnapshot({ container: document.body })).
toMatchInlineSnapshot(`
"- document:
    - button "Referenced label" "Referenced description" [controls=controlled-panel] [details=details] [disabled] [flowto=flow-target] [haspopup=dialog] [keyshortcuts=Control+K]:
        - text "Button"
        - text "Owned note"
    - button "Enabled button"
    - button "Disabled button" [disabled]
    - checkbox "Checkbox" [checked=mixed]
    - checkbox "Checked checkbox" [checked]
    - radio "Radio" [posinset=1] [setsize=2]
    - switch "Switch" [checked]
    - button "Unpressed button"
    - button "Pressed button" [pressed]
    - dialog [modal]:
        - text "Modal dialog"
    - dialog:
        - text "Non-modal dialog"
    - listbox [orientation=vertical]:
        - text "Single-select listbox"
    - textbox:
        - text "Optional editable textbox"
    - option "Unselected option" [posinset=1] [setsize=2]
    - combobox "Combobox" [expanded] [haspopup=listbox] [activedescendant=active-option] [autocomplete=both] [invalid] [readonly] [required]:
        - text "Combobox"
    - combobox "Combobox without autocomplete" [haspopup=listbox] [autocomplete=none]:
        - text "Combobox without autocomplete"
    - listbox [orientation=vertical] [multiselectable]:
        - option "Active option" [selected] [posinset=1] [setsize=1]
    - searchbox [autocomplete=inline] [placeholder=Search terms]:
        - text "Search"
    - textbox [autocomplete=list] [errormessage=error] [invalid=spelling] [placeholder=Text terms]:
        - text "Textbox"
    - textbox:
        - text "Valid textbox"
    - heading "Heading" [level=3]
    - treeitem "Tree item" [expanded] [level=2] [posinset=2] [setsize=5]
    - listitem [level=1] [posinset=1] [setsize=-1]:
        - text "List item"
    - grid [colcount=3] [readonly] [rowcount=2]:
        - row "Column Cell" [rowindex=1] [rowindextext=top row]:
            - columnheader "Column" [colindex=1] [readonly] [rowindex=1] [selected] [sort=ascending]
            - gridcell "Cell" [colindex=2] [colindextext=second column] [colspan=2] [readonly] [rowindex=1] [rowindextext=top row] [rowspan=1] [selected]
    - button "Pressed button" [pressed=mixed]
    - slider [orientation=horizontal] [valuemax=100] [valuemin=0] [valuenow=50] [valuetext=halfway]:
        - text "Slider"
    - link "Current page" [current=page]
    - link "Current step" [current=step]
    - link "Current location" [current=location]
    - link "Current date" [current=date]
    - link "Current time" [current=time]
    - link "Current item" [current]
    - link "Not current"
    - link "Details link" [details=details]
    - alert:
        - text "Grammar alert"
    - button "Popup button" [haspopup]
    - button "Menu popup button" [haspopup=menu]
    - button "Tree popup button" [haspopup=tree]
    - button "Grid popup button" [haspopup=grid]
    - button "No popup button"
    - listbox [orientation=horizontal]:
        - text "Horizontal listbox"
    - columnheader "Descending column" [sort=descending]
    - columnheader "Unsorted column" [sort=none]
    - columnheader "Other sort column" [sort=other]
    - progressbar [valuemax=10] [valuemin=0] [valuenow=5]:
        - text "Progress"
    - meter [valuemax=10] [valuemin=0] [valuenow=8]:
        - text "Meter"
    - activity log [busy]:
        - text "Log entry"
    - log:
        - text "Idle log"
    - region "Labelled region":
        - text "Region"
    - button "button"
    - checkbox "checkbox"
    - combobox "combobox" [haspopup=listbox]:
        - text "combobox"
    - grid:
        - text "grid"
    - gridcell "gridcell"
    - link "link"
    - listbox [orientation=vertical]:
        - text "listbox"
    - menu [orientation=vertical]:
        - text "menu"
    - menubar [orientation=horizontal]:
        - text "menubar"
    - menuitem "menuitem" [posinset=1] [setsize=1]
    - menuitemcheckbox "menuitemcheckbox" [posinset=1] [setsize=1]
    - menuitemradio "menuitemradio" [posinset=1] [setsize=1]
    - option "option" [posinset=2] [setsize=2]
    - progressbar [valuemax=100] [valuemin=0]:
        - text "progressbar"
    - radio "radio" [posinset=2] [setsize=2]
    - radiogroup:
        - text "radiogroup"
    - row "row"
    - scrollbar [orientation=vertical] [valuemax=100] [valuemin=0] [valuenow=50]:
        - text "scrollbar"
    - searchbox:
        - text "searchbox"
    - separator [orientation=horizontal]:
        - text "separator"
    - slider [orientation=horizontal] [valuemax=100] [valuemin=0] [valuenow=50]:
        - text "slider"
    - spinbutton [valuenow=0]:
        - text "spinbutton"
    - switch "switch"
    - tab "tab" [posinset=1] [setsize=1]
    - tablist [orientation=horizontal]:
        - text "tablist"
    - tabpanel:
        - text "tabpanel"
    - textbox:
        - text "textbox"
    - tree [orientation=vertical]:
        - text "tree"
    - treegrid:
        - text "treegrid"
    - treeitem "treeitem" [level=1] [posinset=2] [setsize=2]
    - application:
        - text "application"
    - article:
        - text "article"
    - blockquote:
        - text "blockquote"
    - caption:
        - text "caption"
    - cell "cell"
    - code:
        - text "code"
    - columnheader "columnheader"
    - comment [posinset=1] [setsize=1]:
        - text "comment"
    - definition:
        - text "definition"
    - deletion:
        - text "deletion"
    - list:
        - text "directory"
    - document:
        - text "document"
    - emphasis:
        - text "emphasis"
    - feed:
        - text "feed"
    - figure:
        - text "figure"
    - text "generic"
    - heading "heading" [level=2]
    - image:
        - text "image"
    - image:
        - text "img"
    - insertion:
        - text "insertion"
    - list:
        - text "list"
    - listitem [level=1] [posinset=2] [setsize=2]:
        - text "listitem"
    - mark:
        - text "mark"
    - math:
        - text "math"
    - meter [valuemax=100] [valuemin=0]:
        - text "meter"
    - text "none"
    - note:
        - text "note"
    - paragraph:
        - text "paragraph"
    - text "presentation"
    - rowgroup:
        - text "rowgroup"
    - rowheader "rowheader"
    - sectionfooter:
        - text "sectionfooter"
    - sectionheader:
        - text "sectionheader"
    - strong:
        - text "strong"
    - subscript:
        - text "subscript"
    - suggestion:
        - text "suggestion"
    - superscript:
        - text "superscript"
    - table:
        - text "table"
    - term:
        - text "term"
    - time:
        - text "time"
    - toolbar [orientation=horizontal]:
        - text "toolbar"
    - tooltip "tooltip"
    - banner:
        - text "banner"
    - complementary:
        - text "complementary"
    - contentinfo:
        - text "contentinfo"
    - text "form"
    - main:
        - text "main"
    - navigation:
        - text "navigation"
    - text "region"
    - search:
        - text "search"
    - alert:
        - text "alert"
    - log:
        - text "log"
    - marquee:
        - text "marquee"
    - status:
        - text "status"
    - timer:
        - text "timer"
    - alertdialog:
        - text "alertdialog"
    - dialog:
        - text "dialog"
    - graphics-document:
        - text "graphics-document"
    - graphics-object:
        - text "graphics-object"
    - graphics-symbol:
        - text "graphics-symbol"
    - doc-abstract:
        - text "doc-abstract"
    - doc-acknowledgments:
        - text "doc-acknowledgments"
    - doc-afterword:
        - text "doc-afterword"
    - doc-appendix:
        - text "doc-appendix"
    - doc-backlink:
        - text "doc-backlink"
    - doc-biblioentry [posinset=1] [setsize=1]:
        - text "doc-biblioentry"
    - doc-bibliography:
        - text "doc-bibliography"
    - doc-biblioref:
        - text "doc-biblioref"
    - doc-chapter:
        - text "doc-chapter"
    - doc-colophon:
        - text "doc-colophon"
    - doc-conclusion:
        - text "doc-conclusion"
    - doc-cover:
        - text "doc-cover"
    - doc-credit:
        - text "doc-credit"
    - doc-credits:
        - text "doc-credits"
    - doc-dedication:
        - text "doc-dedication"
    - doc-endnote [posinset=1] [setsize=1]:
        - text "doc-endnote"
    - doc-endnotes:
        - text "doc-endnotes"
    - doc-epigraph:
        - text "doc-epigraph"
    - doc-epilogue:
        - text "doc-epilogue"
    - doc-errata:
        - text "doc-errata"
    - doc-example:
        - text "doc-example"
    - doc-footnote:
        - text "doc-footnote"
    - doc-foreword:
        - text "doc-foreword"
    - doc-glossary:
        - text "doc-glossary"
    - doc-glossref:
        - text "doc-glossref"
    - doc-index:
        - text "doc-index"
    - doc-introduction:
        - text "doc-introduction"
    - doc-noteref:
        - text "doc-noteref"
    - doc-notice:
        - text "doc-notice"
    - doc-pagebreak:
        - text "doc-pagebreak"
    - doc-pagefooter:
        - text "doc-pagefooter"
    - doc-pageheader:
        - text "doc-pageheader"
    - doc-pagelist:
        - text "doc-pagelist"
    - doc-part:
        - text "doc-part"
    - doc-preface:
        - text "doc-preface"
    - doc-prologue:
        - text "doc-prologue"
    - doc-pullquote:
        - text "doc-pullquote"
    - doc-qna:
        - text "doc-qna"
    - doc-subtitle:
        - text "doc-subtitle"
    - doc-tip:
        - text "doc-tip"
    - doc-toc:
        - text "doc-toc"
"
`);
  });
});
