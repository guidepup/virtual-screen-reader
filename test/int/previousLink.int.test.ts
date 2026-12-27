import { virtual } from "../../src/index.js";

describe("Virtual.previousLink", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  describe("when there are links in the container", () => {
    beforeEach(async () => {
      document.body.innerHTML = `
        <a href="/path-1">Link 1</a>
        <a href="/path-2">Link 2</a>
        <a href="/path-3">Link 3</a>
      `;

      await virtual.start({ container: document.body });
    });

    it("should let you navigate to the previous link", async () => {
      while (!(await virtual.lastSpokenPhrase()).includes("Link 1")) {
        await virtual.previousLink();
      }

      expect(await virtual.spokenPhraseLog()).toEqual([
        "document",
        "link, Link 3",
        "link, Link 2",
        "link, Link 1",
      ]);
    });
  });

  describe("when there is no link in the container", () => {
    beforeEach(async () => {
      document.body.innerHTML = "";

      await virtual.start({ container: document.body });
    });

    it("should gracefully handle being asked to move to the previous link", async () => {
      await virtual.previousLink();

      expect(await virtual.spokenPhraseLog()).toEqual(["document"]);
    });
  });
});
