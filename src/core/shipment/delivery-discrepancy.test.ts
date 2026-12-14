import { afterAll, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { recordDeliveryDiscrepancy } from "@/core/shipment/shipment-service";
import {
  cleanupCompanies,
  createCustomerContext,
  createSupplierContext,
} from "@/test/fixtures";
import { ShipmentStatus } from "@/generated/prisma/client";

describe("recordDeliveryDiscrepancy", () => {
  const companyIds: string[] = [];
  afterAll(async () => {
    await cleanupCompanies(companyIds);
  });

  async function makeShipment(status: ShipmentStatus) {
    const supplier = await createSupplierContext();
    const customer = await createCustomerContext();
    companyIds.push(supplier.companyId, customer.companyId);
    const shipment = await prisma.shipment.create({
      data: {
        customerCompanyId: customer.companyId,
        supplierCompanyId: supplier.companyId,
        originAddress: "A",
        destinationAddress: "B",
        distanceKm: 100,
        tonnage: 5,
        status,
      },
    });
    return { supplier, customer, shipment };
  }

  async function read(id: string) {
    return prisma.shipment.findUniqueOrThrow({ where: { id } });
  }

  it("lets the customer record a discrepancy on a delivered shipment", async () => {
    const { customer, shipment } = await makeShipment(
      ShipmentStatus.AT_DELIVERY_POINT
    );
    await recordDeliveryDiscrepancy(customer, shipment.id, "  2 koli hasarlı  ");
    const after = await read(shipment.id);
    expect(after.deliveryDiscrepancyNote).toBe("2 koli hasarlı");
    expect(after.deliveryDiscrepancyAt).not.toBeNull();
    expect(after.deliveryDiscrepancyByUserId).toBe(customer.userId);
  });

  it("lets the supplier update it after completion, and clears on empty", async () => {
    const { supplier, shipment } = await makeShipment(ShipmentStatus.COMPLETED);
    await recordDeliveryDiscrepancy(supplier, shipment.id, "1 palet eksik");
    expect((await read(shipment.id)).deliveryDiscrepancyNote).toBe(
      "1 palet eksik"
    );

    await recordDeliveryDiscrepancy(supplier, shipment.id, "   ");
    const cleared = await read(shipment.id);
    expect(cleared.deliveryDiscrepancyNote).toBeNull();
    expect(cleared.deliveryDiscrepancyAt).toBeNull();
    expect(cleared.deliveryDiscrepancyByUserId).toBeNull();
  });

  it("rejects before the vehicle reaches the delivery point", async () => {
    const { customer, shipment } = await makeShipment(ShipmentStatus.EN_ROUTE);
    await expect(
      recordDeliveryDiscrepancy(customer, shipment.id, "erken not")
    ).rejects.toThrow();
  });

  it("rejects a note over the length limit", async () => {
    const { customer, shipment } = await makeShipment(
      ShipmentStatus.AT_DELIVERY_POINT
    );
    await expect(
      recordDeliveryDiscrepancy(customer, shipment.id, "x".repeat(1001))
    ).rejects.toThrow();
  });

  it("hides the shipment from a company that is not a party to it", async () => {
    const { shipment } = await makeShipment(ShipmentStatus.COMPLETED);
    const stranger = await createSupplierContext();
    companyIds.push(stranger.companyId);
    await expect(
      recordDeliveryDiscrepancy(stranger, shipment.id, "yabancı")
    ).rejects.toThrow();
  });
});
