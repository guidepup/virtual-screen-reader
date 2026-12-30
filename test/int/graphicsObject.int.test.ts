import { virtual } from "../../src/index.js";

describe("Graphics object navigation", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  it("moves between levels and siblings without flattening nested objects", async () => {
    document.body.innerHTML = `
      <svg role="graphics-document" aria-label="Map">
        <g role="graphics-object" aria-label="North">
          <g role="graphics-object" aria-label="Park">
            <g role="graphics-object" aria-label="Lake"></g>
          </g>
          <text>Key</text>
          <g role="graphics-object" aria-label="Hidden" aria-hidden="true"></g>
          <g role="group">
            <g role="graphics-object" aria-label="School"></g>
          </g>
        </g>
        <g role="graphics-object" aria-label="South"></g>
      </svg>
      <svg role="graphics-document" aria-label="Other map">
        <g role="graphics-object" aria-label="West"></g>
      </svg>
    `;

    await virtual.start({ container: document.body });
    await virtual.next();
    const { commands } = virtual;

    await virtual.perform(commands.moveToFirstChildGraphicsObject);
    await virtual.perform(commands.moveToPreviousSiblingGraphicsObject);
    await virtual.perform(commands.moveToFirstChildGraphicsObject);
    await virtual.perform(commands.moveToNextSiblingGraphicsObject);
    await virtual.perform(commands.moveToFirstChildGraphicsObject);
    await virtual.perform(commands.moveToNextSiblingGraphicsObject);
    await virtual.perform(commands.moveToPreviousSiblingGraphicsObject);
    await virtual.perform(commands.moveToFirstChildGraphicsObject);
    await virtual.perform(commands.moveToParentGraphicsObject);
    await virtual.perform(commands.moveToParentGraphicsObject);
    await virtual.perform(commands.moveToNextSiblingGraphicsObject);
    await virtual.perform(commands.moveToNextSiblingGraphicsObject);
    await virtual.perform(commands.moveToParentGraphicsObject);

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "graphics-document, Map",
      "graphics-object, North, level 1, position 1, set size 2",
      "graphics-object, Park, level 2, position 1, set size 2",
      "graphics-object, School, level 2, position 2, set size 2",
      "graphics-object, Park, level 2, position 1, set size 2",
      "graphics-object, Lake, level 3, position 1, set size 1",
      "graphics-object, Park, level 2, position 1, set size 2",
      "graphics-object, North, level 1, position 1, set size 2",
      "graphics-object, South, level 1, position 2, set size 2",
      "graphics-document, Map",
    ]);
  });

  it("follows accessible ownership and leaves ordinary reading unchanged", async () => {
    document.body.innerHTML = `
      <div role="graphics-object" aria-label="Chart" aria-owns="bar">
        A chart caption
        <div role="graphics-symbol" aria-label="Key"></div>
      </div>
      <div id="bar" role="graphics-object" aria-label="Sales"></div>
    `;

    await virtual.start({ container: document.body });
    const { commands } = virtual;
    await virtual.perform(commands.moveToParentGraphicsObject);
    await virtual.perform(commands.moveToNextSiblingGraphicsObject);
    await virtual.perform(commands.moveToFirstChildGraphicsObject);
    await virtual.perform(commands.moveToFirstChildGraphicsObject);
    await virtual.perform(commands.moveToParentGraphicsObject);
    await virtual.perform(commands.moveToParentGraphicsObject);
    await virtual.next();
    await virtual.previous();

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "graphics-object, Chart, level 1, position 1, set size 1",
      "graphics-object, Sales, level 2, position 1, set size 1",
      "graphics-object, Chart, level 1, position 1, set size 1",
      "A chart caption",
      "graphics-object, Chart",
    ]);
  });

  it("does not leave a graphics object used as the reading container", async () => {
    document.body.innerHTML = `
      <div role="graphics-object" aria-label="Outside">
        <div id="root" role="graphics-object" aria-label="Root">
          <div role="graphics-object" aria-label="Child"></div>
        </div>
      </div>
    `;

    const container = document.getElementById("root")!;
    await virtual.start({ container });
    await virtual.perform(virtual.commands.moveToParentGraphicsObject);
    await virtual.perform(virtual.commands.moveToFirstChildGraphicsObject);
    await virtual.perform(virtual.commands.moveToParentGraphicsObject);

    expect(virtual.activeNode).toBe(container);
    expect(await virtual.spokenPhraseLog()).toEqual([
      "graphics-object, Root",
      "graphics-object, Child, level 2, position 1, set size 1",
      "graphics-object, Root, level 1, position 1, set size 1",
    ]);
  });
});
