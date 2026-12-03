import { describe, expect, it } from "vitest";
import { isPlateau, personalRecords, sessionValue, trend, weeklyCategoryRows } from "./analysis";
import { summarizeSessions } from "./progress";

const p = (date: string, value: number) => ({ date, value });

describe("sessionValue", () => {
  const [s] = summarizeSessions(
    "weight_reps",
    [
      { workout_id: "w", date: "2026-11-02", set_index: 0, reps: 5, weight_kg: 100, duration_s: null, distance_m: null },
      { workout_id: "w", date: "2026-11-02", set_index: 1, reps: 8, weight_kg: 85, duration_s: null, distance_m: null },
    ],
    null,
  );
  it("computes each metric", () => {
    expect(sessionValue("weight_reps", s, "main")).toBe(116.7);
    expect(sessionValue("weight_reps", s, "max_weight")).toBe(100);
    expect(sessionValue("weight_reps", s, "tonnage")).toBe(1180);
    expect(sessionValue("weight_reps", s, "total_reps")).toBe(13);
  });
});

describe("trend", () => {
  it("compares with the value 4 weeks ago", () => {
    const t = trend([p("2026-10-01", 100), p("2026-10-20", 105), p("2026-11-10", 110)], "2026-11-15");
    // cutoff 2026-10-18 → baseline 100 (2026-10-01)
    expect(t).toEqual({ current: 110, best: 110, baseline: 100, change: 10, changePct: 10 });
  });
  it("uses the first value when all points are recent", () => {
    expect(trend([p("2026-11-01", 50), p("2026-11-10", 55)], "2026-11-15")?.baseline).toBe(50);
  });
  it("handles empty / zero", () => {
    expect(trend([], "2026-11-15")).toBeNull();
    expect(trend([p("2026-11-01", 0), p("2026-11-02", 3)], "2026-11-15")?.changePct).toBeNull();
  });
});

describe("personalRecords", () => {
  it("lists sessions that beat all earlier ones", () => {
    expect(personalRecords([p("a", 100), p("b", 98), p("c", 102), p("d", 102), p("e", 105)])).toEqual([
      { date: "c", value: 102, previous: 100 },
      { date: "e", value: 105, previous: 102 },
    ]);
    expect(personalRecords([p("a", 1)])).toEqual([]);
  });
});

describe("isPlateau", () => {
  it("detects 4 sessions without a new best", () => {
    expect(isPlateau([p("a", 100), p("b", 105), p("c", 103), p("d", 105), p("e", 104), p("f", 100)])).toBe(true);
    expect(isPlateau([p("a", 100), p("b", 105), p("c", 103), p("d", 106), p("e", 104), p("f", 100)])).toBe(false);
  });
  it("needs more than n sessions", () => {
    expect(isPlateau([p("a", 1), p("b", 1), p("c", 1), p("d", 1)])).toBe(false);
  });
});

describe("weeklyCategoryRows", () => {
  it("fills every week and category", () => {
    expect(
      weeklyCategoryRows(
        [
          { date: "2026-11-03", category: "push" },
          { date: "2026-11-04", category: "push" },
          { date: "2026-11-12", category: "pull" },
        ],
        ["2026-10-26", "2026-11-02", "2026-11-09"],
        ["push", "pull"],
      ),
    ).toEqual([
      { week: "2026-10-26", push: 0, pull: 0 },
      { week: "2026-11-02", push: 2, pull: 0 },
      { week: "2026-11-09", push: 0, pull: 1 },
    ]);
  });
});
