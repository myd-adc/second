import { describe, expect, it } from "vitest";
import type { StoreWithDetails } from "@/lib/db/types";
import { validateStoreInput } from "@/lib/validate-store";
import { emptyFormState, formStateFromStore, newRuleState, previewDates, toPayload } from "./form-state";

const TODAY = "2026-10-17"; // Saturday

describe("form-state", () => {
  it("a new store knows nothing about its hours, and does not invent them", () => {
    const s = emptyFormState();
    expect(s.hours.map((h) => h.mode)).toEqual(Array(7).fill("unknown"));
    expect(toPayload(s).hours).toEqual([]);
    expect(s.rules).toEqual([]);
  });

  it("weekly days expand into one rule per day", () => {
    const rule = { ...newRuleState(TODAY, "a"), weekdays: [4, 1], timeOfDay: "09:00" };
    const r = validateStoreInput(toPayload({ ...emptyFormState(), name: "Бук", rules: [rule] }));
    expect(r.ok && r.value.rules).toEqual([
      { rule: { kind: "weekly", weekday: 1 }, isActive: true, timeOfDay: "09:00", note: "" },
      { rule: { kind: "weekly", weekday: 4 }, isActive: true, timeOfDay: "09:00", note: "" },
    ]);
  });

  it("a weekly rule without days is a visible error, not a lost rule", () => {
    const r = validateStoreInput(toPayload({ ...emptyFormState(), name: "Бук", rules: [newRuleState(TODAY, "a")] }));
    expect(r).toEqual({ ok: false, error: "Вибери день завозу" });
  });

  it("days count towards the limit of ten rules", () => {
    const rules = ["a", "b"].map((k) => ({ ...newRuleState(TODAY, k), note: k, weekdays: [0, 1, 2, 3, 4, 5] }));
    expect(validateStoreInput(toPayload({ ...emptyFormState(), name: "Бук", rules })).ok).toBe(false);
  });

  it("previewDates shows the next four dates and skips unfinished or inactive rules", () => {
    const base = newRuleState(TODAY, "a");
    expect(previewDates([{ ...base, weekdays: [1, 4] }], TODAY)).toEqual(["2026-10-20", "2026-10-23", "2026-10-27", "2026-10-30"]);
    expect(previewDates([base, { ...base, kind: "every_n_weeks", anchorDate: "" }], TODAY)).toEqual([]);
    expect(previewDates([{ ...base, weekdays: [1], isActive: false }], TODAY)).toEqual([]);
  });

  it("empty state with a name round-trips through toPayload -> validateStoreInput", () => {
    const r = validateStoreInput(JSON.parse(JSON.stringify(toPayload({ ...emptyFormState(), name: "Бук" }))));
    expect(r.ok).toBe(true);
  });

  it("every_n_weeks derives weekday from the anchor date", () => {
    const state = {
      ...emptyFormState(),
      name: "Ласка",
      hours: emptyFormState().hours.map((h, i) => (i === 6 ? { ...h, mode: "closed" as const } : h)),
      rules: [
        { ...newRuleState(TODAY, "a"), kind: "every_n_weeks" as const, intervalWeeks: "3", anchorDate: "2026-10-14", timeOfDay: "11:30" },
        { ...newRuleState(TODAY, "b"), kind: "monthly_nth" as const, weekday: 4, nth: "-1" },
        { ...newRuleState(TODAY, "c"), kind: "irregular" as const, weekday: 5, isActive: false },
        { ...newRuleState(TODAY, "d"), kind: "weekly" as const, weekdays: [1], note: "вранці" },
      ],
    };
    const payload = JSON.parse(JSON.stringify(toPayload(state)));
    expect(payload.rules[0].rule).toEqual({ kind: "every_n_weeks", weekday: 2, intervalWeeks: 3, anchorDate: "2026-10-14" });
    const r = validateStoreInput(payload);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.rules[0].timeOfDay).toBe("11:30");
      expect(r.value.rules[1].rule).toEqual({ kind: "monthly_nth", weekday: 4, nth: -1 });
      expect(r.value.rules[2]).toMatchObject({ rule: { kind: "irregular" }, isActive: false });
      expect(r.value.hours).toEqual([{ weekday: 6, isClosed: true, opens: null, closes: null }]);
    }
  });

  it("new every_n_weeks rule defaults anchor to today; interval below 2 is rejected by the server validator", () => {
    const rule = { ...newRuleState(TODAY, "a"), kind: "every_n_weeks" as const, intervalWeeks: "1" };
    expect(rule.anchorDate).toBe(TODAY);
    expect(validateStoreInput(toPayload({ ...emptyFormState(), name: "x", rules: [rule] })).ok).toBe(false);
  });

  it("garbage anchor yields a validation error, not a crash", () => {
    const rule = { ...newRuleState(TODAY, "a"), kind: "every_n_weeks" as const, intervalWeeks: "2", anchorDate: "" };
    expect(validateStoreInput(toPayload({ ...emptyFormState(), name: "x", rules: [rule] })).ok).toBe(false);
  });

  it("coordinates text is parsed into lat/lng; blank means none", () => {
    const base = { ...emptyFormState(), name: "Бук" };
    expect(toPayload({ ...base, coordinates: " 50.4501,  30.5234 " })).toMatchObject({ lat: 50.4501, lng: 30.5234 });
    expect(toPayload({ ...base, coordinates: "" })).toMatchObject({ lat: null, lng: null });
    const r = validateStoreInput(JSON.parse(JSON.stringify(toPayload({ ...base, coordinates: "-12.5 77" }))));
    expect(r.ok && r.value).toMatchObject({ lat: -12.5, lng: 77 });
  });

  it("invalid coordinates text is a clear validation error, not a silent drop", () => {
    for (const coordinates of ["50.4501", "95, 30", "abc"]) {
      const r = validateStoreInput(JSON.parse(JSON.stringify(toPayload({ ...emptyFormState(), name: "Бук", coordinates }))));
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain("Координати");
    }
  });

  it("formStateFromStore prefills coordinates from stored lat/lng", () => {
    const store = { id: "3f2b8c1e-5a4d-4e8f-9b0a-1c2d3e4f5a6b", name: "Бук", address: null, lat: 50.1, lng: 30.2, notes: null, createdBy: "u", hours: [], rules: [], events: [] };
    expect(formStateFromStore(store).coordinates).toBe("50.1, 30.2");
    expect(formStateFromStore({ ...store, lat: null, lng: null }).coordinates).toBe("");
  });

  it("formStateFromStore keeps all rules (incl. inactive), id, lat/lng; missing hours stay unknown", () => {
    const store: StoreWithDetails = {
      id: "3f2b8c1e-5a4d-4e8f-9b0a-1c2d3e4f5a6b",
      name: "Бук",
      address: null,
      lat: 50.1,
      lng: 30.2,
      notes: "n",
      createdBy: "u",
      hours: [{ weekday: 0, opens: "08:00", closes: "20:00", isClosed: false }, { weekday: 6, opens: null, closes: null, isClosed: true }],
      rules: [
        { id: "r1", rule: { kind: "every_n_weeks", weekday: 2, intervalWeeks: 2, anchorDate: "2026-10-14" }, isActive: false, timeOfDay: "09:00", note: "" },
        { id: "r2", rule: { kind: "irregular" }, isActive: true, timeOfDay: null, note: "x" },
      ],
      events: [],
    };
    const s = formStateFromStore(store);
    expect(s.hours[0]).toMatchObject({ mode: "open", opens: "08:00", closes: "20:00" });
    expect(s.hours[3].mode).toBe("unknown");
    expect(s.hours[6].mode).toBe("closed");
    expect(s.rules).toHaveLength(2);
    expect(s.rules[0]).toMatchObject({ kind: "every_n_weeks", isActive: false, timeOfDay: "09:00" });
    const r = validateStoreInput(JSON.parse(JSON.stringify(toPayload(s))));
    expect(r.ok && r.value).toMatchObject({ id: store.id, lat: 50.1, lng: 30.2, address: null });
  });

  it("store -> form -> payload keeps every rule; equal weekly rules share one editor", () => {
    const weekly = (id: string, weekday: number, over = {}) => ({ id, rule: { kind: "weekly" as const, weekday }, isActive: true, timeOfDay: "09:00", note: "", ...over });
    const store: StoreWithDetails = {
      id: "3f2b8c1e-5a4d-4e8f-9b0a-1c2d3e4f5a6b", name: "Бук", address: null, lat: null, lng: null, notes: null, createdBy: "u", hours: [], events: [],
      rules: [
        weekly("1", 1),
        weekly("2", 4),
        weekly("3", 5, { note: "взуття" }),
        weekly("4", 6, { isActive: false }),
        { id: "5", rule: { kind: "monthly_nth", weekday: 2, nth: -1 }, isActive: true, timeOfDay: null, note: "" },
      ],
    };
    const s = formStateFromStore(store);
    expect(s.rules.map((r) => r.weekdays)).toEqual([[1, 4], [5], [6], []]);
    const r = validateStoreInput(toPayload(s));
    const strip = store.rules.map((x) => ({ rule: x.rule, isActive: x.isActive, timeOfDay: x.timeOfDay, note: x.note }));
    expect(r.ok && r.value.rules).toEqual(strip);
  });
});
