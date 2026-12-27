import { virtual } from "../../src/index.js";

describe("Virtual.previousHeading", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  describe("when there are headings in the container", () => {
    beforeEach(async () => {
      document.body.innerHTML = `
        <h1>Heading Level 1</h1>
        <h2>Heading Level 2</h2>
        <h3>Heading Level 3</h3>
        <h4>Heading Level 4</h4>
        <h5>Heading Level 5</h5>
        <h6>Heading Level 6</h6>
      `;

      await virtual.start({ container: document.body });
    });

    it("should let you navigate to the previous heading", async () => {
      while (!(await virtual.lastSpokenPhrase()).includes("Level 1, level 1")) {
        await virtual.previousHeading();
      }

      expect(await virtual.spokenPhraseLog()).toEqual([
        "document",
        "heading, Heading Level 6, level 6",
        "heading, Heading Level 5, level 5",
        "heading, Heading Level 4, level 4",
        "heading, Heading Level 3, level 3",
        "heading, Heading Level 2, level 2",
        "heading, Heading Level 1, level 1",
      ]);
    });
  });

  describe("when there are elements with role heading and aria-level in the container", () => {
    const headingLevels = Array.from({ length: 12 }, (_, index) => index + 1);

    beforeEach(async () => {
      document.body.innerHTML = headingLevels
        .map(
          (headingLevel) =>
            `<div role="heading" aria-level="${headingLevel}">Heading Level ${headingLevel}</div>`,
        )
        .join("");

      await virtual.start({ container: document.body });
    });

    it("should let you navigate to headings above level 6", async () => {
      while (!(await virtual.lastSpokenPhrase()).includes("Level 1, level 1")) {
        await virtual.previousHeading();
      }

      expect(await virtual.spokenPhraseLog()).toEqual([
        "document",
        ...headingLevels
          .slice()
          .reverse()
          .map(
            (headingLevel) =>
              `heading, Heading Level ${headingLevel}, level ${headingLevel}`,
          ),
      ]);
    });
  });

  describe("when there is no heading in the container", () => {
    beforeEach(async () => {
      document.body.innerHTML = "";

      await virtual.start({ container: document.body });
    });

    it("should gracefully handle being asked to move to the previous heading", async () => {
      await virtual.previousHeading();

      expect(await virtual.spokenPhraseLog()).toEqual(["document"]);
    });
  });
});
