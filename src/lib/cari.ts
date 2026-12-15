/**
 * Cari (account) balance math for the supplier's receivables view. Pure and
 * client-safe. Only *issued* invoices count toward a balance: DRAFT (not yet
 * sent) and CANCELLED are ignored. "invoiced" = sent + paid, "paid" = paid,
 * "outstanding" = sent-but-unpaid.
 */

export type CariInvoice = {
  customerId: string;
  customerName: string;
  status: string;
  total: number;
};

export type AccountTotals = {
  count: number;
  invoiced: number;
  paid: number;
  outstanding: number;
};

export type CustomerBalance = AccountTotals & {
  customerId: string;
  customerName: string;
};

export function accountTotals(
  invoices: { status: string; total: number }[]
): AccountTotals {
  let count = 0;
  let invoiced = 0;
  let paid = 0;
  let outstanding = 0;
  for (const i of invoices) {
    if (i.status !== "SENT" && i.status !== "PAID") continue;
    count += 1;
    invoiced += i.total;
    if (i.status === "PAID") paid += i.total;
    if (i.status === "SENT") outstanding += i.total;
  }
  return { count, invoiced, paid, outstanding };
}

/** Per-customer balances, most-owed first. */
export function summarizeByCustomer(
  invoices: CariInvoice[]
): CustomerBalance[] {
  const byCustomer = new Map<string, CariInvoice[]>();
  for (const inv of invoices) {
    const arr = byCustomer.get(inv.customerId) ?? [];
    arr.push(inv);
    byCustomer.set(inv.customerId, arr);
  }
  const out: CustomerBalance[] = [];
  for (const [customerId, list] of byCustomer) {
    out.push({
      customerId,
      customerName: list[0].customerName,
      ...accountTotals(list),
    });
  }
  out.sort((a, b) => b.outstanding - a.outstanding);
  return out;
}
