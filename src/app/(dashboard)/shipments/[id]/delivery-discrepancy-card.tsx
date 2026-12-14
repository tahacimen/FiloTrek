"use client";

import { useActionState, useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  recordDeliveryDiscrepancyAction,
  type ShipmentFormState,
} from "@/app/(dashboard)/shipments/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime } from "@/lib/format";
import type { ShipmentStatus } from "@/generated/prisma/enums";

/**
 * Teslimde fark/hasar notu (SAP TM freight order discrepancy). The receiving
 * party records eksik/hasarlı/fazla teslimat as free text once the vehicle is
 * at the delivery point or the shipment has completed. A recorded note shows
 * as a prominent warning; both parties can update or clear it.
 */
export function DeliveryDiscrepancyCard({
  shipmentId,
  status,
  note,
  recordedAt,
}: {
  shipmentId: string;
  status: ShipmentStatus;
  note: string | null;
  recordedAt: Date | string | null;
}) {
  const relevant =
    status === "AT_DELIVERY_POINT" || status === "COMPLETED";
  const [editing, setEditing] = useState(false);
  const [state, formAction, isSaving] = useActionState<
    ShipmentFormState,
    FormData
  >(recordDeliveryDiscrepancyAction.bind(null, shipmentId), undefined);
  const [isClearing, startClear] = useTransition();

  // Close the editor after a successful save.
  const [wasSaving, setWasSaving] = useState(isSaving);
  if (wasSaving !== isSaving) {
    setWasSaving(isSaving);
    if (wasSaving && editing && !state?.error) setEditing(false);
  }

  if (!relevant) return null;

  const hasNote = note != null && note.trim().length > 0;

  function handleClear() {
    if (!confirm("Tutarsızlık notunu kaldırmak istediğinize emin misiniz?")) {
      return;
    }
    startClear(async () => {
      const fd = new FormData();
      fd.set("note", "");
      const result = await recordDeliveryDiscrepancyAction(
        shipmentId,
        undefined,
        fd
      );
      if (result?.error) toast.error(result.error);
      else toast.success("Tutarsızlık notu kaldırıldı.");
    });
  }

  return (
    <Card className={hasNote ? "border-amber-300 dark:border-amber-400/40" : ""}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="text-muted-foreground size-4" />
          Teslimde Tutarsızlık / Hasar
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {hasNote && !editing ? (
          <div className="flex flex-col gap-2">
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm whitespace-pre-wrap text-amber-900 dark:border-amber-400/40 dark:bg-amber-950/40 dark:text-amber-200">
              {note}
            </div>
            {recordedAt && (
              <span className="text-muted-foreground text-xs">
                Kayıt: {formatDateTime(new Date(recordedAt))}
              </span>
            )}
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditing(true)}
              >
                Düzenle
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={handleClear}
                disabled={isClearing}
              >
                {isClearing && <Loader2 className="animate-spin" />}
                Kaldır
              </Button>
            </div>
          </div>
        ) : editing || !hasNote ? (
          <form action={formAction} className="flex flex-col gap-2">
            {!hasNote && (
              <p className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="size-4" />
                Henüz tutarsızlık bildirilmedi. Eksik, hasarlı veya fazla teslimat
                varsa aşağıya not düşün.
              </p>
            )}
            <Label htmlFor={`discrepancy-${shipmentId}`} className="text-sm">
              Tutarsızlık / hasar notu
            </Label>
            <Textarea
              id={`discrepancy-${shipmentId}`}
              name="note"
              rows={3}
              defaultValue={editing ? (note ?? "") : ""}
              placeholder="Örn. 2 koli hasarlı teslim edildi; 1 palet eksik."
              maxLength={1000}
            />
            {state?.error && (
              <p className="text-destructive text-sm" role="alert">
                {state.error}
              </p>
            )}
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={isSaving}>
                {isSaving && <Loader2 className="animate-spin" />}
                Kaydet
              </Button>
              {editing && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditing(false)}
                >
                  Vazgeç
                </Button>
              )}
            </div>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
