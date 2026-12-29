import { virtual } from "../../src/index.js";

describe("ARIA snapshots", () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="component">
        <button disabled>Save</button>
        <div>Standalone description</div>
        <a href="/settings">Settings</a>
        <input type="checkbox" checked aria-label="Enable setting" />
        <input type="checkbox" aria-label="Disable setting" />
      </div>
    `;
  });

  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  it("should create a structured snapshot while stopped", async () => {
    const container = document.getElementById("component")!;

    await expect(virtual.ariaSnapshotJSON({ container })).resolves.toEqual([
      { role: "button", name: "Save", disabled: true },
      { role: "text", text: "Standalone description" },
      {
        role: "link",
        name: "Settings",
        url: expect.stringContaining("/settings"),
      },
      { role: "checkbox", name: "Enable setting", checked: true },
      { role: "checkbox", name: "Disable setting", checked: false },
    ]);
  });

  it("should serialize a YAML snapshot", async () => {
    const container = document.getElementById("component")!;

    await expect(virtual.ariaSnapshot({ container })).resolves.toContain(
      '- button "Save" [disabled]',
    );
    await expect(virtual.ariaSnapshot({ container })).resolves.toContain(
      '- text: Standalone description',
    );
    await expect(virtual.ariaSnapshot({ container })).resolves.toContain(
      '- link "Settings":',
    );
    await expect(virtual.ariaSnapshot({ container })).resolves.toContain(
      '- /url: "/settings"',
    );
  });

  it("should not change the active navigation session", async () => {
    const container = document.getElementById("component")!;
    await virtual.start({ container });
    await virtual.next();

    const activeNode = virtual.activeNode;
    const spokenPhraseLog = await virtual.spokenPhraseLog();

    await virtual.ariaSnapshotJSON({ container });
    await virtual.ariaSnapshot({ container });

    expect(virtual.activeNode).toBe(activeNode);
    expect(await virtual.spokenPhraseLog()).toEqual(spokenPhraseLog);
  });

  it("should snapshot another container without changing the active session", async () => {
    const container = document.getElementById("component")!;
    const otherContainer = document.createElement("div");
    otherContainer.innerHTML = "<h2>Other content</h2>";
    document.body.appendChild(otherContainer);

    await virtual.start({ container });
    const activeNode = virtual.activeNode;

    await expect(
      virtual.ariaSnapshotJSON({ container: otherContainer }),
    ).resolves.toEqual([
      { role: "heading", name: "Other content", level: 2 },
    ]);
    expect(virtual.activeNode).toBe(activeNode);
  });
});
