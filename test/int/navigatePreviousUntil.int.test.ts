import { getByRole } from "@testing-library/dom";
import { setupBasicPage } from "../utils.js";
import { virtual } from "../../src/index.js";

describe("navigatePreviousUntil", () => {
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
    await virtual.navigatePreviousUntil("navigation");

    expect(await virtual.spokenPhraseLog()).toEqual(["document", "navigation"]);
  });

  it("should navigate until the spoken phrase is a complete string match", async () => {
    await virtual.navigatePreviousUntil("Footer");

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "end of document",
      "end of contentinfo",
      "Footer",
    ]);
  });

  it("should support regular expression matchers", async () => {
    await virtual.navigatePreviousUntil(/contentinfo/);

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "end of document",
      "end of contentinfo",
    ]);
  });

  it("should reset the regular expression matcher lastIndex before each match to support global `/g` and sticky `/y` matchers", async () => {
    const matcher = /contentinfo/g;
    matcher.lastIndex = 25;

    await virtual.navigatePreviousUntil(matcher);

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "end of document",
      "end of contentinfo",
    ]);
  });

  it("should support function matchers", async () => {
    await virtual.navigatePreviousUntil((spokenPhrase) =>
      spokenPhrase.endsWith("contentinfo"),
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "end of document",
      "end of contentinfo",
    ]);
  });

  it("should not match on a partial string", async () => {
    await expect(virtual.navigatePreviousUntil("Foot")).rejects.toThrow(
      new Error(
        "Could not find a matching spoken phrase after navigation attempts: 10",
      ),
    );
  });

  it("should throw when the matcher is not found within the provided maximum attempts", async () => {
    await expect(
      virtual.navigatePreviousUntil("end of contentinfo", {
        maxNavigationAttempts: 1,
      }),
    ).rejects.toThrow(
      new Error(
        "Could not find a matching spoken phrase after navigation attempts: 1",
      ),
    );
  });

  it("should throw when the maximum attempt count is invalid", async () => {
    await expect(
      virtual.navigatePreviousUntil("contentinfo", {
        maxNavigationAttempts: -1,
      }),
    ).rejects.toThrow("maxNavigationAttempts must be a non-negative integer.");

    await expect(
      virtual.navigatePreviousUntil("contentinfo", {
        maxNavigationAttempts: Infinity,
      }),
    ).rejects.toThrow("maxNavigationAttempts must be a non-negative integer.");

    await expect(
      virtual.navigatePreviousUntil("contentinfo", {
        maxNavigationAttempts: NaN,
      }),
    ).rejects.toThrow("maxNavigationAttempts must be a non-negative integer.");
  });

  it("should use the default maximum attempt count when options are omitted", async () => {
    await expect(virtual.navigatePreviousUntil("Nav Text")).rejects.toThrow(
      new Error(
        "Could not find a matching spoken phrase after navigation attempts: 10",
      ),
    );
  });

  it("should handle the current node being removed from the DOM gracefully and set the active element back to the container", async () => {
    await virtual.next();
    await virtual.next();

    expect(await virtual.lastSpokenPhrase()).toBe("Nav Text");

    const currentElement = getByRole(document.body, "navigation");
    document.body.removeChild(currentElement);

    await virtual.navigatePreviousUntil("Footer");

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "navigation",
      "Nav Text",
      "document",
      "end of document",
      "end of contentinfo",
      "Footer",
    ]);
  });
});
