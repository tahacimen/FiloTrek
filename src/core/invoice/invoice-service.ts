import { prisma } from "@/lib/db";
import { requireCompanyType } from "@/core/shared/authorization";
import type { TenantContext } from "@/core/shared/tenant-context";
import { NotFoundError, ValidationError } from "@/core/shared/errors";
import * as invoiceRepository from "@/core/invoice/invoice-repository";
import {
  createInvoiceInputSchema,
  paymentInputSchema,
} from "@/lib/validation/invoice";
import {
  accountTotals,
  summarizeByCustomer,
  type CustomerBalance,
} from "@/lib/cari";
import {
  collectionStatus,
  remainingAmount,
  sumPayments,
} from "@/lib/invoice";
import { CompanyType, ShipmentStatus } from "@/generated/prisma/client";
import { Prisma } from "@/generated/prisma/client";

export const listSupplierInvoices = (ctx: TenantContext) => {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  return invoiceRepository.listInvoicesForSupplier(ctx.companyId);
};

export const listCustomerInvoices = (ctx: TenantContext) => {
  requireCompanyType(ctx, CompanyType.CUSTOMER);
  return invoiceRepository.listInvoicesForCustomer(ctx.companyId);
};

export async function getInvoice(ctx: TenantContext, invoiceId: string) {
  const invoice = await invoiceRepository.getInvoiceForTenant(ctx, invoiceId);
  if (!invoice) throw new NotFoundError("Fatura bulunamadı.");
  return invoice;
}

/** Supplier-only: the completed, unbilled shipments to pick from for a customer. */
export function listBillableShipments(
  ctx: TenantContext,
  customerCompanyId: string
) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  return invoiceRepository.listBillableShipments(ctx.companyId, customerCompanyId);
}

export function listBillableCustomers(ctx: TenantContext) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  return invoiceRepository.listCustomersWithBillableShipments(ctx.companyId);
}

/** Supplier-only: all billable shipments (any customer) for the create form. */
export function listAllBillableForSupplier(ctx: TenantContext) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  return invoiceRepository.listAllBillableForSupplier(ctx.companyId);
}

/**
 * Create an invoice for a customer from a set of this supplier's completed,
 * unbilled shipments. Totals (base + KDV) are computed and frozen here; the
 * shipments are atomically attached so they can't be double-billed. Billability
 * is re-checked inside the transaction against a race with another invoice.
 */
export async function createInvoice(ctx: TenantContext, rawInput: unknown) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  const input = createInvoiceInputSchema.parse(rawInput);

  return prisma.$transaction(async (tx) => {
    const shipments = await tx.shipment.findMany({
      where: {
        id: { in: input.shipmentIds },
        supplierCompanyId: ctx.companyId,
        customerCompanyId: input.customerCompanyId,
        status: ShipmentStatus.COMPLETED,
        invoiceId: null,
        agreedPrice: { not: null },
      },
      select: { id: true, agreedPrice: true },
    });

    if (shipments.length !== input.shipmentIds.length) {
      throw new ValidationError(
        "Seçilen seferlerden bazıları faturalanamıyor (tamamlanmamış, zaten faturalanmış, fiyatsız ya da bu müşteriye ait değil)."
      );
    }

    const freight = shipments.reduce(
      (acc, s) => acc.plus(s.agreedPrice ?? 0),
      new Prisma.Decimal(0)
    );
    const extras = input.lineItems.reduce(
      (acc, li) => acc.plus(li.amount),
      new Prisma.Decimal(0)
    );
    const base = freight.plus(extras);
    const vatRate = new Prisma.Decimal(input.vatRate);
    const vatAmount = base.times(vatRate).div(100).toDecimalPlaces(2);
    const totalAmount = base.plus(vatAmount);

    const invoice = await tx.invoice.create({
      data: {
        supplierCompanyId: ctx.companyId,
        customerCompanyId: input.customerCompanyId,
        vatRate,
        baseAmount: base,
        vatAmount,
        totalAmount,
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        notes: input.notes || null,
        createdByUserId: ctx.userId,
        lineItems: {
          create: input.lineItems.map((li, i) => ({
            chargeType: li.chargeType,
            description: li.description ?? null,
            amount: new Prisma.Decimal(li.amount),
            sortOrder: i,
          })),
        },
      },
    });

    await tx.shipment.updateMany({
      where: { id: { in: input.shipmentIds } },
      data: { invoiceId: invoice.id },
    });

    return invoice;
  });
}

/** Supplier-only: per-customer receivable balances (cari hesaplar). */
export async function getCustomerBalances(
  ctx: TenantContext
): Promise<CustomerBalance[]> {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  const invoices = await invoiceRepository.listIssuedInvoicesForSupplier(
    ctx.companyId
  );
  return summarizeByCustomer(
    invoices.map((i) => ({
      customerId: i.customerCompanyId,
      customerName: i.customerCompany.name,
      status: i.status,
      total: Number(i.totalAmount),
      paid: sumPayments(i.payments),
    }))
  );
}

/** Supplier-only: one customer's account statement (issued invoices + totals). */
export async function getCustomerStatement(
  ctx: TenantContext,
  customerCompanyId: string
) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  const invoices =
    await invoiceRepository.listIssuedInvoicesForCustomerOfSupplier(
      ctx.companyId,
      customerCompanyId
    );
  if (invoices.length === 0) {
    throw new NotFoundError("Bu müşteri için kesilmiş fatura bulunamadı.");
  }
  const totals = accountTotals(
    invoices.map((i) => ({
      status: i.status,
      total: Number(i.totalAmount),
      paid: sumPayments(i.payments),
    }))
  );
  return {
    customer: invoices[0].customerCompany,
    invoices,
    totals,
  };
}

