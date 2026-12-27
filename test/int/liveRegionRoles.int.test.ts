 
import { setupLiveRegionRoles } from "./liveRegionRoles.js";
import { virtual } from "../../src/index.js";
import { waitFor } from "@testing-library/dom";

describe("Live Region Roles", () => {
  let teardown: () => void;

  beforeEach(() => {
    teardown = setupLiveRegionRoles();
  });

  afterEach(async () => {
    await virtual.stop();
    teardown();
  });

  it("should treat role=alert as an atomic, assertive live region", async () => {
    await virtual.start({ container: document.body });

    document.querySelector<HTMLButtonElement>("#trigger-alert")!.focus();

    await virtual.act();

    await waitFor(
      () =>
        expect(document.querySelector("#target-alert")?.textContent).toBe(
          "Initial Content Populated role=alert"
        ),
      { timeout: 7000 }
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Test alert role",
      "assertive: Initial Content Populated role=alert",
    ]);
  });

  it("should treat role=alert with aria-atomic=false as a non-atomic, assertive live region", async () => {
    await virtual.start({ container: document.body });

    document
      .querySelector<HTMLButtonElement>("#trigger-alert-non-atomic")!
      .focus();

    await virtual.act();

    await waitFor(
      () =>
        expect(
          document.querySelector("#target-alert-non-atomic")?.textContent
        ).toBe("Initial Content Populated role=alert"),
      { timeout: 7000 }
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Test alert role",
      "assertive: Populated role=alert",
    ]);
  });

  it("should treat role=log as a polite live region", async () => {
    await virtual.start({ container: document.body });

    document.querySelector<HTMLButtonElement>("#trigger-log")!.focus();

    await virtual.act();

    await waitFor(
      () =>
        expect(document.querySelector("#target-log")?.textContent).toBe(
          "Initial Content Populated role=log"
        ),
      { timeout: 7000 }
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Test log role",
      "polite: Populated role=log",
    ]);
  });

  it("should treat role=marquee as an off live region", async () => {
    await virtual.start({ container: document.body });

    document.querySelector<HTMLButtonElement>("#trigger-marquee")!.focus();

    await virtual.act();

    await waitFor(
      () =>
        expect(document.querySelector("#target-marquee")?.textContent).toBe(
          "Initial Content Populated role=marquee"
        ),
      { timeout: 7000 }
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Test marquee role",
    ]);
  });

  it("should treat role=status as an atomic, polite live region", async () => {
    await virtual.start({ container: document.body });

    document.querySelector<HTMLButtonElement>("#trigger-status")!.focus();

    await virtual.act();

    await waitFor(
      () =>
        expect(document.querySelector("#target-status")?.textContent).toBe(
          "Initial Content Populated role=status"
        ),
      { timeout: 7000 }
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Test status role",
      "polite: Initial Content Populated role=status",
    ]);
  });

  it("should treat role=status with aria-atomic=false as a non-atomic, polite live region", async () => {
    await virtual.start({ container: document.body });

    document
      .querySelector<HTMLButtonElement>("#trigger-status-non-atomic")!
      .focus();

    await virtual.act();

    await waitFor(
      () =>
        expect(
          document.querySelector("#target-status-non-atomic")?.textContent
        ).toBe("Initial Content Populated role=status"),
      { timeout: 7000 }
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Test status role",
      "polite: Populated role=status",
    ]);
  });

  it("should treat role=timer as an off live region", async () => {
    await virtual.start({ container: document.body });

    document.querySelector<HTMLButtonElement>("#trigger-timer")!.focus();

    await virtual.act();

    await waitFor(
      () =>
        expect(document.querySelector("#target-timer")?.textContent).toBe(
          "Initial Content Populated role=timer"
        ),
      { timeout: 7000 }
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Test timer role",
    ]);
  });

  it("should treat role=alertdialog as an atomic, assertive live region", async () => {
    await virtual.start({ container: document.body });

    document.querySelector<HTMLButtonElement>("#trigger-alertdialog")!.focus();

    await virtual.act();

    await waitFor(
      () =>
        expect(document.querySelector("#target-alertdialog")?.textContent).toBe(
          "Initial Content Populated role=alertdialog"
        ),
      { timeout: 7000 }
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Test alertdialog role",
      "assertive: Initial Content Populated role=alertdialog",
    ]);
  });

  it("should treat role=alertdialog with aria-atomic=false as a non-atomic, assertive live region", async () => {
    await virtual.start({ container: document.body });

    document
      .querySelector<HTMLButtonElement>("#trigger-alertdialog-non-atomic")!
      .focus();

    await virtual.act();

    await waitFor(
      () =>
        expect(
          document.querySelector("#target-alertdialog-non-atomic")?.textContent
        ).toBe("Initial Content Populated role=alertdialog"),
      { timeout: 7000 }
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "button, Test alertdialog role",
      "assertive: Populated role=alertdialog",
    ]);
  });

  it.each([
    ["role", "status", "polite"],
    ["role", "log", "polite"],
    ["role", "alertdialog", "assertive"],
    ["aria-live", "assertive", "assertive"],
    ["aria-live", "polite", "polite"],
  ])(
    "keeps a newly inserted %s=%s quiet until an update in a later task",
    async (attribute, value, priority) => {
      await virtual.start({ container: document.body });

      const prefilled = document.createElement("div");
      prefilled.setAttribute(attribute, value);
      prefilled.textContent = "Prefilled";
      document.body.append(prefilled);

      const wrapper = document.createElement("section");
      const region = document.createElement("div");
      region.setAttribute(attribute, value);
      wrapper.append(region);
      document.body.append(wrapper);
      region.textContent = "Filled in the insertion task";

      expect(await virtual.spokenPhraseLog()).toEqual(["document"]);

      const empty = document.createElement("div");
      empty.setAttribute(attribute, value);
      document.body.append(empty);

      await new Promise((resolve) => setTimeout(resolve, 0));

      prefilled.textContent = "Prefilled region updated";
      region.textContent = "Same-turn region updated";
      empty.textContent = "Primed while empty";

      expect(await virtual.spokenPhraseLog()).toEqual([
        "document",
        `${priority}: Prefilled region updated`,
        `${priority}: Same-turn region updated`,
        `${priority}: Primed while empty`,
      ]);
    },
  );

  it("announces each exposed alert using its effective role and accessible content", async () => {
    await virtual.start({ container: document.body });

    document.body.insertAdjacentHTML(
      "beforeend",
      `<section>
        <div role="alert"></div>
        <div role="status alert">Effective role is status</div>
        <div role="unknown ALERT" aria-atomic="false" aria-relevant="removals">
          <span>First</span> <img alt="warning"><span aria-hidden="true">Hidden</span>
        </div>
        <div role="alert" aria-live="polite" aria-label="Second">Not the label</div>
        <div role="alert" aria-live="off">Turned off</div>
        <div role="alert" aria-busy="true">Busy</div>
        <div hidden><div role="alert">Hidden ancestor</div></div>
        <div role="alert" aria-hidden="true">Hidden alert</div>
        <div inert><div role="alert">Inert alert</div></div>
        <div role="alert"><span></span></div>
      </section>`,
    );

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "assertive: First warning",
      "polite: Second",
    ]);
  });

  it("announces an alert created and populated in one turn just once without dropping an established region's update", async () => {
    const status = document.createElement("div");
    status.setAttribute("aria-live", "polite");
    document.body.append(status);
    await virtual.start({ container: document.body });

    const alert = document.createElement("div");
    alert.setAttribute("role", "alert");
    const update = document.createElement("span");
    update.textContent = "Ordinary update";
    status.append(update, alert);
    alert.textContent = "Initial alert";

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "polite: Ordinary update",
      "assertive: Initial alert",
    ]);

    alert.textContent = "Updated alert";

    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "polite: Ordinary update",
      "assertive: Initial alert",
      "assertive: Updated alert",
    ]);
  });

  it("announces a populated alert when revealed, but not while hidden or if removed before exposure", async () => {
    const wrapper = document.createElement("div");
    wrapper.hidden = true;
    wrapper.innerHTML = '<div role="alert">Initially hidden</div>';
    document.body.append(wrapper);

    await virtual.start({ container: document.body });

    const alert = wrapper.firstElementChild!;
    alert.textContent = "Updated while hidden";
    const removed = document.createElement("div");
    removed.setAttribute("role", "alert");
    removed.textContent = "Removed before exposure";
    document.body.append(removed);
    removed.remove();
    expect(await virtual.spokenPhraseLog()).toEqual(["document"]);

    wrapper.hidden = false;
    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "assertive: Updated while hidden",
    ]);
  });

  it("does not treat alerts already exposed at start as newly rendered", async () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div role="alert">Already rendered</div><div>Not an alert yet</div>',
    );
    await virtual.start({ container: document.body });
    document.body.lastElementChild!.setAttribute("role", "alert");
    expect(await virtual.spokenPhraseLog()).toEqual([
      "document",
      "assertive: Not an alert yet",
    ]);
  });
});
