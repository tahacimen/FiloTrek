/**
 * "Needs attention" (exception monitoring) derivation for the dashboard
 * control-tower panel. Pure and dependency-free so it can be unit-tested and
 * run on the server from the already-fetched shipment list — no extra query.
 *
 * It surfaces only items that call for the viewer's action, each as a single
 * aggregated row (label + count + where to go), destructive items first.
 */

import { invoiceOverdue } from "@/lib/invoice";

export type AttentionTone = "warning" | "destructive";

export type AttentionItem = {
  key: string;
  label: string;
  count: number;
  href: string;
  tone: AttentionTone;
};

/** The minimal shipment shape the derivation reads. */
export type AttentionShipment = {
  status: string;
  hasOpenIncident: boolean;
  agreedPrice: unknown | null;
  priceApprovedAt: Date | string | null;
  paymentStatus: string;
  paymentDueDate: Date | string | null;
  deliveryDiscrepancyNote: string | null;
  customsDeclaration?: { status: string } | null;
};

/** The minimal invoice shape for the overdue-invoice attention item. */
export type AttentionInvoice = {
  status: string;
  dueDate: Date | string | null;
};

/**
 * A single attention row for overdue (sent, unpaid, past-due) invoices — the
 * supplier's uncollected receivables or the customer's unpaid bills. Returns
 * null when none are overdue.
 */
export function overdueInvoiceItem(
  invoices: AttentionInvoice[],
  viewer: "SUPPLIER" | "CUSTOMER",
  now: number = Date.now()
): AttentionItem | null {
  const count = invoices.filter((i) =>
    invoiceOverdue(i.status, i.dueDate, now)
  ).length;
  if (count === 0) return null;
  return {
    key: "invoice-overdue",
    label:
      viewer === "SUPPLIER"
        ? "Vadesi geçmiş fatura (tahsilat)"
        : "Vadesi geçmiş fatura",
    count,
    href: viewer === "SUPPLIER" ? "/faturalar" : "/faturalarim",
    tone: "destructive",
  };
}

function isOverdue(due: Date | string | null, now: number): boolean {
  if (!due) return false;
  const t = new Date(due).getTime();
  return !Number.isNaN(t) && t < now;
}

export function buildShipmentAttentionItems(
  shipments: AttentionShipment[],
  viewer: "SUPPLIER" | "CUSTOMER",
  now: number = Date.now()
): AttentionItem[] {
  let openIncidents = 0;
  let discrepancies = 0;
  let overduePayments = 0;
  let priceApprovals = 0;
  let pendingAssignments = 0;
  let inCustoms = 0;

  for (const s of shipments) {
    if (s.hasOpenIncident) openIncidents += 1;
    if (s.deliveryDiscrepancyNote && s.deliveryDiscrepancyNote.trim() !== "") {
      discrepancies += 1;
    }
    // A customs declaration still open (not released) on a live shipment.
    if (
      s.customsDeclaration &&
      s.customsDeclaration.status !== "CLEARED" &&
      s.status !== "COMPLETED" &&
      s.status !== "CANCELLED"
    ) {
      inCustoms += 1;
    }
    if (s.paymentStatus === "PENDING" && isOverdue(s.paymentDueDate, now)) {
      overduePayments += 1;
    }
    // A price is set but the customer hasn't approved it yet → customer action.
    if (
      viewer === "CUSTOMER" &&
      s.agreedPrice != null &&
      s.priceApprovedAt == null
    ) {
      priceApprovals += 1;
    }
    // A new shipment still waiting to be assigned → supplier action.
    if (viewer === "SUPPLIER" && s.status === "PENDING") {
      pendingAssignments += 1;
    }
  }

  const items: AttentionItem[] = [];

  // Destructive (urgent) first, then warnings.
  if (openIncidents > 0) {
    items.push({
      key: "incidents",
      label: "Açık arıza / olay",
      count: openIncidents,
      href: "/shipments",
      tone: "destructive",
    });
  }
  if (discrepancies > 0) {
    items.push({
      key: "discrepancy",
      label: "Teslimde tutarsızlık / hasar",
      count: discrepancies,
      href: "/shipments",
      tone: "destructive",
    });
  }
  if (overduePayments > 0) {
    items.push({
      key: "overdue",
      label: viewer === "CUSTOMER" ? "Vadesi geçmiş ödeme" : "Vadesi geçmiş tahsilat",
      count: overduePayments,
      href: "/shipments",
      tone: "destructive",
    });
  }
  if (priceApprovals > 0) {
    items.push({
      key: "price-approval",
      label: "Fiyat onayı bekleyen sefer",
      count: priceApprovals,
      href: "/shipments",
      tone: "warning",
    });
  }
  if (pendingAssignments > 0) {
    items.push({
      key: "assignment",
      label: "Atama bekleyen sefer",
      count: pendingAssignments,
      href: "/shipments",
      tone: "warning",
    });
  }
  if (inCustoms > 0) {
    items.push({
      key: "customs",
      label: "Gümrükte bekleyen sefer",
      count: inCustoms,
      href: "/shipments",
      tone: "warning",
    });
  }

  return items;
}