async function ownedSupplierInvoice(ctx: TenantContext, invoiceId: string) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  const invoice = await prisma.invoice.findFirst({
    where: { id: invoiceId, supplierCompanyId: ctx.companyId },
  });
  if (!invoice) throw new NotFoundError("Fatura bulunamadı.");
  return invoice;
}

/** DRAFT → SENT: the supplier marks the invoice issued to the customer. */
export async function markInvoiceSent(ctx: TenantContext, invoiceId: string) {
  const invoice = await ownedSupplierInvoice(ctx, invoiceId);
  if (invoice.status !== "DRAFT") {
    throw new ValidationError("Yalnızca taslak faturalar gönderilebilir.");
  }
  await prisma.invoice.update({
    where: { id: invoice.id },
    data: { status: "SENT", sentAt: new Date() },
  });
}

/**
 * Record a (partial or full) collection against an invoice. The amount can't
 * exceed the remaining balance; the invoice's status is recomputed to PARTIAL
 * or PAID from the running total. Atomic so concurrent payments can't overshoot.
 */
export async function recordPayment(
  ctx: TenantContext,
  invoiceId: string,
  rawInput: unknown
) {
  const invoice = await ownedSupplierInvoice(ctx, invoiceId);
  if (invoice.status !== "SENT" && invoice.status !== "PARTIAL") {
    throw new ValidationError(
      "Tahsilat yalnızca gönderilmiş (veya kısmen ödenmiş) faturalara eklenebilir."
    );
  }
  const input = paymentInputSchema.parse(rawInput);

  return prisma.$transaction(async (tx) => {
    const agg = await tx.invoicePayment.aggregate({
      where: { invoiceId },
      _sum: { amount: true },
    });
    const paid = Number(agg._sum.amount ?? 0);
    const total = Number(invoice.totalAmount);
    const remaining = remainingAmount(total, paid);
    if (input.amount > remaining + 0.004) {
      throw new ValidationError(
        `Tutar kalan bakiyeyi aşamaz (kalan: ${remaining.toFixed(2)} ₺).`
      );
    }
    await tx.invoicePayment.create({
      data: {
        invoiceId,
        amount: input.amount,
        paidAt: input.paidAt ? new Date(input.paidAt) : new Date(),
        note: input.note || null,
        createdByUserId: ctx.userId,
      },
    });
    const newPaid = paid + input.amount;
    const status = collectionStatus(total, newPaid);
    await tx.invoice.update({
      where: { id: invoiceId },
      data: { status, paidAt: status === "PAID" ? new Date() : null },
    });
    return { status };
  });
}

/** Supplier-only: remove a recorded payment and recompute the invoice status. */
export async function deletePayment(ctx: TenantContext, paymentId: string) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  const payment = await prisma.invoicePayment.findFirst({
    where: { id: paymentId, invoice: { supplierCompanyId: ctx.companyId } },
    include: { invoice: { select: { id: true, status: true, totalAmount: true } } },
  });
  if (!payment) throw new NotFoundError("Tahsilat kaydı bulunamadı.");
  if (payment.invoice.status === "CANCELLED") {
    throw new ValidationError("İptal edilmiş faturanın tahsilatı değiştirilemez.");
  }
  await prisma.$transaction(async (tx) => {
    await tx.invoicePayment.delete({ where: { id: paymentId } });
    const agg = await tx.invoicePayment.aggregate({
      where: { invoiceId: payment.invoiceId },
      _sum: { amount: true },
    });
    const paid = Number(agg._sum.amount ?? 0);
    const status = collectionStatus(Number(payment.invoice.totalAmount), paid);
    await tx.invoice.update({
      where: { id: payment.invoiceId },
      data: { status, paidAt: status === "PAID" ? new Date() : null },
    });
  });
}

/**
 * One-click full collection: records the remaining balance as a payment and
 * marks the invoice PAID. The invoice must have been sent first.
 */
export async function markInvoicePaid(ctx: TenantContext, invoiceId: string) {
  const invoice = await ownedSupplierInvoice(ctx, invoiceId);
  if (invoice.status === "PAID") return;
  if (invoice.status === "CANCELLED") {
    throw new ValidationError("İptal edilmiş fatura ödenmiş olarak işaretlenemez.");
  }
  if (invoice.status === "DRAFT") {
    throw new ValidationError("Önce faturayı gönderildi olarak işaretleyin.");
  }
  await prisma.$transaction(async (tx) => {
    const agg = await tx.invoicePayment.aggregate({
      where: { invoiceId },
      _sum: { amount: true },
    });
    const paid = Number(agg._sum.amount ?? 0);
    const remaining = remainingAmount(Number(invoice.totalAmount), paid);
    if (remaining > 0) {
      await tx.invoicePayment.create({
        data: {
          invoiceId,
          amount: remaining,
          paidAt: new Date(),
          note: "Tam tahsilat",
          createdByUserId: ctx.userId,
        },
      });
    }
    await tx.invoice.update({
      where: { id: invoiceId },
      data: { status: "PAID", paidAt: new Date() },
    });
  });
}

/** DRAFT/SENT → CANCELLED: frees the billed shipments to be invoiced again. */
export async function cancelInvoice(ctx: TenantContext, invoiceId: string) {
  const invoice = await ownedSupplierInvoice(ctx, invoiceId);
  if (invoice.status === "PAID") {
    throw new ValidationError("Ödenmiş fatura iptal edilemez.");
  }
  if (invoice.status === "CANCELLED") return;
  await prisma.$transaction(async (tx) => {
    await tx.shipment.updateMany({
      where: { invoiceId: invoice.id },
      data: { invoiceId: null },
    });
    await tx.invoice.update({
      where: { id: invoice.id },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });
  });
}
