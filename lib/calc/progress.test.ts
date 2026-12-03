import { describe, expect, it } from "vitest";
import { summarizeSessions, sessionMetric, type ProgressSetInput } from "./progress";

const set = (p: Partial<ProgressSetInput>): ProgressSetInput => ({
  workout_id: "w1",
  date: "2026-11-02",
  set_index: 0,
  reps: null,
  weight_kg: null,
  duration_s: null,
  distance_m: null,
  ...p,
});

describe("summarizeSessions", () => {
  it("groups by workout, sorts by date and finds best e1RM", () => {
    const sessions = summarizeSessions(
      "weight_reps",
      [
        set({ workout_id: "w2", date: "2026-11-05", set_index: 0, reps: 5, weight_kg: 100 }),
        set({ workout_id: "w1", date: "2026-11-02", set_index: 1, reps: 3, weight_kg: 100 }),
        set({ workout_id: "w1", date: "2026-11-02", set_index: 0, reps: 8, weight_kg: 90 }),
      ],
      80,
    );
    expect(sessions.map((s) => s.workout_id)).toEqual(["w1", "w2"]);
    // 90×8 → 114, 100×3 → 110
    expect(sessions[0].bestE1rm).toBe(114);
    expect(sessions[0].bestSet?.reps).toBe(8);
    expect(sessions[0].sets.map((s) => s.set_index)).toEqual([0, 1]);
    expect(sessions[0].totalReps).toBe(11);
    expect(sessions[0].tonnage).toBe(1020);
    expect(sessions[1].bestE1rm).toBe(116.7);
  });

  it("adds body weight for weighted pull-ups", () => {
    const [s] = summarizeSessions(
      "bodyweight_plus_weight",
      [set({ reps: 5, weight_kg: 20 })],
      80,
    );
    expect(s.bestE1rm).toBe(116.7);
    expect(sessionMetric("bodyweight_plus_weight", s)).toBe(116.7);
  });

  it("falls back to extra weight when body weight is unknown", () => {
    const [s] = summarizeSessions(
      "bodyweight_plus_weight",
      [set({ set_index: 0, reps: 8, weight_kg: 10 }), set({ set_index: 1, reps: 5, weight_kg: 20 })],
      null,
    );
    expect(s.bestE1rm).toBeNull();
    expect(s.bestSet?.weight_kg).toBe(20);
  });

  it("flags unreliable e1RM (> 12 reps)", () => {
    const [s] = summarizeSessions("weight_reps", [set({ reps: 15, weight_kg: 20 })], null);
    expect(s.bestE1rmReliable).toBe(false);
  });

  it("uses reps / time / distance for other measures", () => {
    const [r] = summarizeSessions("reps_only", [set({ reps: 8 }), set({ set_index: 1, reps: 10 })], null);
    expect(sessionMetric("reps_only", r)).toBe(10);
    const [t] = summarizeSessions("time", [set({ duration_s: 45 }), set({ set_index: 1, duration_s: 60 })], null);
    expect(sessionMetric("time", t)).toBe(60);
    const [d] = summarizeSessions("distance", [set({ distance_m: 400 })], null);
    expect(sessionMetric("distance", d)).toBe(400);
  });

  it("handles no sets", () => {
    expect(summarizeSessions("weight_reps", [], 80)).toEqual([]);
  });
});
