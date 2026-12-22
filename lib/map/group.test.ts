import { describe, expect, it } from "vitest";
import { groupPins, type Box } from "./group";

const box = (id: string, x: number, y: number, w = 80, h = 40): Box => ({ id, x, y, w, h });
const ids = (pins: Box[]) => groupPins(pins).map((g) => g.map((p) => p.id));

describe("groupPins", () => {
  it("keeps pins that do not overlap apart", () => {
    expect(ids([box("a", 0, 0), box("b", 200, 0), box("c", 0, 100)])).toEqual([["a"], ["b"], ["c"]]);
  });
  it("touching edges do not overlap", () => {
    expect(ids([box("a", 0, 0), box("b", 80, 0), box("c", 0, 40)])).toEqual([["a"], ["b"], ["c"]]);
  });
  it("joins a chain into one group, whatever the order", () => {
    expect(ids([box("a", 0, 0), box("b", 60, 0), box("c", 120, 0)])).toEqual([["a", "b", "c"]]);
    expect(ids([box("a", 0, 0), box("c", 120, 0), box("x", 0, 500), box("b", 60, 0)])).toEqual([["a", "c", "b"], ["x"]]);
  });
  it("same place and empty input", () => {
    expect(ids([box("a", 5, 5), box("b", 5, 5)])).toEqual([["a", "b"]]);
    expect(ids([])).toEqual([]);
  });
});
