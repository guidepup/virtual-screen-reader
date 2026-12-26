# Specification Requirements

## ACCNAME 1.2

https://www.w3.org/TR/accname-1.2/

### Requirements

#### Conformance

https://www.w3.org/TR/accname-1.2/#conformance

> Normative sections provide requirements that authors, user agents and assistive technologies MUST follow for an implementation to conform to this specification.

## CORE-AAM 1.2

https://www.w3.org/TR/core-aam-1.2/

### Requirements

#### Conformance

https://www.w3.org/TR/core-aam-1.2/#conformance

> Normative sections provide requirements that user agents and assistive technologies MUST follow for an implementation to conform to this specification.

#### Reverse Relations

https://www.w3.org/TR/core-aam-1.2/#mapping_additional_relations_reverse_relations

> Assistive technology SHOULD provide such a method.

#### ariaNotify

https://www.w3.org/TR/core-aam-1.2/#ariaNotify

> Assistive technologies MUST determine the language of the announcement by taking the first valid BCP 47 language tag from the following sources:
>
> 1. The node's nearest ancestor element's `lang` attribute (including node itself).
> 2. The document element's `lang` attribute (including when called on the document).
> 3. A user agent or platform default.
>
> Assistive technologies MUST present the announcement using that language (for example, voice, pronunciation rules, braille table).

## DPUB-AAM 1.1

https://www.w3.org/TR/dpub-aam-1.1/

### Requirements

#### Conformance

https://www.w3.org/TR/dpub-aam-1.1/#conformance

> Normative sections provide requirements that user agents and assistive technologies MUST follow for an implementation to conform to this specification.

## DPUB-ARIA 1.1

https://www.w3.org/TR/dpub-aria-1.1/

### Requirements

#### Conformance

https://www.w3.org/TR/dpub-aria-1.1/#conformance

> Normative sections provide requirements that authors, user agents and assistive technologies MUST follow for an implementation to conform to this specification.

#### doc-pagefooter (role)

https://www.w3.org/TR/dpub-aria-1.1/#doc-pagefooter

> Assistive technologies MAY allow the user to read the document content continuously without interruption from the page footer.

#### doc-pageheader (role)

https://www.w3.org/TR/dpub-aria-1.1/#doc-pageheader

> Assistive technologies MAY allow the user to read the document content continuously without interruption from the page header.

## GRAPHICS-AAM 1.0

https://www.w3.org/TR/graphics-aam-1.0/

### Requirements

#### Conformance

https://www.w3.org/TR/graphics-aam-1.0/#conformance

> Normative sections provide requirements that user agents and assistive technologies MUST follow for an implementation to conform to this specification.

## GRAPHICS-ARIA 1.0

https://www.w3.org/TR/graphics-aria-1.0/

### Requirements

#### Conformance

https://www.w3.org/TR/graphics-aria-1.0/#conformance

> Normative sections provide requirements that authors, user agents and assistive technologies MUST follow for an implementation to conform to this specification.

#### graphics-document (role)

https://www.w3.org/TR/graphics-aria-1.0/#graphics-document

> Assistive technologies SHOULD take this into consideration when supporting navigation of the graphic.
>
> Accessibility technologies that re-format or re-style a document SHOULD NOT alter the layout of a graphics-document except in ways that are consistent with the semantic roles and relationships of its content.

#### graphics-object (role)

https://www.w3.org/TR/graphics-aria-1.0/#graphics-object

> Assistive technologies SHOULD provide a way for users, particularly non-visual users, to navigate the nested structure of objects in a hierarchical manner, similar to nested lists.

## HTML-AAM 1.0

https://www.w3.org/TR/html-aam-1.0/

### Requirements

#### Conformance

https://www.w3.org/TR/html-aam-1.0/#conformance

> Normative sections provide requirements that user agents and assistive technologies MUST follow for an implementation to conform to this specification.

#### sectionfooter (role)

https://www.w3.org/TR/html-aam-1.0/#el-footer

