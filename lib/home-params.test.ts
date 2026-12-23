import { describe, expect, it } from "vitest";
import { homeHref, newStoreHref, parseHomeParams, storeHref, type HomeParams } from "./home-params";

const TODAY = "2026-12-22";

describe("parseHomeParams", () => {
  it("accepts «all» and any day of this week", () => {
    expect(parseHomeParams({ day: "all", view: "map" }, TODAY)).toEqual({ day: "all", view: "map" });
    expect(parseHomeParams({ day: "2026-12-28" }, TODAY)).toEqual({ day: "2026-12-28", view: "list" });
  });

  it("falls back to today and list for anything else", () => {
    for (const day of [undefined, "", "2026-12-21", "2026-12-29", "2026-13-40", "2026-12-2", "x", ["2026-12-23", "all"]]) {
      expect(parseHomeParams({ day }, TODAY).day).toBe(TODAY);
    }
    expect(parseHomeParams({ view: "grid" }, TODAY).view).toBe("list");
    expect(parseHomeParams({ view: ["map", "map"] }, TODAY).view).toBe("list");
  });
});

describe("hrefs", () => {
  it("leave defaults out", () => {
    expect(homeHref({ day: TODAY, view: "list" }, TODAY)).toBe("/");
    expect(homeHref({ day: "all", view: "map" }, TODAY)).toBe("/?day=all&view=map");
    expect(storeHref("id1", { day: TODAY, view: "list" }, TODAY)).toBe("/stores/id1");
    expect(storeHref("id1", { day: "2026-12-25", view: "map" }, TODAY)).toBe("/stores/id1?day=2026-12-25&view=map");
  });

  it("round-trip through the parser", () => {
    const all: HomeParams[] = [
      { day: TODAY, view: "map" },
      { day: "2026-12-26", view: "list" },
      { day: "all", view: "list" },
    ];
    for (const p of all) {
      const q = new URL(homeHref(p, TODAY), "http://x").searchParams;
      expect(parseHomeParams({ day: q.get("day") ?? undefined, view: q.get("view") ?? undefined }, TODAY)).toEqual(p);
    }
  });
});

describe("newStoreHref", () => {
  it("carries the held place, rounded", () => {
    const at = new URL(newStoreHref(49.83970049, 24.02970051), "https://x.example").searchParams.get("at");
    expect(at).toBe("49.8397, 24.029701");
  });
});
