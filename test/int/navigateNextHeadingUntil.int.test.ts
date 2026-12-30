import { virtual } from "../../src/index.js";

describe("navigateNextHeadingUntil", () => {
  beforeEach(async () => {
    document.body.innerHTML = `
    <h1>Heading 1</h1>
    <div>ignore</div>
    <h2>Heading 2</h2>
    <div>ignore</div>
    <h3>Heading 3</h3>
    <div>ignore</div>
    <h4>Heading 4</h4>
    <div>ignore</div>
    <h5>Heading 5</h5>
    <div>ignore</div>
    <h6>Heading 6</h6>
    <div>ignore</div>`;

    await virtual.start({ container: document.body });
  });

  afterEach(async () => {
    await virtual.stop();

    document.body.innerHTML = "";
  });

  it("should not navigate if the current last spoken phrase is a match", async () => {
    await virtual.next();
    await virtual.navigateNextHeadingUntil("heading, Heading 1, level 1");

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "heading, Heading 1, level 1",
    ]);
  });

  it("should navigate until the spoken phrase is a complete string match", async () => {
    await virtual.navigateNextHeadingUntil("heading, Heading 3, level 3");

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "heading, Heading 1, level 1",
      "heading, Heading 2, level 2",
      "heading, Heading 3, level 3",
    ]);
  });

  it("should support regular expression matchers", async () => {
    await virtual.navigateNextHeadingUntil(/Heading 3/);

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "heading, Heading 1, level 1",
      "heading, Heading 2, level 2",
      "heading, Heading 3, level 3",
    ]);
  });

  it("should support function matchers", async () => {
    await virtual.navigateNextHeadingUntil((spokenPhrase) =>
      spokenPhrase.endsWith("level 3"),
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "heading, Heading 1, level 1",
      "heading, Heading 2, level 2",
      "heading, Heading 3, level 3",
    ]);
  });

  it("should throw when the matcher is not found within the provided maximum attempts", async () => {
    await expect(
      virtual.navigateNextHeadingUntil("heading, Heading 3, level 3", {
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

    await virtual.navigateNextHeadingUntil("heading, Heading 1, level 1");

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "heading, Heading 1, level 1",
      "ignore",
      "heading, Heading 2, level 2",
      "heading, Heading 3, level 3",
      "heading, Heading 4, level 4",
      "heading, Heading 5, level 5",
      "heading, Heading 6, level 6",
      "heading, Heading 1, level 1",
    ]);
  });
});
