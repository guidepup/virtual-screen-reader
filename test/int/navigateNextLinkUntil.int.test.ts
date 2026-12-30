import { virtual } from "../../src/index.js";

describe("navigateNextLinkUntil", () => {
  beforeEach(async () => {
    document.body.innerHTML = `
    <a href="#">Link 1</a>
    <div>ignore</div>
    <a href="#">Link 2</a>
    <div>ignore</div>
    <a href="#">Link 3</a>
    <div>ignore</div>
    <a href="#">Link 4</a>
    <div>ignore</div>
    <a href="#">Link 5</a>
    <div>ignore</div>
    <a href="#">Link 6</a>
    <div>ignore</div>`;

    await virtual.start({ container: document.body });
  });

  afterEach(async () => {
    await virtual.stop();

    document.body.innerHTML = "";
  });

  it("should not navigate if the current last spoken phrase is a match", async () => {
    await virtual.next();
    await virtual.navigateNextLinkUntil("link, Link 1");

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "link, Link 1",
    ]);
  });

  it("should navigate until the spoken phrase is a complete string match", async () => {
    await virtual.navigateNextLinkUntil("link, Link 3");

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "link, Link 1",
      "link, Link 2",
      "link, Link 3",
    ]);
  });

  it("should support regular expression matchers", async () => {
    await virtual.navigateNextLinkUntil(/Link 3/);

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "link, Link 1",
      "link, Link 2",
      "link, Link 3",
    ]);
  });

  it("should support function matchers", async () => {
    await virtual.navigateNextLinkUntil((spokenPhrase) =>
      spokenPhrase.endsWith("3"),
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "link, Link 1",
      "link, Link 2",
      "link, Link 3",
    ]);
  });

  it("should throw when the matcher is not found within the provided maximum attempts", async () => {
    await expect(
      virtual.navigateNextLinkUntil("link, Link 3", {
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

    await virtual.navigateNextLinkUntil("link, Link 1");

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "link, Link 1",
      "ignore",
      "link, Link 2",
      "link, Link 3",
      "link, Link 4",
      "link, Link 5",
      "link, Link 6",
      "link, Link 1",
    ]);
  });
});
