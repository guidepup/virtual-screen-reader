import { getByRole } from "@testing-library/dom";
import { setupBasicPage } from "../utils.js";
import { virtual } from "../../src/index.js";

describe("navigateNextUntil", () => {
  beforeEach(async () => {
    setupBasicPage();

    await virtual.start({ container: document.body });
  });

  afterEach(async () => {
    await virtual.stop();

    document.body.innerHTML = "";
  });

  it("should not navigate if the current last spoken phrase is a match", async () => {
    await virtual.next();
    await virtual.navigateNextUntil("navigation");

    expect(await virtual.spokenPhraseLog()).toEqual(["document", "navigation"]);
  });

  it("should navigate until the spoken phrase is a complete string match", async () => {
    await virtual.navigateNextUntil(
      "heading, Article Header Heading 1, level 1",
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "navigation",
      "Nav Text",
      "end of navigation",
      "heading, Section Heading 1, level 1",
      "paragraph",
      "Section Text",
      "end of paragraph",
      "article",
      "heading, Article Header Heading 1, level 1",
    ]);
  });

  it("should support regular expression matchers", async () => {
    await virtual.navigateNextUntil(/Article Header Heading 1/);

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "navigation",
      "Nav Text",
      "end of navigation",
      "heading, Section Heading 1, level 1",
      "paragraph",
      "Section Text",
      "end of paragraph",
      "article",
      "heading, Article Header Heading 1, level 1",
    ]);
  });

  it("should reset the regular expression matcher lastIndex before each match to support global `/g` and sticky `/y` matchers", async () => {
    const matcher = /Article Header Heading 1/g;
    matcher.lastIndex = 25;

    await virtual.navigateNextUntil(matcher);

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "navigation",
      "Nav Text",
      "end of navigation",
      "heading, Section Heading 1, level 1",
      "paragraph",
      "Section Text",
      "end of paragraph",
      "article",
      "heading, Article Header Heading 1, level 1",
    ]);
  });

  it("should support function matchers", async () => {
    await virtual.navigateNextUntil((spokenPhrase) =>
      spokenPhrase.startsWith("heading, Article"),
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "navigation",
      "Nav Text",
      "end of navigation",
      "heading, Section Heading 1, level 1",
      "paragraph",
      "Section Text",
      "end of paragraph",
      "article",
      "heading, Article Header Heading 1, level 1",
    ]);
  });

  it("should not match on a partial string", async () => {
    await expect(virtual.navigateNextUntil("heading")).rejects.toThrow(
      new Error(
        "Could not find a matching spoken phrase after navigation attempts: 10",
      ),
    );
  });

  it("should throw when the matcher is not found within the provided maximum attempts", async () => {
    await expect(
      virtual.navigateNextUntil("heading, Article Header Heading 1, level 1", {
        maxNavigationAttempts: 8,
      }),
    ).rejects.toThrow(
      new Error(
        "Could not find a matching spoken phrase after navigation attempts: 8",
      ),
    );
  });

  it("should throw when the maximum attempt count is invalid", async () => {
    await expect(
      virtual.navigateNextUntil("heading, Article Header Heading 1, level 1", {
        maxNavigationAttempts: -1,
      }),
    ).rejects.toThrow("maxNavigationAttempts must be a non-negative integer.");

    await expect(
      virtual.navigateNextUntil("heading, Article Header Heading 1, level 1", {
        maxNavigationAttempts: Infinity,
      }),
    ).rejects.toThrow("maxNavigationAttempts must be a non-negative integer.");

    await expect(
      virtual.navigateNextUntil("heading, Article Header Heading 1, level 1", {
        maxNavigationAttempts: NaN,
      }),
    ).rejects.toThrow("maxNavigationAttempts must be a non-negative integer.");
  });

  it("should use the default maximum attempt count when options are omitted", async () => {
    await expect(virtual.navigateNextUntil("Article Text")).rejects.toThrow(
      new Error(
        "Could not find a matching spoken phrase after navigation attempts: 10",
      ),
    );
  });

  it("should handle moving from the last element back to the first element", async () => {
    await virtual.next();
    await virtual.next();

    await virtual.navigateNextUntil("navigation", {
      maxNavigationAttempts: 20,
    });

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "navigation",
      "Nav Text",
      "end of navigation",
      "heading, Section Heading 1, level 1",
      "paragraph",
      "Section Text",
      "end of paragraph",
      "article",
      "heading, Article Header Heading 1, level 1",
      "paragraph",
      "Article Header Text",
      "end of paragraph",
      "paragraph",
      "Article Text",
      "end of paragraph",
      "end of article",
      "contentinfo",
      "Footer",
      "end of contentinfo",
      "end of document",
      "document",
      "navigation",
    ]);
  });

  it("should handle the current node being removed from the DOM gracefully and set the active element back to the container", async () => {
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("Nav Text");

    const currentElement = getByRole(document.body, "navigation");
    document.body.removeChild(currentElement);

    await virtual.navigateNextUntil("heading, Section Heading 1, level 1");

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "navigation",
      "Nav Text",
      "document",
      "heading, Section Heading 1, level 1",
    ]);
  });
});
