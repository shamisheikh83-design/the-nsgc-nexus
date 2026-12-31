import { describe, expect, it } from "vitest";
import { fitPicture, PICTURE_MAX_TEXT, pictureOk, withoutPicture } from "./picture";

describe("company picture", () => {
  it("keeps the shape and never enlarges", () => {
    expect(fitPicture(4000, 2000)).toEqual({ w: 320, h: 160 });
    expect(fitPicture(100, 60)).toEqual({ w: 100, h: 60 });
    expect(fitPicture(9000, 3)).toEqual({ w: 320, h: 1 });
    expect(fitPicture(0, 0)).toEqual({ w: 320, h: 320 });
  });
  it("takes nothing, a small uploaded picture or an https address", () => {
    for (const v of [null, "", "https://a.example/l.png", "data:image/webp;base64,UklGRg=="])
      expect(pictureOk(v), String(v)).toBe(true);
    for (const v of [
      "http://a.example/l.png",
      "javascript:alert(1)",
      "data:text/html;base64,AAAA",
      "data:image/svg+xml;base64,AAAA",
      "data:image/png;base64," + "A".repeat(PICTURE_MAX_TEXT),
    ])
      expect(pictureOk(v), v.slice(0, 40)).toBe(false);
  });
  it("keeps the picture itself out of the audit log", () => {
    expect(withoutPicture({ name: "A", logo_url: "data:image/png;base64,AA" })).toEqual({
      name: "A",
      logo_url: "(uploaded picture)",
    });
    const web = { logo_url: "https://a.example/l.png" };
    expect(withoutPicture(web)).toBe(web);
    expect(withoutPicture(null)).toBeNull();
  });
});
