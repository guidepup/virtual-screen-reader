import { virtual } from "../../src/index.js";

describe("Text node reading containers", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  it("announces text when the container is a text node", async () => {
    document.body.textContent = "Container text";
    const textNode = document.body.firstChild!;

    await virtual.start({ container: textNode });
    await virtual.next();

    expect(await virtual.spokenPhraseLog()).toContain("Container text");
  });
});
