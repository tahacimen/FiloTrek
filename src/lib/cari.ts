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
  paid: number;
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

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Totals over issued invoices (SENT/PARTIAL/PAID), using each invoice's own
 * collected amount so partial payments count correctly: invoiced is the total
 * billed, paid is the total collected, outstanding is the remaining balance.
 */
export function accountTotals(
  invoices: { status: string; total: number; paid: number }[]
): AccountTotals {
  let count = 0;
  let invoiced = 0;
  let paid = 0;
  let outstanding = 0;
  for (const i of invoices) {
    if (i.status !== "SENT" && i.status !== "PARTIAL" && i.status !== "PAID") {
      continue;
    }
    count += 1;
    invoiced += i.total;
    paid += i.paid;
    outstanding += Math.max(0, i.total - i.paid);
  }
  return {
    count,
    invoiced: round2(invoiced),
    paid: round2(paid),
    outstanding: round2(outstanding),
  };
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
