import { describe, expect, it } from "vitest";
import {
  e1rm, effectiveLoad, setE1rm,
  pace, formatPace, formatDuration, parseDuration,
  efficiency, hrZones, zoneFor,
  weekStart, addDays, weekRange, today,
  weeklyVolume, weeklyDistance,
} from "./index";

describe("e1rm", () => {
  it("applies Epley", () => {
    expect(e1rm(100, 5)).toEqual({ value: 116.7, reliable: true });
    expect(e1rm(60, 10)).toEqual({ value: 80, reliable: true });
  });
  it("returns the weight for a single rep", () => {
    expect(e1rm(140, 1)).toEqual({ value: 140, reliable: true });
  });
  it("flags estimates above 12 reps", () => {
    expect(e1rm(50, 12)?.reliable).toBe(true);
    expect(e1rm(50, 13)?.reliable).toBe(false);
  });
  it("rejects invalid input", () => {
    expect(e1rm(0, 5)).toBeNull();
    expect(e1rm(100, 0)).toBeNull();
    expect(e1rm(NaN, 5)).toBeNull();
  });
});

describe("effectiveLoad / setE1rm", () => {
  it("adds body weight for bodyweight_plus_weight", () => {
    expect(effectiveLoad("bodyweight_plus_weight", 20, 80)).toBe(100);
    expect(effectiveLoad("bodyweight_plus_weight", null, 80)).toBe(80);
    expect(effectiveLoad("bodyweight_plus_weight", 20, null)).toBeNull();
  });
  it("uses plain weight for weight_reps", () => {
    expect(effectiveLoad("weight_reps", 100, 80)).toBe(100);
    expect(effectiveLoad("weight_reps", 0, 80)).toBeNull();
  });
  it("has no load for other measures", () => {
    expect(effectiveLoad("reps_only", 10, 80)).toBeNull();
    expect(effectiveLoad("time", 10, 80)).toBeNull();
  });
  it("computes weighted pull-up e1RM with body weight", () => {
    expect(setE1rm("bodyweight_plus_weight", { reps: 5, weight_kg: 20 }, 80)?.value).toBe(116.7);
    expect(setE1rm("weight_reps", { reps: null, weight_kg: 20 }, 80)).toBeNull();
  });
});

describe("pace", () => {
  it("computes s/km", () => {
    expect(pace(10, 3000)).toBe(300);
    expect(pace(21.0975, 6584)).toBeCloseTo(312.08, 1);
  });
  it("rejects zero / negative", () => {
    expect(pace(0, 100)).toBeNull();
    expect(pace(5, 0)).toBeNull();
  });
  it("formats", () => {
    expect(formatPace(312)).toBe("5:12");
    expect(formatPace(299.6)).toBe("5:00");
    expect(formatPace(65)).toBe("1:05");
    expect(formatPace(null)).toBe("–");
  });
});

describe("formatDuration / parseDuration", () => {
  it("formats", () => {
    expect(formatDuration(6584)).toBe("1:49:44");
    expect(formatDuration(1505)).toBe("25:05");
    expect(formatDuration(null)).toBe("–");
  });
  it("parses", () => {
    expect(parseDuration("1:49:44")).toBe(6584);
    expect(parseDuration("25:05")).toBe(1505);
    expect(parseDuration("45")).toBe(2700);
    expect(parseDuration(" 0:30 ")).toBe(30);
  });
  it("rejects invalid", () => {
    expect(parseDuration("")).toBeNull();
    expect(parseDuration("abc")).toBeNull();
    expect(parseDuration("5:75")).toBeNull();
    expect(parseDuration("1:75:00")).toBeNull();
    expect(parseDuration("1:2:3:4")).toBeNull();
  });
});

describe("efficiency", () => {
  it("is speed (m/min) divided by avg HR", () => {
    // 10 km in 60 min = 166.67 m/min, at 140 bpm → 1.190
    expect(efficiency(10, 3600, 140)).toBe(1.19);
  });
  it("increases when faster at same HR", () => {
    expect(efficiency(10, 3300, 140)!).toBeGreaterThan(efficiency(10, 3600, 140)!);
  });
  it("rejects missing HR", () => {
    expect(efficiency(10, 3600, 0)).toBeNull();
  });
});

describe("hrZones", () => {
  it("builds 5 zones from HRmax", () => {
    const z = hrZones(200);
    expect(z).toHaveLength(5);
    expect(z[0]).toEqual({ zone: 1, min: 0, max: 120 });
    expect(z[1]).toEqual({ zone: 2, min: 120, max: 150 });
    expect(z[2]).toEqual({ zone: 3, min: 150, max: 170 });
    expect(z[3]).toEqual({ zone: 4, min: 170, max: 184 });
    expect(z[4]).toEqual({ zone: 5, min: 184, max: Infinity });
  });
  it("returns empty for invalid HRmax", () => {
    expect(hrZones(0)).toEqual([]);
  });
  it("maps HR to zone", () => {
    expect(zoneFor(119, 200)).toBe(1);
    expect(zoneFor(120, 200)).toBe(2);
    expect(zoneFor(150, 200)).toBe(3);
    expect(zoneFor(180, 200)).toBe(4);
    expect(zoneFor(190, 200)).toBe(5);
    expect(zoneFor(150, 0)).toBeNull();
  });
});

describe("week helpers", () => {
  it("finds Monday", () => {
    expect(weekStart("2026-11-05")).toBe("2026-11-02"); // Thursday
    expect(weekStart("2026-11-02")).toBe("2026-11-02"); // Monday
    expect(weekStart("2026-11-08")).toBe("2026-11-02"); // Sunday
    expect(weekStart("2027-01-01")).toBe("2026-12-28"); // across year
  });
  it("adds days", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
  it("builds week ranges", () => {
    expect(weekRange("2026-10-20", "2026-11-05")).toEqual(["2026-10-19", "2026-10-26", "2026-11-02"]);
  });
  it("formats local today", () => {
    expect(today(new Date(2026, 10, 5, 23, 30))).toBe("2026-11-05");
  });
});

describe("weeklyVolume", () => {
  it("counts sets per category and week", () => {
    const result = weeklyVolume([
      { date: "2026-11-02", category: "push" },
      { date: "2026-11-02", category: "push" },
      { date: "2026-11-04", category: "pull" },
      { date: "2026-11-09", category: "push" },
    ]);
    expect(result).toEqual({
      "2026-11-02": { push: 2, pull: 1 },
      "2026-11-09": { push: 1 },
    });
  });
  it("handles empty input", () => {
    expect(weeklyVolume([])).toEqual({});
  });
});

describe("weeklyDistance", () => {
  it("sums km per week", () => {
    expect(
      weeklyDistance([
        { date: "2026-11-02", distance_km: 8.1 },
        { date: "2026-11-05", distance_km: 12.2 },
        { date: "2026-11-10", distance_km: 5 },
      ]),
    ).toEqual({ "2026-11-02": 20.3, "2026-11-09": 5 });
  });
});
