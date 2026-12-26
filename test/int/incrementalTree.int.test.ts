import { virtual } from "../../src/index.js";

describe("Incremental Accessibility Tree Updates", () => {
  afterEach(async () => {
    await virtual.stop();
    document.body.innerHTML = "";
  });

  it("should reflect attribute mutations and preserve untouched siblings", async () => {
    document.body.innerHTML = `
      <ul>
        <li><button aria-label="First">One</button></li>
        <li><button aria-label="Second">Two</button></li>
      </ul>
    `;

    await virtual.start({ container: document.body });

    const buttons = document.querySelectorAll("button");
    buttons[1].setAttribute("aria-label", "Second Updated");

    const phrases: string[] = [];

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
      phrases.push(await virtual.lastSpokenPhrase());
    }

    expect(phrases).toContain("button, First");
    expect(phrases).toContain("button, Second Updated");
    expect(phrases).not.toContain("button, Second");
  });

  it("should update list setsize and posinset on appendChild and removeChild", async () => {
    document.body.innerHTML = `
      <ul>
        <li><button>One</button></li>
        <li><button>Two</button></li>
      </ul>
    `;

    await virtual.start({ container: document.body });

    const list = document.querySelector("ul")!;
    const item = document.createElement("li");
    item.innerHTML = "<button>Three</button>";
    list.appendChild(item);

    await virtual.next(); // list
    await virtual.next(); // first listitem
    expect(await virtual.lastSpokenPhrase()).toBe(
      "listitem, level 1, position 1, set size 3",
    );

    list.removeChild(item);

    await virtual.previous(); // back to list
    await virtual.next(); // first listitem again
    expect(await virtual.lastSpokenPhrase()).toBe(
      "listitem, level 1, position 1, set size 2",
    );
  });

  it("should reflect visibility transitions via hidden and aria-hidden", async () => {
    document.body.innerHTML = `
      <div>
        <button id="a">Alpha</button>
        <button id="b" hidden>Beta</button>
      </div>
    `;

    await virtual.start({ container: document.body });

    const btnA = document.getElementById("a")!;
    const btnB = document.getElementById("b")!;

    btnB.removeAttribute("hidden");
    btnA.setAttribute("aria-hidden", "true");

    const phrases: string[] = [];

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
      phrases.push(await virtual.lastSpokenPhrase());
    }

    expect(phrases).not.toContain("button, Alpha");
    expect(phrases).toContain("button, Beta");
  });

  it("should reflect characterData transitions including empty and non-empty text", async () => {
    document.body.innerHTML = "<p>Hello</p>";

    await virtual.start({ container: document.body });

    const textNode = document.querySelector("p")!.firstChild as Text;
    textNode.data = "   ";

    await virtual.next(); // paragraph (empty, no text child)
    expect(await virtual.lastSpokenPhrase()).toBe("paragraph");
    await virtual.next(); // end of document
    expect(await virtual.lastSpokenPhrase()).toBe("end of document");

    textNode.data = "Restored";

    await virtual.next(); // document
    await virtual.next(); // paragraph
    await virtual.next(); // Restored
    expect(await virtual.lastSpokenPhrase()).toBe("Restored");
  });

  it("should update aria-labelledby dependents when referenced hidden label text changes", async () => {
    document.body.innerHTML = `
      <span id="lbl" hidden>Initial Label</span>
      <button aria-labelledby="lbl">Fallback</button>
    `;

    await virtual.start({ container: document.body });

    const labelSpan = document.getElementById("lbl")!;
    labelSpan.firstChild!.nodeValue = "Updated Label";

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Updated Label");
  });

  it("should reflect inherited inert and explicit presentational role transitions", async () => {
    document.body.innerHTML = `
      <section id="sec">
        <button>Action</button>
      </section>
    `;

    await virtual.start({ container: document.body });

    const section = document.getElementById("sec")!;
    section.setAttribute("inert", "");

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("document");

    section.removeAttribute("inert");
    section.setAttribute("role", "presentation");

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Action");
  });

  it("should reflect <details open> toggling", async () => {
    document.body.innerHTML = `
      <details id="det">
        <summary>More info</summary>
        <p>Hidden details</p>
      </details>
    `;

    await virtual.start({ container: document.body });

    const details = document.getElementById("det")!;
    details.setAttribute("open", "");

    const phrases: string[] = [];

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
      phrases.push(await virtual.lastSpokenPhrase());
    }

    expect(phrases).toContain("Hidden details");
  });

  it("should update associated control when label text changes", async () => {
    document.body.innerHTML = `
      <label for="email">Email</label>
      <input id="email" type="text" />
    `;

    await virtual.start({ container: document.body });

    const label = document.querySelector("label")!;
    label.firstChild!.nodeValue = "Work Email";

    const phrases: string[] = [];

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
      phrases.push(await virtual.lastSpokenPhrase());
    }

    expect(phrases).toContain("textbox, Work Email");
  });

  it("should update aria-labelledby when attribute changes or target element is added/removed", async () => {
    document.body.innerHTML = `
      <span id="l1">First</span>
      <span id="l2">Second</span>
      <button id="btn" aria-labelledby="l1">Fallback</button>
    `;

    await virtual.start({ container: document.body });

    const btn = document.getElementById("btn")!;
    btn.setAttribute("aria-labelledby", "l2");

    await virtual.next(); // First
    await virtual.next(); // Second
    await virtual.next(); // button
    expect(await virtual.lastSpokenPhrase()).toBe("button, Second");

    const l2 = document.getElementById("l2")!;
    l2.remove();

    await virtual.next(); // document
    await virtual.next(); // First
    await virtual.next(); // button now uses fallback
    expect(await virtual.lastSpokenPhrase()).toBe("button, Fallback");

    const newL2 = document.createElement("span");
    newL2.id = "l2";
    newL2.textContent = "Readded";
    document.body.insertBefore(newL2, btn);

    await virtual.next(); // document
    await virtual.next(); // First
    await virtual.next(); // Readded
    await virtual.next(); // button
    expect(await virtual.lastSpokenPhrase()).toBe("button, Readded");
  });

  it("should handle role changes and radio group structural mutations", async () => {
    document.body.innerHTML = `
      <form id="f">
        <input type="radio" name="grp" aria-label="R1" />
        <input type="radio" name="grp" aria-label="R2" />
      </form>
      <div id="box"><button>Inside</button></div>
    `;

    await virtual.start({ container: document.body });

    const form = document.getElementById("f")!;
    const r3 = document.createElement("input");
    r3.type = "radio";
    r3.name = "grp";
    r3.setAttribute("aria-label", "R3");
    form.appendChild(r3);

    await virtual.next(); // form
    await virtual.next(); // R1
    expect(await virtual.lastSpokenPhrase()).toContain("set size 3");

    r3.remove();
    await virtual.next(); // R2
    expect(await virtual.lastSpokenPhrase()).toContain("set size 2");

    const box = document.getElementById("box")!;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Modal");

    await virtual.next(); // end of form
    await virtual.next(); // dialog
    expect(await virtual.lastSpokenPhrase()).toBe("dialog, Modal");
  });

  it("should fall back to full rebuild when style elements are added or removed", async () => {
    document.body.innerHTML = "<button class=\"hide-me\">Visible</button>";

    await virtual.start({ container: document.body });

    const style = document.createElement("style");
    style.textContent = ".hide-me { display: none; }";
    document.body.appendChild(style);

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("document");

    style.remove();

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Visible");

    const dynamicStyle = document.createElement("style");
    dynamicStyle.appendChild(document.createTextNode(""));
    document.body.appendChild(dynamicStyle);
    await virtual.next();

    dynamicStyle.firstChild!.nodeValue = ".hide-me { display: none; }";
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("document");
  });

  it("should handle childList mutations on <details>, wrapper id refs, and id attribute updates", async () => {
    document.body.innerHTML = `
      <details id="det" open>
        <summary>Info</summary>
      </details>
      <button id="target" aria-labelledby="nested-lbl">Fallback</button>
    `;

    await virtual.start({ container: document.body });

    const details = document.getElementById("det")!;
    const para = document.createElement("p");
    para.textContent = "Added detail";
    details.appendChild(para);

    const wrapper = document.createElement("div");
    wrapper.innerHTML = "<span id=\"nested-lbl\">Nested Label</span>";
    document.body.appendChild(wrapper);

    const phrases: string[] = [];

    while ((await virtual.lastSpokenPhrase()) !== "end of document") {
      await virtual.next();
      phrases.push(await virtual.lastSpokenPhrase());
    }

    expect(phrases).toContain("Added detail");
    expect(phrases).toContain("button, Nested Label");

    const target = document.getElementById("target")!;
    target.setAttribute("id", "target-renamed");
    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("document");
  });

  it("should ignore mutations inside hidden subtrees that remain hidden", async () => {
    document.body.innerHTML = `
      <div hidden><span id="h">Secret</span></div>
      <button>Shown</button>
    `;

    await virtual.start({ container: document.body });

    const hiddenSpan = document.getElementById("h")!;
    hiddenSpan.setAttribute("data-test", "1");

    await virtual.next();
    expect(await virtual.lastSpokenPhrase()).toBe("button, Shown");
  });
});