> Assistive technology MAY not expose the sectionfooter role if the element:
>
> - has no accessible name
> - is not keyboard focusable
> - has no other global ARIA attributes or HTML attributes that expose information to the user agent's accessibility tree.

#### sectionheader (role)

https://www.w3.org/TR/html-aam-1.0/#el-header

> Assistive technology MAY not expose the sectionheader role if the element:
>
> - has no accessible name
> - is not keyboard focusable
> - has no other global ARIA attributes or HTML attributes that expose information to the user agent's accessibility tree.

## SVG-AAM 1.0

https://www.w3.org/TR/svg-aam-1.0/

## WAI-ARIA 1.3

https://www.w3.org/TR/wai-aria-1.3/

### Requirements

#### Conformance

https://www.w3.org/TR/wai-aria-1.3/#conformance

> Normative sections provide requirements that authors, user agents and assistive technologies MUST follow for an implementation to conform to this specification.

#### application (role)

https://www.w3.org/TR/wai-aria-1.3/#application

> When a user navigates into an element with role application, assistive technologies that intercept standard input events SHOULD switch to a mode that passes most or all standard input events through to the web application.

#### article (role)

https://www.w3.org/TR/wai-aria-1.3/#article

> When the user navigates to an element assigned the role of article, assistive technologies that typically intercept standard keyboard events SHOULD switch to document browsing mode, as opposed to passing keyboard events through to the web application.

#### banner (role)

https://www.w3.org/TR/wai-aria-1.3/#banner

> Assistive technologies SHOULD enable users to quickly navigate to elements with role banner.

#### complementary (role)

https://www.w3.org/TR/wai-aria-1.3/#complementary

> Assistive technologies SHOULD enable users to quickly navigate to elements with role complementary.

#### contentinfo (role)

https://www.w3.org/TR/wai-aria-1.3/#contentinfo

> Assistive technologies SHOULD enable users to quickly navigate to elements with role contentinfo.

#### dialog (role)

https://www.w3.org/TR/wai-aria-1.3/#dialog

> Assistive technology SHOULD give precedence to exposing author defined dialog accessible descriptions when a dialog is invoked and user focus is moved to a descendant of the dialog element.

#### document (role)

https://www.w3.org/TR/wai-aria-1.3/#document

> When user agent focus moves to an element assigned the role of document, assistive technologies having a reading mode for browsing static content MAY switch to that reading mode and intercept standard input events, such as Up or Down arrow keyboard events, to control the reading cursor.

#### feed (role)

https://www.w3.org/TR/wai-aria-1.3/#feed

> When an assistive technology reading cursor moves from one article to another, assistive technologies SHOULD set user agent focus on the article that contains the reading cursor.
>
> If the reading cursor lands on a focusable element inside the article, the assistive technology MAY set focus on that element in lieu of setting focus on the containing article.

#### figure (role)

https://www.w3.org/TR/wai-aria-1.3/#figure

> Assistive technologies SHOULD enable users to quickly navigate to figures.

#### form (role)

https://www.w3.org/TR/wai-aria-1.3/#form

> Assistive technologies SHOULD enable users to quickly navigate to elements with role form.

#### landmark (role)

https://www.w3.org/TR/wai-aria-1.3/#landmark

> Assistive technologies SHOULD enable users to quickly navigate to landmark regions.

#### main (role)

https://www.w3.org/TR/wai-aria-1.3/#main

> Assistive technologies SHOULD enable users to quickly navigate to elements with role main.

#### navigation (role)

https://www.w3.org/TR/wai-aria-1.3/#navigation

> Assistive technologies SHOULD enable users to quickly navigate to elements with role navigation.

#### region (role)

https://www.w3.org/TR/wai-aria-1.3/#region

> Assistive technologies SHOULD enable users to quickly navigate to elements with role region.

#### search (role)

https://www.w3.org/TR/wai-aria-1.3/#search

> Assistive technologies SHOULD enable users to quickly navigate to elements with role search.

