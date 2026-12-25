import { describe, expect, it } from "vitest";
import { addHtml, applyCss, setHtml } from "../src/ui/dom";

describe("CSP-safe markup helpers (D-006)", () => {
  it("applies template styles through the CSSOM and leaves no style attribute markup behind", () => {
    const el = document.createElement("div");
    setHtml(el, '<p style="padding:20px 16px">x</p><i style="width:28.5%"></i>');
    const [p, i] = [el.querySelector("p"), el.querySelector("i")];
    expect(p?.style.padding).toBe("20px 16px");
    expect(i?.style.width).toBe("28.5%");
    expect(el.querySelector("[data-css]")).toBeNull();
  });

  it("works for insertAdjacentHTML and static data-css markup", () => {
    const el = document.createElement("div");
    el.innerHTML = '<b data-css="margin-top:8px"></b>';
    applyCss(el);
    addHtml(el, "beforeend", '<u style="color:red"></u>');
    expect(el.querySelector("b")?.style.marginTop).toBe("8px");
    expect(el.querySelector("u")?.style.color).toBe("red");
  });
});
