import userEvent from "@testing-library/user-event";
import { virtual } from "../../src/index.js";

describe("custom user event", () => {
  beforeEach(() => {
    document.body.innerHTML = "<button>Click me</button>";
  });

  afterEach(async () => {
    await virtual.stop();
  });

  it("should accept a user-event instance", async () => {
    const container = document.body;
    const interactions = userEvent.setup();

    await virtual.start({ container, userEvent: interactions });

    while ((await virtual.itemText()) !== "Click me") {
      await virtual.next();
    }

    await virtual.act();

    expect(document.activeElement).toBe(document.querySelector("button"));
  });

  it("should accept the raw user-event export", async () => {
    const container = document.body;
    const button = document.querySelector("button")!;

    await virtual.start({ container, userEvent });

    while ((await virtual.itemText()) !== "Click me") {
      await virtual.next();
    }

    await virtual.act();

    expect(document.activeElement).toBe(button);
  });

  it("should not retain a custom implementation when restarted without one", async () => {
    const container = document.body;
    const customClick = jest
      .fn<Promise<void>, [Element]>()
      .mockResolvedValue(undefined);
    const interactions = {
      click: customClick,
      keyboard: jest.fn<Promise<void>, [string]>().mockResolvedValue(undefined),
      pointer: jest
        .fn<Promise<void>, [{ target?: Element; keys?: string }[]]>()
        .mockResolvedValue(undefined),
      type: jest.fn<Promise<void>, [Element, string]>().mockResolvedValue(undefined),
    };

    await virtual.start({ container, userEvent: interactions });
    await virtual.stop();

    await virtual.start({ container });

    while ((await virtual.itemText()) !== "Click me") {
      await virtual.next();
    }

    await virtual.act();

    expect(document.activeElement).toBe(document.querySelector("button"));
    expect(customClick).not.toHaveBeenCalled();
  });

  it("should use a custom implementation for each required interaction", async () => {
    const container = document.body;
    const target = document.querySelector("button")!;
    const interactions = {
      click: jest.fn<Promise<void>, [Element]>().mockResolvedValue(undefined),
      keyboard: jest.fn<Promise<void>, [string]>().mockResolvedValue(undefined),
      pointer: jest
        .fn<Promise<void>, [{ target?: Element; keys?: string }[]]>()
        .mockResolvedValue(undefined),
      type: jest.fn<Promise<void>, [Element, string]>().mockResolvedValue(undefined),
    };

    await virtual.start({ container, userEvent: interactions });

    while ((await virtual.itemText()) !== "Click me") {
      await virtual.next();
    }

    await virtual.act();
    await virtual.press("Enter");
    await virtual.type("text");
    await virtual.click();

    expect(interactions.click).toHaveBeenCalledWith(target);
    expect(interactions.keyboard).toHaveBeenCalledWith("{Enter}");
    expect(interactions.type).toHaveBeenCalledWith(target, "text");
    expect(interactions.pointer).toHaveBeenCalledWith([
      { target },
      { keys: "[MouseLeft]", target },
    ]);
  });
});
