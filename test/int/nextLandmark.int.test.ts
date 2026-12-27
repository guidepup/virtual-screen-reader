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

describe("Virtual.nextLandmark", () => {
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

    it("should let you navigate to the next landmark", async () => {
      for (let index = 0; index < quickNavigationRoles.length; index += 1) {
        await virtual.nextLandmark();
        await virtual.next();
        await virtual.next();
      }

      expect(await virtual.spokenPhraseLog()).toEqual([
        "document",
        ...quickNavigationRoles.flatMap((role) => [
          `${role}, Accessible name`,
          `Node with role: ${role}`,
          `end of ${role}, Accessible name`,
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

    it("should skip the unnamed form when navigating to the next landmark", async () => {
      await virtual.nextLandmark();
      await virtual.nextLandmark();

      expect(await virtual.spokenPhraseLog()).toEqual([
        "document",
        "navigation, Primary",
        "main, Content",
      ]);
    });
  });

  describe("when there are no landmarks in the container", () => {
    beforeEach(async () => {
      document.body.innerHTML = "";

      await virtual.start({ container: document.body });
    });

    it("should gracefully handle being asked to move to the next landmark", async () => {
      await virtual.nextLandmark();

      expect(await virtual.spokenPhraseLog()).toEqual(["document"]);
    });
  });
});
