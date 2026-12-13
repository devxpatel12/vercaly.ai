import { describe, expect, it } from "vitest";
import { joinList, splitList } from "./list";

describe("splitList", () => {
  it("trims, drops empties and de-duplicates case-insensitively", () => {
    expect(splitList(" React, ts ,, react , TS,SQL ")).toEqual(["React", "ts", "SQL"]);
  });
  it("handles empty input", () => {
    expect(splitList("")).toEqual([]);
  });
  it("round-trips with joinList", () => {
    expect(splitList(joinList(["A", "B"]))).toEqual(["A", "B"]);
  });
});
