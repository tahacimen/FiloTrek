"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireTenantContext } from "@/core/shared/tenant-context";
import * as invoiceService from "@/core/invoice/invoice-service";
import { toActionErrorMessage } from "@/lib/action-error";

export type InvoiceFormState = { error?: string } | undefined;

/** Create an invoice, then redirect to its detail page. */
export async function createInvoiceAction(
  _prevState: InvoiceFormState,
  formData: FormData
): Promise<InvoiceFormState> {
  let invoiceId: string;
  try {
    const ctx = await requireTenantContext();
    // Ek kalemler üç paralel dizi olarak gelir (tür / açıklama / tutar); indekse
    // göre eşleyip boş tutarlı satırları atlıyoruz.
    const types = formData.getAll("lineItemType");
    const descriptions = formData.getAll("lineItemDescription");
    const amounts = formData.getAll("lineItemAmount");
    const lineItems = types
      .map((chargeType, i) => ({
        chargeType,
        description: descriptions[i] || undefined,
        amount: amounts[i],
      }))
      .filter((li) => String(li.amount ?? "").trim() !== "");

    const invoice = await invoiceService.createInvoice(ctx, {
      customerCompanyId: formData.get("customerCompanyId"),
      shipmentIds: formData.getAll("shipmentIds"),
      lineItems,
      vatRate: formData.get("vatRate"),
      dueDate: formData.get("dueDate") || undefined,
      notes: formData.get("notes") || undefined,
    });
    invoiceId = invoice.id;
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath("/faturalar");
  revalidatePath("/dashboard");
  redirect(`/faturalar/${invoiceId}`);
}

export async function markInvoiceSentAction(
  invoiceId: string
): Promise<InvoiceFormState> {
  try {
    const ctx = await requireTenantContext();
    await invoiceService.markInvoiceSent(ctx, invoiceId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/faturalar/${invoiceId}`);
  revalidatePath("/faturalar");
  return undefined;
}

export async function markInvoicePaidAction(
  invoiceId: string
): Promise<InvoiceFormState> {
  try {
    const ctx = await requireTenantContext();
    await invoiceService.markInvoicePaid(ctx, invoiceId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/faturalar/${invoiceId}`);
  revalidatePath("/faturalar");
  revalidatePath("/dashboard");
  return undefined;
}

export async function recordPaymentAction(
  invoiceId: string,
  _prevState: InvoiceFormState,
  formData: FormData
): Promise<InvoiceFormState> {
  try {
    const ctx = await requireTenantContext();
    await invoiceService.recordPayment(ctx, invoiceId, {
      amount: formData.get("amount"),
      paidAt: formData.get("paidAt") || undefined,
      note: formData.get("note") || undefined,
    });
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/faturalar/${invoiceId}`);
  revalidatePath("/faturalar");
  revalidatePath("/faturalar/cari");
  revalidatePath("/dashboard");
  return undefined;
}

export async function deletePaymentAction(
  paymentId: string,
  invoiceId: string
): Promise<InvoiceFormState> {
  try {
    const ctx = await requireTenantContext();
    await invoiceService.deletePayment(ctx, paymentId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/faturalar/${invoiceId}`);
  revalidatePath("/faturalar");
  revalidatePath("/faturalar/cari");
  revalidatePath("/dashboard");
  return undefined;
}

export async function cancelInvoiceAction(
  invoiceId: string
): Promise<InvoiceFormState> {
  try {
    const ctx = await requireTenantContext();
    await invoiceService.cancelInvoice(ctx, invoiceId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/faturalar/${invoiceId}`);
  revalidatePath("/faturalar");
  revalidatePath("/dashboard");
  return undefined;
}
