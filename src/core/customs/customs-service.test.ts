import { afterAll, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import {
  deleteCustoms,
  getCustomsForShipment,
  saveCustoms,
} from "@/core/customs/customs-service";
import {
  cleanupCompanies,
  createCustomerContext,
  createSupplierContext,
} from "@/test/fixtures";
import { ShipmentStatus, TransportMode } from "@/generated/prisma/client";

describe("customs-service", () => {
  const companyIds: string[] = [];
  afterAll(async () => {
    await cleanupCompanies(companyIds);
  });

  async function setup() {
    const supplier = await createSupplierContext();
    const customer = await createCustomerContext();
    companyIds.push(supplier.companyId, customer.companyId);
    const shipment = await prisma.shipment.create({
      data: {
        customerCompanyId: customer.companyId,
        supplierCompanyId: supplier.companyId,
        originAddress: "Shanghai",
        destinationAddress: "İzmir",
        distanceKm: 100,
        tonnage: 20,
        status: ShipmentStatus.EN_ROUTE,
        transportMode: TransportMode.SEA,
      },
    });
    return { supplier, customer, shipment };
  }

  it("creates then advances a declaration, stamping declared/cleared dates", async () => {
    const { supplier, shipment } = await setup();

    const created = await saveCustoms(supplier, shipment.id, {
      direction: "IMPORT",
      status: "PREPARING",
      declarationNumber: "IM2026-1",
    });
    expect(created.status).toBe("PREPARING");
    expect(created.declaredAt).toBeNull();
    expect(created.clearedAt).toBeNull();

    const declared = await saveCustoms(supplier, shipment.id, {
      direction: "IMPORT",
      status: "DECLARED",
    });
    expect(declared.declaredAt).not.toBeNull();
    expect(declared.clearedAt).toBeNull();
    const declaredAt = declared.declaredAt;

    const cleared = await saveCustoms(supplier, shipment.id, {
      direction: "IMPORT",
      status: "CLEARED",
      line: "GREEN",
    });
    expect(cleared.clearedAt).not.toBeNull();
    // declaredAt is preserved across the update, not reset.
    expect(cleared.declaredAt?.getTime()).toBe(declaredAt?.getTime());
    expect(cleared.line).toBe("GREEN");
  });

  it("clears the stamped dates when moving back to preparing", async () => {
    const { supplier, shipment } = await setup();
    await saveCustoms(supplier, shipment.id, {
      direction: "EXPORT",
      status: "CLEARED",
    });
    const reverted = await saveCustoms(supplier, shipment.id, {
      direction: "EXPORT",
      status: "PREPARING",
    });
    expect(reverted.declaredAt).toBeNull();
    expect(reverted.clearedAt).toBeNull();
  });

  it("is visible to the customer but only the supplier can edit", async () => {
    const { supplier, customer, shipment } = await setup();
    await saveCustoms(supplier, shipment.id, {
      direction: "IMPORT",
      status: "DECLARED",
    });
    const seen = await getCustomsForShipment(customer, shipment.id);
    expect(seen?.direction).toBe("IMPORT");

    await expect(
      saveCustoms(customer, shipment.id, {
        direction: "IMPORT",
        status: "CLEARED",
      })
    ).rejects.toThrow();
  });

  it("hides the shipment from a non-party supplier", async () => {
    const { shipment } = await setup();
    const stranger = await createSupplierContext();
    companyIds.push(stranger.companyId);
    await expect(getCustomsForShipment(stranger, shipment.id)).rejects.toThrow();
    await expect(
      saveCustoms(stranger, shipment.id, { direction: "IMPORT", status: "PREPARING" })
    ).rejects.toThrow();
  });

  it("deletes a declaration", async () => {
    const { supplier, shipment } = await setup();
    await saveCustoms(supplier, shipment.id, {
      direction: "IMPORT",
      status: "PREPARING",
    });
    await deleteCustoms(supplier, shipment.id);
    expect(await getCustomsForShipment(supplier, shipment.id)).toBeNull();
  });
});
