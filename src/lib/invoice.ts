/**
 * Invoice presentation + status helpers, pure and client-safe so the list,
 * detail, print page and dashboard agree. The stored `number` is a plain
 * sequential integer; `formatInvoiceNo` renders the human reference.
 */

/** "FT-000123" from the sequential invoice number. */
export function formatInvoiceNo(num: number): string {
  return `FT-${String(num).padStart(6, "0")}`;
}

/** True when an unpaid/partially-paid invoice is past its due date. */
export function invoiceOverdue(
  status: string,
  dueDate: Date | string | null,
  now: number = Date.now()
): boolean {
  if ((status !== "SENT" && status !== "PARTIAL") || !dueDate) return false;
  const t = new Date(dueDate).getTime();
  return !Number.isNaN(t) && t < now;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Total collected against an invoice (sum of its payments). */
export function sumPayments(payments: { amount: unknown }[]): number {
  return round2(payments.reduce((a, p) => a + Number(p.amount), 0));
}

/** Remaining balance, clamped at 0. */
export function remainingAmount(total: number, paid: number): number {
  return Math.max(0, round2(total - paid));
}

/**
 * The collection status implied by how much of the total has been paid —
 * SENT (nothing yet), PARTIAL (some), PAID (all). Only meaningful for an
 * issued invoice; DRAFT/CANCELLED keep their own status.
 */
export function collectionStatus(
  total: number,
  paid: number
): "SENT" | "PARTIAL" | "PAID" {
  if (paid <= 0) return "SENT";
  if (round2(paid) >= round2(total)) return "PAID";
  return "PARTIAL";
}
