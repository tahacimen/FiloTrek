/**
 * Invoice presentation + status helpers, pure and client-safe so the list,
 * detail, print page and dashboard agree. The stored `number` is a plain
 * sequential integer; `formatInvoiceNo` renders the human reference.
 */

/** "FT-000123" from the sequential invoice number. */
export function formatInvoiceNo(num: number): string {
  return `FT-${String(num).padStart(6, "0")}`;
}

/** True when a sent (unpaid) invoice is past its due date. */
export function invoiceOverdue(
  status: string,
  dueDate: Date | string | null,
  now: number = Date.now()
): boolean {
  if (status !== "SENT" || !dueDate) return false;
  const t = new Date(dueDate).getTime();
  return !Number.isNaN(t) && t < now;
}
