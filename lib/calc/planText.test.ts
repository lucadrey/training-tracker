import { describe, expect, it } from "vitest";
import { formatRestInput, formatWarmupSets, parseRest, parseWarmupSets, slugify, uniqueId } from "./planText";

describe("parseRest", () => {
  it("parses single values and ranges", () => {
    expect(parseRest("60")).toBe(60);
    expect(parseRest("120-180")).toEqual({ min: 120, max: 180 });
    expect(parseRest("120 – 180")).toEqual({ min: 120, max: 180 });
    expect(parseRest("")).toBeUndefined();
  });
  it("rejects invalid", () => {
    expect(parseRest("abc")).toBeNull();
    expect(parseRest("180-120")).toBeNull();
  });
  it("round-trips", () => {
    expect(formatRestInput({ min: 120, max: 180 })).toBe("120-180");
    expect(formatRestInput(45)).toBe("45");
    expect(formatRestInput(undefined)).toBe("");
  });
});

describe("parseWarmupSets", () => {
  it("parses reps x load", () => {
    expect(parseWarmupSets("8x0, 5x20, 3×40; 1*52,5")).toEqual([
      { reps: 8, load: 0 },
      { reps: 5, load: 20 },
      { reps: 3, load: 40 },
      { reps: 1, load: 52.5 },
    ]);
  });
  it("allows free load", () => {
    expect(parseWarmupSets("10x")).toEqual([{ reps: 10, load: null }]);
    expect(parseWarmupSets("10x?")).toEqual([{ reps: 10, load: null }]);
    expect(parseWarmupSets("5x20kg")).toEqual([{ reps: 5, load: 20 }]);
  });
  it("handles empty and invalid", () => {
    expect(parseWarmupSets("")).toEqual([]);
    expect(parseWarmupSets("acht mal null")).toBeNull();
  });
  it("round-trips", () => {
    const s = "8x0, 5x20, 10x, 1x52,5";
    expect(formatWarmupSets(parseWarmupSets(s)!)).toBe(s);
  });
});

describe("slugify / uniqueId", () => {
  it("builds ids", () => {
    expect(slugify("Upper C – Beine & Po")).toBe("upper_c_beine_po");
    expect(slugify("Kniebeuge (Low-Bar)")).toBe("kniebeuge_low_bar");
    expect(slugify("Übung größer")).toBe("uebung_groesser");
    expect(slugify("–")).toBe("item");
  });
  it("dedupes", () => {
    expect(uniqueId("a", ["b"])).toBe("a");
    expect(uniqueId("a", ["a", "a_2"])).toBe("a_3");
  });
});
