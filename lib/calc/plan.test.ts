import { describe, expect, it } from "vitest";
import {
  deloadStatus,
  measureFor,
  nextExerciseId,
  nextPlanDay,
  roundToStep,
  targetsForExercise,
  validatePlan,
  type LastSession,
} from "./plan";
import { UPPER_AB } from "@/lib/plan/upperAB";
import type { PlanExercise } from "@/lib/plan/types";

const dayA = UPPER_AB.days[0];
const dayB = UPPER_AB.days[1];
const ex = (day: typeof dayA, id: string) => day.exercises.find((e) => e.id === id)! as PlanExercise;
const dips = ex(dayA, "weighted_dips");
const bench = ex(dayB, "bench_press");
const curl = ex(dayA, "incline_curl");
const row = ex(dayA, "cable_row");
const lateral = ex(dayA, "lateral_raise");
const bwPullups = ex(dayB, "bw_pullups");

const session = (sets: LastSession["sets"], mode: LastSession["mode"] = "normal", loadPct = 100): LastSession => ({
  mode,
  loadPct,
  sets,
});

describe("roundToStep", () => {
  it("rounds to plate steps", () => {
    expect(roundToStep(68, 2.5)).toBe(67.5);
    expect(roundToStep(69, 2.5)).toBe(70);
    expect(roundToStep(51, 2.5)).toBe(50);
    expect(roundToStep(12.4, 1)).toBe(12);
  });
});

describe("targetsForExercise – top/back-off", () => {
  it("uses plan loads without history", () => {
    const t = targetsForExercise(dips, UPPER_AB, "normal", null);
    expect(t.sets.map((s) => [s.type, s.load, s.amrap])).toEqual([
      ["top", 60, false],
      ["backoff", 50, true],
      ["backoff", 50, true],
    ]);
    expect(t.sets[0].reps).toEqual({ min: 3, max: 5 });
    expect(t.rir).toEqual({ min: 0, max: 1 });
    expect(t.failureAllowed).toBe(false);
  });

  it("adds 2.5 kg when the top set hit the target reps, back-off keeps the gap", () => {
    const t = targetsForExercise(
      dips,
      UPPER_AB,
      "normal",
      session([
        { set_type: "top", reps: 5, weight_kg: 60 },
        { set_type: "backoff", reps: 8, weight_kg: 50 },
        { set_type: "backoff", reps: 7, weight_kg: 50 },
      ]),
    );
    expect(t.sets.map((s) => s.load)).toEqual([62.5, 52.5, 52.5]);
    expect(t.sets[0].progressed).toBe(true);
    expect(t.sets[1].lastReps).toBe(8);
    expect(t.sets[2].lastReps).toBe(7);
  });

  it("keeps the load when the target was missed", () => {
    const t = targetsForExercise(dips, UPPER_AB, "normal", session([{ set_type: "top", reps: 4, weight_kg: 62.5 }]));
    expect(t.sets[0].load).toBe(62.5);
    expect(t.sets[0].progressed).toBe(false);
  });

  it("bench back-off is 85 % of the top set, rounded to 2.5", () => {
    const t = targetsForExercise(bench, UPPER_AB, "normal", session([{ set_type: "top", reps: 6, weight_kg: 80 }]));
    expect(t.sets.map((s) => s.load)).toEqual([80, 67.5, 67.5]);
  });

  it("bench without any load has no suggestion", () => {
    const t = targetsForExercise(bench, UPPER_AB, "normal", null);
    expect(t.sets.map((s) => s.load)).toEqual([null, null, null]);
  });
});

