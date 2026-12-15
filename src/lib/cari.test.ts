import { describe, expect, it } from "vitest";

import { accountTotals, summarizeByCustomer } from "@/lib/cari";

describe("accountTotals", () => {
  it("uses each invoice's collected amount (partials included), skips draft & cancelled", () => {
    const t = accountTotals([
      { status: "SENT", total: 100, paid: 0 },
      { status: "PARTIAL", total: 200, paid: 80 },
      { status: "PAID", total: 50, paid: 50 },
      { status: "DRAFT", total: 999, paid: 0 },
      { status: "CANCELLED", total: 999, paid: 0 },
    ]);
    // invoiced = 100+200+50 = 350, paid = 0+80+50 = 130, outstanding = 100+120+0 = 220
    expect(t).toEqual({ count: 3, invoiced: 350, paid: 130, outstanding: 220 });
  });
});

describe("summarizeByCustomer", () => {
  it("groups by customer and sorts by outstanding desc", () => {
    const balances = summarizeByCustomer([
      { customerId: "a", customerName: "A", status: "SENT", total: 100, paid: 0 },
      { customerId: "a", customerName: "A", status: "PAID", total: 200, paid: 200 },
      { customerId: "b", customerName: "B", status: "SENT", total: 500, paid: 0 },
      { customerId: "a", customerName: "A", status: "DRAFT", total: 999, paid: 0 },
    ]);
    expect(balances.map((b) => b.customerId)).toEqual(["b", "a"]); // b owes more
    const a = balances.find((b) => b.customerId === "a")!;
    expect(a).toMatchObject({
      customerName: "A",
      count: 2,
      invoiced: 300,
      paid: 200,
      outstanding: 100,
    });
  });
});
