import { describe, expect, it } from "vitest";

import {
  collectionStatus,
  formatInvoiceNo,
  invoiceOverdue,
  remainingAmount,
  sumPayments,
} from "@/lib/invoice";

const NOW = new Date("2026-06-15T12:00:00Z").getTime();

describe("formatInvoiceNo", () => {
  it("zero-pads to the FT-###### form", () => {
    expect(formatInvoiceNo(1)).toBe("FT-000001");
    expect(formatInvoiceNo(123456)).toBe("FT-123456");
    expect(formatInvoiceNo(1234567)).toBe("FT-1234567");
  });
});

describe("invoiceOverdue", () => {
  it("is true only for a SENT invoice past its due date", () => {
    expect(invoiceOverdue("SENT", "2026-06-01T00:00:00Z", NOW)).toBe(true);
  });
  it("is false for a future due date", () => {
    expect(invoiceOverdue("SENT", "2026-07-01T00:00:00Z", NOW)).toBe(false);
  });
  it("is true for a partially-paid invoice past its due date", () => {
    expect(invoiceOverdue("PARTIAL", "2026-06-01T00:00:00Z", NOW)).toBe(true);
  });
  it("is false for paid, draft or cancelled regardless of date", () => {
    for (const s of ["PAID", "DRAFT", "CANCELLED"]) {
      expect(invoiceOverdue(s, "2026-06-01T00:00:00Z", NOW)).toBe(false);
    }
  });
  it("is false with no due date", () => {
    expect(invoiceOverdue("SENT", null, NOW)).toBe(false);
  });
});

describe("payment math", () => {
  it("sums payments and computes the remaining balance", () => {
    const paid = sumPayments([{ amount: 100 }, { amount: 50.5 }, { amount: "0.5" }]);
    expect(paid).toBe(151);
    expect(remainingAmount(200, paid)).toBe(49);
    expect(remainingAmount(151, paid)).toBe(0);
    expect(remainingAmount(100, 150)).toBe(0); // clamped
  });

  it("derives collection status from paid vs total", () => {
    expect(collectionStatus(100, 0)).toBe("SENT");
    expect(collectionStatus(100, 40)).toBe("PARTIAL");
    expect(collectionStatus(100, 100)).toBe("PAID");
    expect(collectionStatus(100, 100.004)).toBe("PAID");
  });
});
