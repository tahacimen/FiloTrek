import { prisma } from "@/lib/db";
import type { TenantContext } from "@/core/shared/tenant-context";
import { ShipmentStatus } from "@/generated/prisma/enums";

/** Shared include for invoice list/detail: both parties + the billed legs. */
export const invoiceInclude = {
  supplierCompany: { select: { id: true, name: true, taxNumber: true } },
  customerCompany: {
    select: { id: true, name: true, taxNumber: true, address: true, phone: true },
  },
  shipments: {
    select: {
      id: true,
      trackingNumber: true,
      originAddress: true,
      destinationAddress: true,
      tonnage: true,
      agreedPrice: true,
      completedAt: true,
    },
    orderBy: { trackingNumber: "asc" as const },
  },
  payments: {
    select: { id: true, amount: true, paidAt: true, note: true },
    orderBy: { paidAt: "asc" as const },
  },
  lineItems: {
    select: { id: true, chargeType: true, description: true, amount: true },
    orderBy: { sortOrder: "asc" as const },
  },
} as const;

/** An invoice is visible to the supplier that issued it and the billed customer. */
export function getInvoiceForTenant(ctx: TenantContext, invoiceId: string) {
  return prisma.invoice.findFirst({
    where: {
      id: invoiceId,
      OR: [
        { supplierCompanyId: ctx.companyId },
        { customerCompanyId: ctx.companyId },
      ],
    },
    include: invoiceInclude,
  });
}

export function listInvoicesForSupplier(companyId: string) {
  return prisma.invoice.findMany({
    where: { supplierCompanyId: companyId },
    include: invoiceInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function listInvoicesForCustomer(companyId: string) {
  return prisma.invoice.findMany({
    where: { customerCompanyId: companyId, status: { not: "DRAFT" } },
    include: invoiceInclude,
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Completed shipments of this supplier for the given customer that are not yet
 * on any invoice and carry a price — the candidates for a new invoice.
 */
export function listBillableShipments(
  supplierCompanyId: string,
  customerCompanyId: string
) {
  return prisma.shipment.findMany({
    where: {
      supplierCompanyId,
      customerCompanyId,
      status: ShipmentStatus.COMPLETED,
      invoiceId: null,
      agreedPrice: { not: null },
    },
    select: {
      id: true,
      trackingNumber: true,
      originAddress: true,
      destinationAddress: true,
      tonnage: true,
      agreedPrice: true,
      completedAt: true,
    },
    orderBy: { completedAt: "desc" },
  });
}

/** Issued (sent/paid) invoices of this supplier — light rows for the cari balance view. */
export function listIssuedInvoicesForSupplier(companyId: string) {
  return prisma.invoice.findMany({
    where: {
      supplierCompanyId: companyId,
      status: { in: ["SENT", "PARTIAL", "PAID"] },
    },
    select: {
      id: true,
      number: true,
      status: true,
      totalAmount: true,
      issueDate: true,
      dueDate: true,
      paidAt: true,
      customerCompanyId: true,
      customerCompany: { select: { id: true, name: true } },
      payments: { select: { amount: true } },
    },
    orderBy: { issueDate: "desc" },
  });
}

/** One customer's issued invoices with this supplier — for their account statement. */
export function listIssuedInvoicesForCustomerOfSupplier(
  supplierCompanyId: string,
  customerCompanyId: string
) {
  return prisma.invoice.findMany({
    where: {
      supplierCompanyId,
      customerCompanyId,
      status: { in: ["SENT", "PARTIAL", "PAID"] },
    },
    select: {
      id: true,
      number: true,
      status: true,
      totalAmount: true,
      issueDate: true,
      dueDate: true,
      paidAt: true,
      customerCompany: { select: { id: true, name: true } },
      payments: { select: { amount: true } },
    },
    orderBy: { issueDate: "desc" },
  });
}

/** All billable shipments of this supplier, each with its customer — grouped client-side in the create form. */
export function listAllBillableForSupplier(supplierCompanyId: string) {
  return prisma.shipment.findMany({
    where: {
      supplierCompanyId,
      status: ShipmentStatus.COMPLETED,
      invoiceId: null,
      agreedPrice: { not: null },
    },
    select: {
      id: true,
      trackingNumber: true,
      originAddress: true,
      destinationAddress: true,
      tonnage: true,
      agreedPrice: true,
      completedAt: true,
      customerCompany: { select: { id: true, name: true } },
    },
    orderBy: { completedAt: "desc" },
  });
}

/** Customers this supplier has at least one billable (completed, unbilled) shipment for. */
export async function listCustomersWithBillableShipments(
  supplierCompanyId: string
) {
  const rows = await prisma.shipment.findMany({
    where: {
      supplierCompanyId,
      status: ShipmentStatus.COMPLETED,
      invoiceId: null,
      agreedPrice: { not: null },
    },
    select: { customerCompany: { select: { id: true, name: true } } },
    distinct: ["customerCompanyId"],
    orderBy: { customerCompanyId: "asc" },
  });
  return rows.map((r) => r.customerCompany);
}