describe("targetsForExercise – double progression", () => {
  it("adds the isolation increment once every working set hit the top of the range", () => {
    const t = targetsForExercise(
      curl,
      UPPER_AB,
      "normal",
      session([
        { set_type: "working", reps: 12, weight_kg: 12 },
        { set_type: "working", reps: 12, weight_kg: 12 },
        { set_type: "working", reps: 12, weight_kg: 12 },
      ]),
    );
    expect(t.sets.map((s) => s.load)).toEqual([14, 14, 14]);
    expect(t.sets[2].technique).toBe("drop_set");
    expect(t.failureAllowed).toBe(true);
  });

  it("stays when one set fell short", () => {
    const t = targetsForExercise(
      curl,
      UPPER_AB,
      "normal",
      session([
        { set_type: "working", reps: 12, weight_kg: 12 },
        { set_type: "working", reps: 11, weight_kg: 12 },
        { set_type: "working", reps: 12, weight_kg: 12 },
      ]),
    );
    expect(t.sets[0].load).toBe(12);
    expect(t.sets[0].progressed).toBe(false);
  });

  it("does not progress when the last session had fewer sets", () => {
    const t = targetsForExercise(row, UPPER_AB, "normal", session([{ set_type: "working", reps: 12, weight_kg: 50 }]));
    expect(t.sets[0].load).toBe(50);
  });

  it("bodyweight AMRAP keeps 0 kg and shows last reps", () => {
    const t = targetsForExercise(
      bwPullups,
      UPPER_AB,
      "normal",
      session([
        { set_type: "working", reps: 12, weight_kg: 0 },
        { set_type: "working", reps: 10, weight_kg: 0 },
      ]),
    );
    expect(t.sets.map((s) => [s.load, s.amrap, s.lastReps])).toEqual([
      [0, true, 12],
      [0, true, 10],
      [0, true, null],
    ]);
  });
});

describe("targetsForExercise – modes", () => {
  const last = session([
    { set_type: "top", reps: 5, weight_kg: 60 },
    { set_type: "backoff", reps: 8, weight_kg: 50 },
  ]);

  it("reentry week 1: 85 % load, 2/3 of the sets, no techniques, RIR 2–3", () => {
    const t = targetsForExercise(dips, UPPER_AB, "reentry_1", last);
    // 62.5 × 0.85 = 53.1 → 52.5 ; 52.5 × 0.85 = 44.6 → 45
    expect(t.sets.map((s) => s.load)).toEqual([52.5, 45]);
    expect(t.rir).toEqual({ min: 2, max: 3 });
    const lat = targetsForExercise(lateral, UPPER_AB, "reentry_1", null);
    expect(lat.sets).toHaveLength(2);
    expect(lat.sets.every((s) => s.technique == null)).toBe(true);
    expect(lat.failureAllowed).toBe(false);
  });

  it("reentry week 2: technique only on the last set", () => {
    const t = targetsForExercise(lateral, UPPER_AB, "reentry_2", null);
    expect(t.sets.map((s) => s.technique)).toEqual([null, null, "myo_reps"]);
  });

  it("normalises loads from a reentry session and does not progress from it", () => {
    const t = targetsForExercise(
      dips,
      UPPER_AB,
      "normal",
      session([{ set_type: "top", reps: 5, weight_kg: 51 }], "reentry_1", 85),
    );
    expect(t.sets[0].load).toBe(60);
    expect(t.sets[0].progressed).toBe(false);
  });

  it("deload: no techniques, no failure", () => {
    const t = targetsForExercise(lateral, UPPER_AB, "deload", null);
    expect(t.sets.every((s) => s.technique == null)).toBe(true);
    expect(t.failureAllowed).toBe(false);
    expect(t.rir).toEqual({ min: 2, max: 3 });
  });
});

describe("nextPlanDay", () => {
  const days = [{ id: "a" }, { id: "b" }];
  it("rotates", () => {
    expect(nextPlanDay(days, null)).toBe("a");
    expect(nextPlanDay(days, "a")).toBe("b");
    expect(nextPlanDay(days, "b")).toBe("a");
    expect(nextPlanDay(days, "deleted")).toBe("a");
    expect(nextPlanDay([], null)).toBeNull();
  });
});

