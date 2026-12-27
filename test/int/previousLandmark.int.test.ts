import { virtual } from "../../src/index.js";

const quickNavigationRoles = [
  "banner",
  "complementary",
  "contentinfo",
  "figure",
  "form",
  "main",
  "navigation",
  "region",
  "search",
];

describe("Virtual.previousLandmark", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  describe("when there are landmarks in the container", () => {
    beforeEach(async () => {
      document.body.innerHTML = quickNavigationRoles
        .map(
          (role) =>
            `<div role="${role}" aria-label="Accessible name">Node with role: ${role}</div>`,
        )
        .join("");

      await virtual.start({ container: document.body });
    });

    it("should let you navigate to the previous landmark", async () => {
      for (let index = 0; index < quickNavigationRoles.length; index += 1) {
        await virtual.previousLandmark();
        await virtual.next();
        await virtual.next();
        await virtual.previous();
        await virtual.previous();
      }

      expect(await virtual.spokenPhraseLog()).toEqual([
        "document",
        ...quickNavigationRoles
          .slice()
          .reverse()
          .flatMap((role) => [
            `${role}, Accessible name`,
            `Node with role: ${role}`,
            `end of ${role}, Accessible name`,
            `Node with role: ${role}`,
            `${role}, Accessible name`,
          ]),
      ]);
    });
  });

  describe("when there is a form without an accessible name in the container", () => {
    beforeEach(async () => {
      document.body.innerHTML = `
        <nav aria-label="Primary">Navigation content</nav>
        <form><input aria-label="Search query" /></form>
        <main aria-label="Content">Main content</main>
      `;

      await virtual.start({ container: document.body });
    });

    it("should skip the unnamed form when navigating to the previous landmark", async () => {
      await virtual.previousLandmark();
      await virtual.previousLandmark();

      expect(await virtual.spokenPhraseLog()).toEqual([
        "document",
        "main, Content",
        "navigation, Primary",
      ]);
    });
  });

  describe("when there are no landmarks in the container", () => {
    beforeEach(async () => {
      document.body.innerHTML = "";

      await virtual.start({ container: document.body });
    });

    it("should gracefully handle being asked to move to the previous landmark", async () => {
      await virtual.previousLandmark();

      expect(await virtual.spokenPhraseLog()).toEqual(["document"]);
    });
  });
});
