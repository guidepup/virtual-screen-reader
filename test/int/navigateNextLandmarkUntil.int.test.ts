import { virtual } from "../../src/index.js";

describe("navigateNextLandmarkUntil", () => {
  beforeEach(async () => {
    document.body.innerHTML = `
    <main aria-label="Main 1"></main>
    <div>ignore</div>
    <main aria-label="Main 2"></main>
    <div>ignore</div>
    <main aria-label="Main 3"></main>
    <div>ignore</div>
    <footer aria-label="Footer 1"></footer>
    <div>ignore</div>
    <footer aria-label="Footer 2"></footer>
    <div>ignore</div>
    <footer aria-label="Footer 3"></footer>
    <div>ignore</div>`;

    await virtual.start({ container: document.body });
  });

  afterEach(async () => {
    await virtual.stop();

    document.body.innerHTML = "";
  });

  it("should not navigate if the current last spoken phrase is a match", async () => {
    await virtual.next();
    await virtual.navigateNextLandmarkUntil("main, Main 1");

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "main, Main 1",
    ]);
  });

  it("should navigate until the spoken phrase is a complete string match", async () => {
    await virtual.navigateNextLandmarkUntil("main, Main 3");

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "main, Main 1",
      "main, Main 2",
      "main, Main 3",
    ]);
  });

  it("should support regular expression matchers", async () => {
    await virtual.navigateNextLandmarkUntil(/Main 3/);

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "main, Main 1",
      "main, Main 2",
      "main, Main 3",
    ]);
  });

  it("should support function matchers", async () => {
    await virtual.navigateNextLandmarkUntil((spokenPhrase) =>
      spokenPhrase.endsWith("3"),
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "main, Main 1",
      "main, Main 2",
      "main, Main 3",
    ]);
  });

  it("should throw when the matcher is not found within the provided maximum attempts", async () => {
    await expect(
      virtual.navigateNextLandmarkUntil("main, Main 3", {
        maxNavigationAttempts: 2,
      }),
    ).rejects.toThrow(
      new Error(
        "Could not find a matching spoken phrase after navigation attempts: 2",
      ),
    );
  });

  it("should handle moving from the last element back to the first element", async () => {
    await virtual.next();
    await virtual.next();

    await virtual.navigateNextLandmarkUntil("main, Main 1");

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "main, Main 1",
      "ignore",
      "main, Main 2",
      "main, Main 3",
      "contentinfo, Footer 1",
      "contentinfo, Footer 2",
      "contentinfo, Footer 3",
      "main, Main 1",
    ]);
  });
});