describe("deloadStatus", () => {
  const rules = UPPER_AB.rules;
  it("counts weeks since plan start", () => {
    const s = deloadStatus([{ date: "2026-10-01", plan_mode: "normal" }], "2026-11-06", rules);
    expect(s).toEqual({ weeksSince: 5, due: true, overdue: false });
  });
  it("counts from the last deload", () => {
    const s = deloadStatus(
      [
        { date: "2026-09-01", plan_mode: "normal" },
        { date: "2026-10-20", plan_mode: "deload" },
        { date: "2026-11-01", plan_mode: "normal" },
      ],
      "2026-11-06",
      rules,
    );
    expect(s.weeksSince).toBe(2);
    expect(s.due).toBe(false);
  });
  it("is overdue after 6 weeks", () => {
    expect(deloadStatus([{ date: "2026-09-01", plan_mode: null }], "2026-11-06", rules).overdue).toBe(true);
  });
  it("handles no workouts", () => {
    expect(deloadStatus([], "2026-11-06", rules)).toEqual({ weeksSince: null, due: false, overdue: false });
  });
});

describe("nextExerciseId", () => {
  const list = (done: number[]) => [
    { key: "dips", superset: null, target: 3, done: done[0] },
    { key: "press", superset: "A3", target: 2, done: done[1] },
    { key: "row", superset: "A3", target: 2, done: done[2] },
    { key: "abs", superset: null, target: 2, done: done[3], optional: true },
    { key: "lat", superset: null, target: 3, done: done[4] },
  ];
  it("stays on a straight exercise until done", () => {
    expect(nextExerciseId(list([1, 0, 0, 0, 0]), "dips")).toBe("dips");
    expect(nextExerciseId(list([3, 0, 0, 0, 0]), "dips")).toBe("press");
  });
  it("alternates inside a superset", () => {
    expect(nextExerciseId(list([3, 1, 0, 0, 0]), "press")).toBe("row");
    expect(nextExerciseId(list([3, 1, 1, 0, 0]), "row")).toBe("press");
    expect(nextExerciseId(list([3, 2, 1, 0, 0]), "press")).toBe("row");
    expect(nextExerciseId(list([3, 2, 2, 0, 0]), "row")).toBe("lat");
  });
  it("skips optional exercises first, returns null when done", () => {
    expect(nextExerciseId(list([3, 2, 2, 0, 3]), "lat")).toBe("abs");
    expect(nextExerciseId(list([3, 2, 2, 2, 3]), "lat")).toBeNull();
  });
});

describe("measureFor", () => {
  it("derives the exercise measure from the load type", () => {
    expect(measureFor(dips)).toBe("bodyweight_plus_weight");
    expect(measureFor(bench)).toBe("weight_reps");
    expect(measureFor(ex(dayB, "ab_wheel"))).toBe("reps_only");
  });
});

describe("validatePlan", () => {
  it("accepts the default plan", () => {
    const r = validatePlan(JSON.parse(JSON.stringify(UPPER_AB)));
    expect(r.errors).toEqual([]);
    expect(r.plan?.days).toHaveLength(2);
  });
  it("reports readable errors", () => {
    const r = validatePlan({
      days: [
        { id: "x", name: "X", exercises: [{ name: "", category: "foo", loadType: "absolute", sets: [{ type: "top", reps: { min: 5, max: 3 } }] }] },
        { id: "x", name: "Y", exercises: [] },
      ],
    });
    expect(r.plan).toBeNull();
    expect(r.errors).toContain("X, Übung 1: „name“ fehlt.");
    expect(r.errors).toContain("X, Übung 1, Satz 1: Wiederholungsbereich ungültig.");
    expect(r.errors.some((e) => e.includes("doppelt"))).toBe(true);
  });
  it("rejects non-objects", () => {
    expect(validatePlan(null).errors).toHaveLength(1);
    expect(validatePlan({}).errors[0]).toContain("days");
  });
});
