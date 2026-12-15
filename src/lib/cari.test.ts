import { describe, expect, it } from "vitest";

import { accountTotals, summarizeByCustomer } from "@/lib/cari";

describe("accountTotals", () => {
  it("counts only issued invoices (sent/paid), skipping draft & cancelled", () => {
    const t = accountTotals([
      { status: "SENT", total: 100 },
      { status: "PAID", total: 50 },
      { status: "DRAFT", total: 999 },
      { status: "CANCELLED", total: 999 },
    ]);
    expect(t).toEqual({ count: 2, invoiced: 150, paid: 50, outstanding: 100 });
  });
});

describe("summarizeByCustomer", () => {
  it("groups by customer and sorts by outstanding desc", () => {
    const balances = summarizeByCustomer([
      { customerId: "a", customerName: "A", status: "SENT", total: 100 },
      { customerId: "a", customerName: "A", status: "PAID", total: 200 },
      { customerId: "b", customerName: "B", status: "SENT", total: 500 },
      { customerId: "a", customerName: "A", status: "DRAFT", total: 999 },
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
