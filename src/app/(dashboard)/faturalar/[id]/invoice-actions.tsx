"use client";

import { useTransition } from "react";
import { Ban, CheckCircle2, Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import {
  cancelInvoiceAction,
  markInvoicePaidAction,
  markInvoiceSentAction,
} from "@/app/(dashboard)/faturalar/actions";
import { Button } from "@/components/ui/button";
import type { InvoiceStatus } from "@/generated/prisma/enums";

/** Supplier-only status controls on the invoice detail page. */
export function InvoiceActions({
  invoiceId,
  status,
}: {
  invoiceId: string;
  status: InvoiceStatus;
}) {
  const [isPending, start] = useTransition();

  function run(
    action: (id: string) => Promise<{ error?: string } | undefined>,
    successMsg: string,
    confirmMsg?: string
  ) {
    if (confirmMsg && !confirm(confirmMsg)) return;
    start(async () => {
      const result = await action(invoiceId);
      if (result?.error) toast.error(result.error);
      else toast.success(successMsg);
    });
  }

  if (status === "PAID" || status === "CANCELLED") return null;

  return (
    <div className="flex flex-wrap gap-2">
      {status === "DRAFT" && (
        <Button
          size="sm"
          disabled={isPending}
          onClick={() =>
            run(markInvoiceSentAction, "Fatura gönderildi olarak işaretlendi.")
          }
        >
          {isPending ? <Loader2 className="animate-spin" /> : <Send />}
          Gönderildi İşaretle
        </Button>
      )}
      {(status === "SENT" || status === "PARTIAL") && (
        <Button
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() =>
            run(markInvoicePaidAction, "Fatura tamamen tahsil edildi olarak işaretlendi.")
          }
        >
          <CheckCircle2 />
          Tamamını Tahsil Et
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        className="text-destructive hover:text-destructive"
        disabled={isPending}
        onClick={() =>
          run(
            cancelInvoiceAction,
            "Fatura iptal edildi.",
            "Faturayı iptal etmek istediğinize emin misiniz? Seferler yeniden faturalanabilir hale gelir."
          )
        }
      >
        <Ban />
        İptal Et
      </Button>
    </div>
  );
}
