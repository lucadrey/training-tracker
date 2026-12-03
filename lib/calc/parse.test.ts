import { describe, expect, it } from "vitest";
import { parseDecimal, parseIntOrNull } from "./parse";

describe("parseDecimal", () => {
  it("accepts comma and dot", () => {
    expect(parseDecimal("12,5")).toBe(12.5);
    expect(parseDecimal("12.5")).toBe(12.5);
    expect(parseDecimal(" 21.0975 ")).toBe(21.0975);
    expect(parseDecimal("10")).toBe(10);
    expect(parseDecimal(",5")).toBe(0.5);
    expect(parseDecimal("5.")).toBe(5);
  });
  it("rejects garbage", () => {
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal(null)).toBeNull();
    expect(parseDecimal("abc")).toBeNull();
    expect(parseDecimal("1.2.3")).toBeNull();
  });
});

describe("parseIntOrNull", () => {
  it("parses ints only", () => {
    expect(parseIntOrNull("142")).toBe(142);
    expect(parseIntOrNull("")).toBeNull();
    expect(parseIntOrNull("14.2")).toBeNull();
  });
});
