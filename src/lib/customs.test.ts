import { describe, expect, it } from "vitest";

import {
  customsCleared,
  customsProgress,
  customsStatusIndex,
} from "@/lib/customs";

describe("customs helpers", () => {
  it("orders the lifecycle", () => {
    expect(customsStatusIndex("PREPARING")).toBe(0);
    expect(customsStatusIndex("CLEARED")).toBe(3);
    expect(customsStatusIndex("??")).toBe(-1);
  });

  it("marks cleared only at the final step", () => {
    expect(customsCleared("CLEARED")).toBe(true);
    expect(customsCleared("INSPECTION")).toBe(false);
  });

  it("reports progress 0→1 across the lifecycle", () => {
    expect(customsProgress("PREPARING")).toBe(0);
    expect(customsProgress("CLEARED")).toBe(1);
    expect(customsProgress("??")).toBe(0);
  });
});
