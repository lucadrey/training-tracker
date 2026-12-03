import { describe, expect, it } from "vitest";
import { prefillNextSet, step, EMPTY_SET, type SetValues } from "./prefill";

const v = (reps: number, weight_kg: number, rpe: number | null = null): SetValues => ({
  ...EMPTY_SET,
  reps,
  weight_kg,
  rpe,
});

describe("prefillNextSet", () => {
  const last = [v(5, 100, 8), v(5, 100, 9), v(4, 100)];

  it("uses the same set number from last session", () => {
    expect(prefillNextSet(last, [])).toEqual(v(5, 100));
    expect(prefillNextSet(last, [v(5, 102.5)])).toEqual(v(5, 100));
    expect(prefillNextSet(last, [v(5, 100), v(5, 100)])).toEqual(v(4, 100));
  });

  it("repeats today's last set once last session runs out", () => {
    expect(prefillNextSet(last, [v(5, 100), v(5, 100), v(4, 100), v(3, 105)])).toEqual(v(3, 105));
  });

  it("repeats today's set with no history", () => {
    expect(prefillNextSet([], [v(8, 20, 7)])).toEqual(v(8, 20));
  });

  it("is empty with no data at all", () => {
    expect(prefillNextSet([], [])).toEqual(EMPTY_SET);
  });

  it("never carries over RPE", () => {
    expect(prefillNextSet([v(5, 100, 9)], []).rpe).toBeNull();
  });
});

describe("step", () => {
  it("adds and rounds", () => {
    expect(step(100, 2.5)).toBe(102.5);
    expect(step(0.1, 0.2)).toBe(0.3);
    expect(step(null, 1)).toBe(1);
  });
  it("clamps at min", () => {
    expect(step(1, -2.5)).toBe(0);
    expect(step(5, -10, 1)).toBe(1);
  });
});
