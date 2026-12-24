import { describe, expect, it } from "vitest";

import { type ProductColorOption } from "@/core/contracts/product";

import { dedupeColorList } from "./color-utils";

describe("dedupeColorList", () => {
  it("removes duplicate entries sharing the same value while preserving first order", () => {
    const input: ProductColorOption[] = [
      { id: 1, label: "قرمز", value: "red", hex: "#ff0000" },
      { id: 2, label: "آبی", value: "blue", hex: "#0000ff" },
      { id: 3, label: "قرمز تیره", value: "red", hex: "#cc0000" },
    ];

    const result = dedupeColorList(input);

    expect(result).toEqual([
      { id: 1, label: "قرمز", value: "red", hex: "#ff0000" },
      { id: 2, label: "آبی", value: "blue", hex: "#0000ff" },
    ]);
  });

  it("removes duplicate entries sharing the same id even when value differs", () => {
    const input: ProductColorOption[] = [
      { id: 1, label: "قرمز", value: "red", hex: "#ff0000" },
      { id: 1, label: "زرشکی", value: "crimson", hex: "#990000" },
      { id: 2, label: "سبز", value: "green", hex: "#00ff00" },
    ];

    const result = dedupeColorList(input);

    expect(result).toEqual([
      { id: 1, label: "قرمز", value: "red", hex: "#ff0000" },
      { id: 2, label: "سبز", value: "green", hex: "#00ff00" },
    ]);
  });

  it("preserves all distinct colors in order without mutating the input array", () => {
    const input: ProductColorOption[] = [
      { id: 1, label: "قرمز", value: "red", hex: "#ff0000" },
      { id: 2, label: "آبی", value: "blue", hex: "#0000ff" },
      { id: 3, label: "سبز", value: "green", hex: "#00ff00" },
    ];

    const result = dedupeColorList(input);

    expect(result).toEqual(input);
    expect(result).not.toBe(input);
  });

  it("handles an empty array safely", () => {
    expect(dedupeColorList([])).toEqual([]);
  });

  it("keeps distinct colors without id and deduplicates matching values without id", () => {
    const input: ProductColorOption[] = [
      { id: undefined, label: "قرمز", value: "red", hex: "#ff0000" },
      { id: undefined, label: "آبی", value: "blue", hex: "#0000ff" },
      { id: undefined, label: "قرمز مجدد", value: "red", hex: "#ee0000" },
    ];

    const result = dedupeColorList(input);

    expect(result).toEqual([
      { id: undefined, label: "قرمز", value: "red", hex: "#ff0000" },
      { id: undefined, label: "آبی", value: "blue", hex: "#0000ff" },
    ]);
  });
});
