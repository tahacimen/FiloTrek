"use client";

import { useActionState, useTransition } from "react";
import { Loader2, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";

import {
  deletePaymentAction,
  recordPaymentAction,
  type InvoiceFormState,
} from "@/app/(dashboard)/faturalar/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type PaymentRow = {
  id: string;
  amount: number;
  paidAt: string;
  note: string | null;
};

const priceFmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

export function InvoicePayments({
  invoiceId,
  status,
  payments,
  paid,
  remaining,
  isSupplier,
}: {
  invoiceId: string;
  status: string;
  payments: PaymentRow[];
  paid: number;
  remaining: number;
  isSupplier: boolean;
}) {
  const [state, formAction, isSaving] = useActionState<
    InvoiceFormState,
    FormData
  >(recordPaymentAction.bind(null, invoiceId), undefined);
  const [isDeleting, startDelete] = useTransition();

  const canCollect = isSupplier && (status === "SENT" || status === "PARTIAL");

  function handleDelete(paymentId: string) {
    if (!confirm("Tahsilat kaydını silmek istediğinize emin misiniz?")) return;
    startDelete(async () => {
      const result = await deletePaymentAction(paymentId, invoiceId);
      if (result?.error) toast.error(result.error);
      else toast.success("Tahsilat silindi.");
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Wallet className="text-muted-foreground size-4" />
          Tahsilatlar
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Tahsil edilen</span>
            <span className="font-medium text-emerald-700 dark:text-emerald-400">
              {priceFmt.format(paid)} ₺
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Kalan bakiye</span>
            <span
              className={`font-semibold ${remaining > 0 ? "text-amber-700 dark:text-amber-400" : ""}`}
            >
              {priceFmt.format(remaining)} ₺
            </span>
          </div>
        </div>

        {payments.length > 0 && (
          <div className="flex flex-col divide-y border-t pt-1">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center gap-3 py-2">
                <span className="text-sm font-medium">
                  {priceFmt.format(p.amount)} ₺
                </span>
                <span className="text-muted-foreground text-xs">
                  {new Date(p.paidAt).toLocaleDateString("tr-TR")}
                </span>
                {p.note && (
                  <span className="text-muted-foreground truncate text-xs">
                    {p.note}
                  </span>
                )}
                {isSupplier && status !== "CANCELLED" && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive ml-auto size-7"
                    disabled={isDeleting}
                    onClick={() => handleDelete(p.id)}
                  >
                    <span className="sr-only">Sil</span>
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        {canCollect && remaining > 0 && (
          <form action={formAction} className="flex flex-col gap-3 border-t pt-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="amount">Tahsilat tutarı (₺)</Label>
                <Input
                  id="amount"
                  name="amount"
                  type="number"
                  min={0.01}
                  max={remaining}
                  step="0.01"
                  placeholder={priceFmt.format(remaining)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="paidAt">Tarih (opsiyonel)</Label>
                <Input id="paidAt" name="paidAt" type="date" />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="paymentNote">Not (opsiyonel)</Label>
              <Input
                id="paymentNote"
                name="note"
                maxLength={500}
                placeholder="Örn. Havale / EFT"
              />
            </div>
            {state?.error && (
              <p className="text-destructive text-sm" role="alert">
                {state.error}
              </p>
            )}
            <Button type="submit" size="sm" disabled={isSaving} className="w-fit">
              {isSaving && <Loader2 className="animate-spin" />}
              Tahsilat Ekle
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
