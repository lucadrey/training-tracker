import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
  it("writes header and rows", () => {
    expect(toCsv([{ a: 1, b: "x" }, { a: 2, b: null }])).toBe("a,b\r\n1,x\r\n2,\r\n");
  });
  it("quotes special characters", () => {
    expect(toCsv([{ n: 'Sagt "hi", ok\nneu' }])).toBe('n\r\n"Sagt ""hi"", ok\nneu"\r\n');
  });
  it("respects explicit column order", () => {
    expect(toCsv([{ a: 1, b: 2 }], ["b", "a"])).toBe("b,a\r\n2,1\r\n");
  });
  it("handles empty input with columns", () => {
    expect(toCsv([], ["a"])).toBe("a\r\n");
  });
});
