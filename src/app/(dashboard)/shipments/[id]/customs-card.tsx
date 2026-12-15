"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  deleteCustomsAction,
  saveCustomsAction,
  type CustomsFormState,
} from "@/app/(dashboard)/shipments/[id]/customs-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusChip } from "@/components/status-chip";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  customsDirectionLabels,
  customsLineLabels,
  customsStatusBadgeVariant,
  customsStatusLabels,
} from "@/lib/labels";
import { CUSTOMS_STATUS_SEQUENCE, customsStatusIndex } from "@/lib/customs";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export type CustomsData = {
  direction: string;
  status: string;
  declarationNumber: string | null;
  customsOffice: string | null;
  line: string | null;
  notes: string | null;
  declaredAt: Date | string | null;
  clearedAt: Date | string | null;
};

const ALL_STATUS = CUSTOMS_STATUS_SEQUENCE;
const LINE_NONE = "__none__";

function CustomsTimeline({ status }: { status: string }) {
  const current = customsStatusIndex(status);
  return (
    <div className="flex items-center">
      {ALL_STATUS.map((s, i) => {
        const reached = i <= current;
        return (
          <div key={s} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1">
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                  reached
                    ? "bg-emerald-500 text-white"
                    : "bg-muted text-muted-foreground border-border border"
                )}
              >
                {i < current ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span
                className={cn(
                  "text-center text-[10px] leading-tight",
                  reached ? "text-foreground font-medium" : "text-muted-foreground"
                )}
              >
                {customsStatusLabels[s as keyof typeof customsStatusLabels]}
              </span>
            </div>
            {i < ALL_STATUS.length - 1 && (
              <div
                className={cn(
                  "mx-1 h-0.5 flex-1 rounded",
                  i < current ? "bg-emerald-500" : "bg-border"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function CustomsCard({
  shipmentId,
  companyType,
  customs,
}: {
  shipmentId: string;
  companyType: "SUPPLIER" | "CUSTOMER";
  customs: CustomsData | null;
}) {
  const isSupplier = companyType === "SUPPLIER";
  const [editing, setEditing] = useState(false);
  const [direction, setDirection] = useState(customs?.direction ?? "IMPORT");
  const [status, setStatus] = useState(customs?.status ?? "PREPARING");
  const [line, setLine] = useState(customs?.line ?? LINE_NONE);
  const [state, formAction, isSaving] = useActionState<
    CustomsFormState,
    FormData
  >(saveCustomsAction.bind(null, shipmentId), undefined);
  const [isDeleting, startDelete] = useTransition();

  // Close the editor after a successful save.
  const [wasSaving, setWasSaving] = useState(isSaving);
  if (wasSaving !== isSaving) {
    setWasSaving(isSaving);
    if (wasSaving && editing && !state?.error) setEditing(false);
  }

  function handleDelete() {
    if (!confirm("Gümrük kaydını silmek istediğinize emin misiniz?")) return;
    startDelete(async () => {
      const result = await deleteCustomsAction(shipmentId);
      if (result?.error) toast.error(result.error);
      else toast.success("Gümrük kaydı silindi.");
    });
  }

  const showForm = isSupplier && (editing || !customs);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="text-muted-foreground size-4" />
          Gümrük
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {customs && !showForm && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip
                variant={
                  customsStatusBadgeVariant[
                    customs.status as keyof typeof customsStatusBadgeVariant
                  ]
                }
              >
                {customsStatusLabels[customs.status as keyof typeof customsStatusLabels]}
              </StatusChip>
              <span className="text-muted-foreground text-sm">
                {customsDirectionLabels[
                  customs.direction as keyof typeof customsDirectionLabels
                ]}
              </span>
            </div>

            <CustomsTimeline status={customs.status} />

            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
              <div className="flex flex-col">
                <span className="text-muted-foreground text-xs">Beyanname No</span>
                <span className="font-medium">
                  {customs.declarationNumber || "—"}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground text-xs">Gümrük Müd.</span>
                <span className="font-medium">{customs.customsOffice || "—"}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground text-xs">Hat</span>
                <span className="font-medium">
                  {customs.line
                    ? customsLineLabels[customs.line as keyof typeof customsLineLabels]
                    : "—"}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground text-xs">Beyan tarihi</span>
                <span>
                  {customs.declaredAt ? formatDateTime(new Date(customs.declaredAt)) : "—"}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground text-xs">Serbest tarihi</span>
                <span>
                  {customs.clearedAt ? formatDateTime(new Date(customs.clearedAt)) : "—"}
                </span>
              </div>
            </div>

            {customs.notes && (
              <div className="flex flex-col">
                <span className="text-muted-foreground text-xs">Not</span>
                <span className="text-sm whitespace-pre-wrap">{customs.notes}</span>
              </div>
            )}

            {isSupplier && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                  Düzenle
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
                  Sil
                </Button>
              </div>
            )}
          </>
        )}

        {!customs && !isSupplier && (
          <p className="text-muted-foreground text-sm">
            Bu sefer için henüz gümrük kaydı girilmedi.
          </p>
        )}

        {showForm && (
          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="direction" value={direction} />
            <input type="hidden" name="status" value={status} />
            <input
              type="hidden"
              name="line"
              value={line === LINE_NONE ? "" : line}
            />

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Yön</Label>
                <Select value={direction} onValueChange={setDirection}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(
                      Object.keys(customsDirectionLabels) as (keyof typeof customsDirectionLabels)[]
                    ).map((d) => (
                      <SelectItem key={d} value={d}>
                        {customsDirectionLabels[d]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Durum</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ALL_STATUS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {customsStatusLabels[s as keyof typeof customsStatusLabels]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="declarationNumber">Beyanname No</Label>
                <Input
                  id="declarationNumber"
                  name="declarationNumber"
                  defaultValue={customs?.declarationNumber ?? ""}
                  maxLength={50}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Hat</Label>
                <Select value={line} onValueChange={setLine}>
                  <SelectTrigger>
                    <SelectValue placeholder="—" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={LINE_NONE}>—</SelectItem>
                    {(
                      Object.keys(customsLineLabels) as (keyof typeof customsLineLabels)[]
                    ).map((l) => (
                      <SelectItem key={l} value={l}>
                        {customsLineLabels[l]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="customsOffice">Gümrük Müdürlüğü</Label>
              <Input
                id="customsOffice"
                name="customsOffice"
                defaultValue={customs?.customsOffice ?? ""}
                maxLength={120}
                placeholder="Örn. İzmir Gümrük Müdürlüğü"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="customsNotes">Not (opsiyonel)</Label>
              <Textarea
                id="customsNotes"
                name="notes"
                rows={2}
                defaultValue={customs?.notes ?? ""}
                maxLength={2000}
              />
            </div>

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
              {customs && editing && (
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
        )}
      </CardContent>
    </Card>
  );
}
