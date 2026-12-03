import { describe, expect, it } from "vitest";
import { applyDayOverrides, removePlanExercise, resizeSets, setPlanSetCount, swapPlanExercise } from "./planOverrides";
import { UPPER_AB } from "@/lib/plan/upperAB";

const dayA = UPPER_AB.days[0];
const lateral = dayA.exercises.find((e) => e.id === "lateral_raise")!;

describe("resizeSets", () => {
  it("shortens from the end", () => {
    expect(resizeSets(lateral.sets, 2)).toHaveLength(2);
    expect(resizeSets(lateral.sets, 2).every((s) => s.technique == null)).toBe(true);
  });
  it("extends with copies of the last set without technique", () => {
    const s = resizeSets(lateral.sets, 5);
    expect(s).toHaveLength(5);
    expect(s[4]).toMatchObject({ type: "working", reps: { min: 15, max: 20 }, technique: null });
    expect(s[2].technique).toBe("myo_reps");
  });
  it("never goes below one set", () => {
    expect(resizeSets(lateral.sets, 0)).toHaveLength(1);
  });
  it("extending a single top set adds back-offs", () => {
    const s = resizeSets([{ type: "top", reps: { min: 3, max: 5 }, load: 100 }], 2);
    expect(s[1].type).toBe("backoff");
  });
});

describe("applyDayOverrides", () => {
  it("returns exercises unchanged without overrides", () => {
    const r = applyDayOverrides(dayA.exercises, null);
    expect(r.map((x) => x.ex)).toEqual(dayA.exercises);
    expect(r.every((x) => !x.skipped && !x.swapped)).toBe(true);
  });
  it("applies skip, set count and swap", () => {
    const r = applyDayOverrides(dayA.exercises, {
      skipped: ["incline_curl"],
      setCounts: { weighted_dips: 4 },
      swaps: { weighted_dips: { exerciseId: "e-bench", name: "Bankdrücken" } },
    });
    const d = r[0];
    expect(d.swapped).toBe(true);
    expect(d.ex.name).toBe("Bankdrücken");
    expect(d.ex.exerciseId).toBe("e-bench");
    expect(d.ex.sets).toHaveLength(4);
    expect(d.ex.sets.every((s) => s.load == null)).toBe(true);
    expect(d.ex.warmupSets).toBeUndefined();
    expect(r.find((x) => x.ex.id === "incline_curl")?.skipped).toBe(true);
  });
});

describe("permanent plan edits", () => {
  it("removes an exercise and renumbers", () => {
    const p = removePlanExercise(UPPER_AB, "upper_a", "weighted_dips");
    expect(p.days[0].exercises[0].id).toBe("weighted_pullups");
    expect(p.days[0].exercises[0].order).toBe(1);
    expect(p.days[1]).toBe(UPPER_AB.days[1]);
    expect(UPPER_AB.days[0].exercises[0].id).toBe("weighted_dips"); // not mutated
  });
  it("changes the set count", () => {
    expect(setPlanSetCount(UPPER_AB, "upper_a", "lateral_raise", 4).days[0].exercises[6].sets).toHaveLength(4);
  });
  it("swaps the exercise", () => {
    const e = swapPlanExercise(UPPER_AB, "upper_a", "cable_row", { exerciseId: "x", name: "Maschinenrudern" }).days[0].exercises[3];
    expect(e).toMatchObject({ id: "cable_row", name: "Maschinenrudern", exerciseId: "x", superset: "A3" });
  });
});
