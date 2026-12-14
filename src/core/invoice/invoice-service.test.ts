import { afterAll, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import {
  cancelInvoice,
  createInvoice,
  getInvoice,
  markInvoicePaid,
  markInvoiceSent,
} from "@/core/invoice/invoice-service";
import {
  cleanupCompanies,
  createCustomerContext,
  createSupplierContext,
} from "@/test/fixtures";
import { ShipmentStatus } from "@/generated/prisma/client";

describe("invoice-service", () => {
  const companyIds: string[] = [];
  afterAll(async () => {
    await cleanupCompanies(companyIds);
  });

  async function setup() {
    const supplier = await createSupplierContext();
    const customer = await createCustomerContext();
    companyIds.push(supplier.companyId, customer.companyId);
    return { supplier, customer };
  }

  function completedShipment(
    supplierCompanyId: string,
    customerCompanyId: string,
    price: number
  ) {
    return prisma.shipment.create({
      data: {
        customerCompanyId,
        supplierCompanyId,
        originAddress: "A",
        destinationAddress: "B",
        distanceKm: 100,
        tonnage: 5,
        status: ShipmentStatus.COMPLETED,
        agreedPrice: price,
        priceProposedBy: "SUPPLIER",
      },
    });
  }

  it("creates an invoice from completed shipments with frozen totals", async () => {
    const { supplier, customer } = await setup();
    const s1 = await completedShipment(supplier.companyId, customer.companyId, 1000);
    const s2 = await completedShipment(supplier.companyId, customer.companyId, 500);

    const invoice = await createInvoice(supplier, {
      customerCompanyId: customer.companyId,
      shipmentIds: [s1.id, s2.id],
      vatRate: 20,
    });

    expect(invoice.baseAmount.toString()).toBe("1500");
    expect(invoice.vatAmount.toString()).toBe("300");
    expect(invoice.totalAmount.toString()).toBe("1800");
    expect(invoice.status).toBe("DRAFT");

    const billed = await prisma.shipment.findMany({
      where: { invoiceId: invoice.id },
      select: { id: true },
    });
    expect(billed.map((b) => b.id).sort()).toEqual([s1.id, s2.id].sort());
  });

  it("refuses to bill a shipment that is already on another invoice", async () => {
    const { supplier, customer } = await setup();
    const s = await completedShipment(supplier.companyId, customer.companyId, 200);
    await createInvoice(supplier, {
      customerCompanyId: customer.companyId,
      shipmentIds: [s.id],
      vatRate: 20,
    });
    await expect(
      createInvoice(supplier, {
        customerCompanyId: customer.companyId,
        shipmentIds: [s.id],
        vatRate: 20,
      })
    ).rejects.toThrow();
  });

  it("refuses a non-completed shipment", async () => {
    const { supplier, customer } = await setup();
    const s = await prisma.shipment.create({
      data: {
        customerCompanyId: customer.companyId,
        supplierCompanyId: supplier.companyId,
        originAddress: "A",
        destinationAddress: "B",
        distanceKm: 100,
        tonnage: 5,
        status: ShipmentStatus.EN_ROUTE,
        agreedPrice: 300,
        priceProposedBy: "SUPPLIER",
      },
    });
    await expect(
      createInvoice(supplier, {
        customerCompanyId: customer.companyId,
        shipmentIds: [s.id],
        vatRate: 20,
      })
    ).rejects.toThrow();
  });

  it("moves through sent → paid; the billed customer can view it", async () => {
    const { supplier, customer } = await setup();
    const s = await completedShipment(supplier.companyId, customer.companyId, 400);
    const invoice = await createInvoice(supplier, {
      customerCompanyId: customer.companyId,
      shipmentIds: [s.id],
      vatRate: 0,
    });

    await markInvoiceSent(supplier, invoice.id);
    expect((await getInvoice(supplier, invoice.id)).status).toBe("SENT");

    // Visible to the billed customer too.
    expect((await getInvoice(customer, invoice.id)).id).toBe(invoice.id);

    await markInvoicePaid(supplier, invoice.id);
    expect((await getInvoice(supplier, invoice.id)).status).toBe("PAID");
  });

  it("cancelling frees the shipments to be invoiced again; paid can't cancel", async () => {
    const { supplier, customer } = await setup();
    const s = await completedShipment(supplier.companyId, customer.companyId, 700);
    const invoice = await createInvoice(supplier, {
      customerCompanyId: customer.companyId,
      shipmentIds: [s.id],
      vatRate: 20,
    });

    await cancelInvoice(supplier, invoice.id);
    expect((await getInvoice(supplier, invoice.id)).status).toBe("CANCELLED");
    const freed = await prisma.shipment.findUniqueOrThrow({ where: { id: s.id } });
    expect(freed.invoiceId).toBeNull();

    // The same shipment can now be billed on a fresh invoice.
    const second = await createInvoice(supplier, {
      customerCompanyId: customer.companyId,
      shipmentIds: [s.id],
      vatRate: 20,
    });
    await markInvoicePaid(supplier, second.id);
    await expect(cancelInvoice(supplier, second.id)).rejects.toThrow();
  });

  it("hides an invoice from a company that is not a party", async () => {
    const { supplier, customer } = await setup();
    const s = await completedShipment(supplier.companyId, customer.companyId, 100);
    const invoice = await createInvoice(supplier, {
      customerCompanyId: customer.companyId,
      shipmentIds: [s.id],
      vatRate: 20,
    });
    const stranger = await createSupplierContext();
    companyIds.push(stranger.companyId);
    await expect(getInvoice(stranger, invoice.id)).rejects.toThrow();
  });
});
