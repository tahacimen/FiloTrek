import { describe, expect, it } from "vitest";

import {
  buildShipmentAttentionItems,
  overdueInvoiceItem,
  type AttentionShipment,
} from "@/lib/attention";

const NOW = new Date("2026-06-15T12:00:00Z").getTime();

function ship(overrides: Partial<AttentionShipment>): AttentionShipment {
  return {
    status: "ASSIGNED",
    hasOpenIncident: false,
    agreedPrice: null,
    priceApprovedAt: null,
    paymentStatus: "PAID",
    paymentDueDate: null,
    deliveryDiscrepancyNote: null,
    ...overrides,
  };
}

describe("buildShipmentAttentionItems", () => {
  it("returns nothing when all is calm", () => {
    expect(
      buildShipmentAttentionItems([ship({}), ship({})], "CUSTOMER", NOW)
    ).toEqual([]);
  });

  it("flags open incidents for either role, destructive first", () => {
    const items = buildShipmentAttentionItems(
      [ship({ hasOpenIncident: true }), ship({ hasOpenIncident: true })],
      "SUPPLIER",
      NOW
    );
    expect(items[0]).toMatchObject({
      key: "incidents",
      count: 2,
      tone: "destructive",
    });
  });

  it("flags overdue pending payments only (not paid, not future-dated)", () => {
    const items = buildShipmentAttentionItems(
      [
        ship({ paymentStatus: "PENDING", paymentDueDate: "2026-06-01T00:00:00Z" }), // overdue
        ship({ paymentStatus: "PENDING", paymentDueDate: "2026-07-01T00:00:00Z" }), // future
        ship({ paymentStatus: "PAID", paymentDueDate: "2026-06-01T00:00:00Z" }), // paid
      ],
      "CUSTOMER",
      NOW
    );
    const overdue = items.find((i) => i.key === "overdue");
    expect(overdue).toMatchObject({ count: 1, label: "Vadesi geçmiş ödeme" });
  });

  it("flags price approvals for the customer only", () => {
    const shipments = [ship({ agreedPrice: 1000, priceApprovedAt: null })];
    const customer = buildShipmentAttentionItems(shipments, "CUSTOMER", NOW);
    expect(customer.find((i) => i.key === "price-approval")?.count).toBe(1);
    const supplier = buildShipmentAttentionItems(shipments, "SUPPLIER", NOW);
    expect(supplier.find((i) => i.key === "price-approval")).toBeUndefined();
  });

  it("does not flag an already-approved price", () => {
    const items = buildShipmentAttentionItems(
      [ship({ agreedPrice: 1000, priceApprovedAt: "2026-06-10T00:00:00Z" })],
      "CUSTOMER",
      NOW
    );
    expect(items).toEqual([]);
  });

  it("flags pending assignments for the supplier only", () => {
    const shipments = [ship({ status: "PENDING" }), ship({ status: "PENDING" })];
    const supplier = buildShipmentAttentionItems(shipments, "SUPPLIER", NOW);
    expect(supplier.find((i) => i.key === "assignment")?.count).toBe(2);
    const customer = buildShipmentAttentionItems(shipments, "CUSTOMER", NOW);
    expect(customer.find((i) => i.key === "assignment")).toBeUndefined();
  });

  it("flags delivery discrepancies for either role (ignoring blank notes)", () => {
    const items = buildShipmentAttentionItems(
      [
        ship({ deliveryDiscrepancyNote: "2 koli hasarlı" }),
        ship({ deliveryDiscrepancyNote: "   " }), // blank → not counted
        ship({ deliveryDiscrepancyNote: null }),
      ],
      "CUSTOMER",
      NOW
    );
    expect(items.find((i) => i.key === "discrepancy")).toMatchObject({
      count: 1,
      tone: "destructive",
    });
  });

  it("builds an overdue-invoice item (role-specific href), else null", () => {
    const invoices = [
      { status: "SENT", dueDate: "2026-06-01T00:00:00Z" }, // overdue
      { status: "SENT", dueDate: "2026-07-01T00:00:00Z" }, // future
      { status: "PAID", dueDate: "2026-06-01T00:00:00Z" }, // paid
    ];
    const supplier = overdueInvoiceItem(invoices, "SUPPLIER", NOW);
    expect(supplier).toMatchObject({ count: 1, href: "/faturalar", tone: "destructive" });
    const customer = overdueInvoiceItem(invoices, "CUSTOMER", NOW);
    expect(customer?.href).toBe("/faturalarim");
    expect(overdueInvoiceItem([], "SUPPLIER", NOW)).toBeNull();
  });

  it("flags live shipments still in customs (not cleared), skipping finished ones", () => {
    const items = buildShipmentAttentionItems(
      [
        ship({ customsDeclaration: { status: "INSPECTION" } }), // live, open
        ship({ customsDeclaration: { status: "CLEARED" } }), // released
        ship({ status: "COMPLETED", customsDeclaration: { status: "DECLARED" } }), // finished
      ],
      "SUPPLIER",
      NOW
    );
    expect(items.find((i) => i.key === "customs")).toMatchObject({
      count: 1,
      tone: "warning",
    });
  });

  it("orders destructive items ahead of warnings", () => {
    const items = buildShipmentAttentionItems(
      [
        ship({ status: "PENDING" }), // warning (assignment)
        ship({ hasOpenIncident: true }), // destructive (incident)
      ],
      "SUPPLIER",
      NOW
    );
    expect(items.map((i) => i.tone)).toEqual(["destructive", "warning"]);
  });
});
