/* eslint-disable @typescript-eslint/no-explicit-any */
import { screen } from "@testing-library/dom";
import { setupAriaModal } from "./ariaModal.js";
import { virtual } from "../../src/index.js";

/**
 * REF:
 * - https://www.w3.org/TR/wai-aria-1.2/#aria-modal
 * - https://a11ysupport.io/tech/aria/aria-modal_attribute
 */
describe("Aria Modal", () => {
  let teardown: () => void;

  describe("when the dialog is modal", () => {
    beforeEach(async () => {
      teardown = setupAriaModal("true");

      await virtual.start({ container: document.body });
      await virtual.next();
      await virtual.next();
      await virtual.act();
    });

    afterEach(async () => {
      await virtual.stop();
      teardown();
    });

    it('should convey the presence of aria-modal="true" - applied to the dialog role', async () => {
      expect(await virtual.spokenPhraseLog()).toEqual([
        "document",
        "heading, Non-modal heading, level 1",
        "button, Add Delivery Address",
        "dialog, Add Delivery Address, modal",
        "textbox, Street:",
      ]);
    });

    it('should limit reading of children of aria-modal="true" - applied to the dialog role - moving to the next item', async () => {
      await virtual.clearItemTextLog();
      await virtual.clearSpokenPhraseLog();

      while ((await virtual.lastSpokenPhrase()) !== "textbox, Street:") {
        await virtual.next();
      }

      expect(await virtual.spokenPhraseLog()).toEqual([
        "City:",
        "textbox, City:",
        "State:",
        "textbox, State:",
        "Zip:",
        "textbox, Zip:",
        "Special instructions:",
        "textbox, Special instructions:, For example, gate code or other information to help the driver find you",
        "For example, gate code or other information to help the driver find you",
        "button, Verify Address",
        "button, Add",
        "button, Cancel",
        "end of dialog, Add Delivery Address, modal",
        "dialog, Add Delivery Address, modal",
        "heading, Add Delivery Address, level 2",
        "Street:",
        "textbox, Street:",
      ]);
    });

    it('should limit reading of children of aria-modal="true" - applied to the dialog role - moving to the previous item', async () => {
      await virtual.clearItemTextLog();
      await virtual.clearSpokenPhraseLog();

      while ((await virtual.lastSpokenPhrase()) !== "textbox, Street:") {
        await virtual.previous();
      }

      expect(await virtual.spokenPhraseLog()).toEqual([
        "Street:",
        "heading, Add Delivery Address, level 2",
        "dialog, Add Delivery Address, modal",
        "end of dialog, Add Delivery Address, modal",
        "button, Cancel",
        "button, Add",
        "button, Verify Address",
        "For example, gate code or other information to help the driver find you",
        "textbox, Special instructions:, For example, gate code or other information to help the driver find you",
        "Special instructions:",
        "textbox, Zip:",
        "Zip:",
        "textbox, State:",
        "State:",
        "textbox, City:",
        "City:",
        "textbox, Street:",
      ]);
    });

    it('should remove outside content from navigational shortcuts when aria-modal="true" - applied to the dialog role - move to next heading', async () => {
      await virtual.clearItemTextLog();
      await virtual.clearSpokenPhraseLog();

      await virtual.perform(virtual.commands.moveToNextHeading);
      await virtual.perform(virtual.commands.moveToNextHeading);

      expect(await virtual.spokenPhraseLog()).toEqual([
        "heading, Add Delivery Address, level 2",
        "heading, Add Delivery Address, level 2",
      ]);
    });

    it('should remove outside content from navigational shortcuts when aria-modal="true" - applied to the dialog role - move to previous heading', async () => {
      await virtual.clearItemTextLog();
      await virtual.clearSpokenPhraseLog();

      await virtual.perform(virtual.commands.moveToPreviousHeading);
      await virtual.perform(virtual.commands.moveToPreviousHeading);

      expect(await virtual.spokenPhraseLog()).toEqual([
        "heading, Add Delivery Address, level 2",
        "heading, Add Delivery Address, level 2",
      ]);
    });

    it('should remove outside content from navigational shortcuts when aria-modal="true" - applied to the dialog role - move to next heading level 1', async () => {
      await virtual.clearItemTextLog();
      await virtual.clearSpokenPhraseLog();

      await virtual.perform(virtual.commands.moveToNextHeadingLevel1);

      expect(await virtual.spokenPhraseLog()).toEqual([]);
    });

    it('should remove outside content from navigational shortcuts when aria-modal="true" - applied to the dialog role - move to previous heading level 1', async () => {
      await virtual.clearItemTextLog();
      await virtual.clearSpokenPhraseLog();

      await virtual.perform(virtual.commands.moveToPreviousHeadingLevel1);

      expect(await virtual.spokenPhraseLog()).toEqual([]);
    });

    it("should not limit navigation to the modal element when focus moves to an element outside the modal element", async () => {
      await virtual.clearItemTextLog();
      await virtual.clearSpokenPhraseLog();

      // Make sure the APG example "focusTrap" doesn't try to keep focus within
      // the modal and complicate the focus shift.
      (window as any).aria.Utils.IgnoreUtilFocusChanges = true;

      // Move the focus back to the button on the main page.
      screen.getByRole("button", { name: "Add Delivery Address" }).focus();

      // Reset the APG example "focusTrap".
      (window as any).aria.Utils.IgnoreUtilFocusChanges = false;

      await virtual.previous();

      expect(await virtual.spokenPhraseLog()).toEqual([
        "button, Add Delivery Address",
        "heading, Non-modal heading, level 1",
      ]);
    });
  });

  describe("when the dialog is not modal", () => {
    beforeEach(async () => {
      teardown = setupAriaModal("false");

      await virtual.start({ container: document.body });
      await virtual.next();
      await virtual.next();
      await virtual.act();
    });

    afterEach(async () => {
      await virtual.stop();
      teardown();
    });

    it('should convey the presence of aria-modal="false" - applied to the dialog role', async () => {
      expect(await virtual.spokenPhraseLog()).toEqual([
        "document",
        "heading, Non-modal heading, level 1",
        "button, Add Delivery Address",
        "dialog, Add Delivery Address, not modal",
        "textbox, Street:",
      ]);
    });

    it('should not limit reading of children of aria-modal="false" - applied to the dialog role - moving to the previous item', async () => {
      await virtual.clearItemTextLog();
      await virtual.clearSpokenPhraseLog();

      while ((await virtual.lastSpokenPhrase()) !== "document") {
        // Make sure the APG example "focusTrap" doesn't try to keep focus
        // within the modal so we can assert the virtual cursor would escape
        // the modal.
        (window as any).aria.Utils.IgnoreUtilFocusChanges = true;

        await virtual.previous();

        // Reset the APG example "focusTrap".
        (window as any).aria.Utils.IgnoreUtilFocusChanges = false;
      }

      expect(await virtual.spokenPhraseLog()).toEqual([
        "Street:",
        "heading, Add Delivery Address, level 2",
        "dialog, Add Delivery Address, not modal",
        "button, Add Delivery Address",
        "heading, Non-modal heading, level 1",
        "document",
      ]);
    });

    it('should not remove outside content from navigational shortcuts when aria-modal="false" - applied to the dialog role - move to previous heading', async () => {
      await virtual.clearItemTextLog();
      await virtual.clearSpokenPhraseLog();

      await virtual.perform(virtual.commands.moveToPreviousHeading);

      // Make sure the APG example "focusTrap" doesn't try to keep focus
      // within the modal so we can assert the virtual cursor would escape
      // the modal.
      (window as any).aria.Utils.IgnoreUtilFocusChanges = true;

      await virtual.perform(virtual.commands.moveToPreviousHeading);

      // Reset the APG example "focusTrap".
      (window as any).aria.Utils.IgnoreUtilFocusChanges = false;

      expect(await virtual.spokenPhraseLog()).toEqual([
        "heading, Add Delivery Address, level 2",
        "heading, Non-modal heading, level 1",
      ]);
    });

    it("should not limit navigation to the modal element when focus moves to an element outside the modal element", async () => {
      await virtual.clearItemTextLog();
      await virtual.clearSpokenPhraseLog();

      // Make sure the APG example "focusTrap" doesn't try to keep focus within
      // the modal and complicate the focus shift.
      (window as any).aria.Utils.IgnoreUtilFocusChanges = true;

      // Move the focus back to the button on the main page.
      screen.getByRole("button", { name: "Add Delivery Address" }).focus();

      // Reset the APG example "focusTrap".
      (window as any).aria.Utils.IgnoreUtilFocusChanges = false;

      await virtual.previous();

      expect(await virtual.spokenPhraseLog()).toEqual([
        "button, Add Delivery Address",
        "heading, Non-modal heading, level 1",
      ]);
    });
  });

  describe("when a modal is displayed without moving focus", () => {
    const flushMicrotasks = async () => {
      await Promise.resolve();
      await Promise.resolve();
    };

    beforeEach(async () => {
      document.body.innerHTML = `
        <h1>Page heading</h1>
        <button id="trigger" type="button">Open dialog</button>
        <button id="outside" type="button">Outside button</button>
        <div id="dialog" role="dialog" aria-modal="true" aria-label="Example dialog" hidden>
          <input id="dialog-input" aria-label="Dialog input">
        </div>
      `;

      await virtual.start({ container: document.body });
    });

    afterEach(async () => {
      jest.useRealTimers();
      await virtual.stop();
      document.body.innerHTML = "";
    });

    it("should move the virtual cursor to a newly displayed modal when focus remains on its trigger", async () => {
      const trigger = document.getElementById("trigger")!;
      const dialog = document.getElementById("dialog")!;

      trigger.focus();
      await flushMicrotasks();

      dialog.removeAttribute("hidden");
      await flushMicrotasks();

      expect(virtual.activeNode).toBe(dialog);
      expect(await virtual.spokenPhraseLog()).toEqual([
        "document",
        "button, Open dialog",
        "dialog, Example dialog, modal",
      ]);
    });

    it("should move the virtual cursor to a newly inserted modal when focus remains on its trigger", async () => {
      const trigger = document.getElementById("trigger")!;

      trigger.focus();
      await flushMicrotasks();

      const insertedDialog = document.createElement("div");
      insertedDialog.setAttribute("role", "dialog");
      insertedDialog.setAttribute("aria-modal", "true");
      insertedDialog.setAttribute("aria-label", "Inserted dialog");
      insertedDialog.innerHTML = "<p>Inserted content</p>";
      document.body.appendChild(insertedDialog);
      await flushMicrotasks();

      expect(virtual.activeNode).toBe(insertedDialog);
      expect(await virtual.lastSpokenPhrase()).toBe(
        "dialog, Inserted dialog, modal",
      );
    });

    it("should work with fake timers without advancing timers", async () => {
      jest.useFakeTimers();

      const trigger = document.getElementById("trigger")!;
      const dialog = document.getElementById("dialog")!;

      trigger.focus();
      await flushMicrotasks();

      dialog.removeAttribute("hidden");
      await flushMicrotasks();

      expect(virtual.activeNode).toBe(dialog);
      expect(await virtual.lastSpokenPhrase()).toBe(
        "dialog, Example dialog, modal",
      );
    });

    it("should not override focus moved into the newly displayed modal", async () => {
      const dialog = document.getElementById("dialog")!;
      const input = document.getElementById("dialog-input")!;

      dialog.removeAttribute("hidden");
      input.focus();
      await flushMicrotasks();

      expect(virtual.activeNode).toBe(input);
      expect(await virtual.lastSpokenPhrase()).toBe("textbox, Dialog input");
    });

    it("should not override focus moved outside as the modal is displayed", async () => {
      const dialog = document.getElementById("dialog")!;
      const outside = document.getElementById("outside")!;

      dialog.removeAttribute("hidden");
      outside.focus();
      await flushMicrotasks();

      expect(virtual.activeNode).toBe(outside);
      expect(await virtual.lastSpokenPhrase()).toBe("button, Outside button");
    });

    it("should not navigate to a modal that remains hidden", async () => {
      const trigger = document.getElementById("trigger")!;
      trigger.focus();
      await flushMicrotasks();

      expect(virtual.activeNode).toBe(trigger);
      expect(await virtual.lastSpokenPhrase()).toBe("button, Open dialog");
    });

    it("should not navigate to a newly displayed non-modal dialog", async () => {
      const trigger = document.getElementById("trigger")!;
      trigger.focus();
      await flushMicrotasks();

      const nonModalDialog = document.createElement("div");
      nonModalDialog.setAttribute("role", "dialog");
      nonModalDialog.setAttribute("aria-modal", "false");
      nonModalDialog.setAttribute("aria-label", "Non-modal dialog");
      document.body.appendChild(nonModalDialog);
      await flushMicrotasks();

      expect(virtual.activeNode).toBe(trigger);
      expect(await virtual.lastSpokenPhrase()).toBe("button, Open dialog");
    });

    it("should not reset the virtual cursor for mutations within an open modal", async () => {
      const dialog = document.getElementById("dialog")!;
      dialog.removeAttribute("hidden");
      await flushMicrotasks();

      const input = document.getElementById("dialog-input")!;
      input.focus();
      await flushMicrotasks();

      const content = document.createElement("p");
      content.textContent = "Additional dialog content";
      dialog.appendChild(content);
      await flushMicrotasks();

      expect(virtual.activeNode).toBe(input);
      expect(await virtual.lastSpokenPhrase()).toBe("textbox, Dialog input");
    });

    it("should navigate again when a modal is hidden and re-displayed", async () => {
      const trigger = document.getElementById("trigger")!;
      const dialog = document.getElementById("dialog")!;

      dialog.removeAttribute("hidden");
      await flushMicrotasks();
      expect(virtual.activeNode).toBe(dialog);

      dialog.setAttribute("hidden", "");
      trigger.focus();
      await flushMicrotasks();
      expect(virtual.activeNode).toBe(trigger);

      dialog.removeAttribute("hidden");
      await flushMicrotasks();
      expect(virtual.activeNode).toBe(dialog);
    });

    it("should navigate to the first modal when multiple modals are displayed concurrently", async () => {
      const trigger = document.getElementById("trigger")!;
      trigger.focus();
      await flushMicrotasks();

      const firstModal = document.createElement("div");
      firstModal.setAttribute("role", "dialog");
      firstModal.setAttribute("aria-modal", "true");
      firstModal.setAttribute("aria-label", "First modal");

      const secondModal = document.createElement("div");
      secondModal.setAttribute("role", "dialog");
      secondModal.setAttribute("aria-modal", "true");
      secondModal.setAttribute("aria-label", "Second modal");

      document.body.append(firstModal, secondModal);
      await flushMicrotasks();

      expect(virtual.activeNode).toBe(firstModal);
      expect(await virtual.lastSpokenPhrase()).toBe(
        "dialog, First modal, modal",
      );
    });
  });
});