#### status (role)

https://www.w3.org/TR/wai-aria-1.3/#status

> Assistive technologies MAY reserve some cells of a Braille display to render the status.

#### widget (role)

https://www.w3.org/TR/wai-aria-1.3/#widget

> When the user navigates an element assigned any of the non-abstract subclass roles of widget, assistive technologies that typically intercept standard keyboard events SHOULD switch to an application browsing mode, and pass keyboard events through to the web application.

#### aria-braillelabel

https://www.w3.org/TR/wai-aria-1.3/#aria-braillelabel

> Assistive technologies SHOULD use the value of aria-braillelabel when presenting the accessible name of an element in Braille, but SHOULD NOT change other functionality. For example, an assistive technology that provides aural rendering SHOULD use the accessible name.
>
> Assistive technologies SHOULD expose the aria-braillelabel property as follows:
>
> 1. If the value does not contain characters in Unicode Braille Patterns, translate the value according to the user's preferred translation table.
> 2. Otherwise, pass the value to the user without translation.

#### aria-brailleroledescription

https://www.w3.org/TR/wai-aria-1.3/#aria-brailleroledescription

> Assistive technologies SHOULD use the value of aria-brailleroledescription when presenting the role of an element in Braille, but SHOULD NOT change other functionality based on the role of an element that has a value for aria-brailleroledescription.
>
> Assistive technologies SHOULD expose the aria-brailleroledescription property as follows:
>
> 1. If the value does not contain characters in Unicode Braille Patterns, translate the value according to the user's preferred translation table.
> 2. Otherwise, pass the value to the user without translation.

#### aria-flowto

https://www.w3.org/TR/wai-aria-1.3/#aria-flowto

> When aria-flowto has a single ID reference, it allows assistive technologies to, at the user's request, forego normal document reading order and go to the targeted object. However, when aria-flowto is provided with multiple ID references, assistive technologies SHOULD present the referenced elements as path choices.
>
> Assistive technologies SHOULD give the user the option of navigating to any of the targeted elements.

#### aria-haspopup

https://www.w3.org/TR/wai-aria-1.3/#aria-haspopup

> Assistive technologies SHOULD NOT expose the aria-haspopup property if it has a value of false.

#### aria-live

https://www.w3.org/TR/wai-aria-1.3/#aria-live

> When live regions are marked as polite, assistive technologies SHOULD announce updates at the next graceful opportunity, such as at the end of speaking the current sentence or when the user pauses typing.
>
> When live regions are marked as assertive, assistive technologies SHOULD immediately notify the user of modifications to the live region.

#### aria-modal

https://www.w3.org/TR/wai-aria-1.3/#aria-modal

> When a modal element is displayed, assistive technologies SHOULD navigate to the element unless focus has explicitly been set elsewhere.
>
> If focus moves to an element outside the modal element, assistive technologies SHOULD NOT limit navigation to the modal element.

#### aria-roledescription

https://www.w3.org/TR/wai-aria-1.3/#aria-roledescription

> Assistive technologies SHOULD use the value of aria-roledescription when presenting the role of an element, but SHOULD NOT change other functionality based on the role of an element that has a value for aria-roledescription. For example, an assistive technology that provides functions for navigating to the next region or button SHOULD allow those functions to navigate to regions and buttons that have an aria-roledescription.

#### aria-valuenow

https://www.w3.org/TR/wai-aria-1.3/#aria-valuenow

> For progressbar elements and scrollbar elements, assistive technologies SHOULD render the value to users as a percent, calculated as a position on the range from aria-valuemin to aria-valuemax if both are defined, otherwise the actual value with a percent indicator.
>
> For elements with role slider and spinbutton, assistive technologies SHOULD render the actual value to users.

#### aria-valuetext

https://www.w3.org/TR/wai-aria-1.3/#aria-valuetext

> If aria-valuetext is specified, assistive technologies SHOULD render that value instead of the value of aria-valuenow.
