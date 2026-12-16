"use client";

import { useActionState, useMemo, useState } from "react";
import { Loader2, Plus, X } from "lucide-react";

import {
  createInvoiceAction,
  type InvoiceFormState,
} from "@/app/(dashboard)/faturalar/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InvoiceChargeType } from "@/generated/prisma/enums";
import { invoiceChargeTypeLabels } from "@/lib/labels";

export type BillableShipment = {
  id: string;
  trackingNumber: number;
  origin: string;
  destination: string;
  tonnage: string;
  price: number;
  completedAt: string | null;
  customerId: string;
  customerName: string;
};

type ExtraLine = {
  key: string;
  chargeType: InvoiceChargeType;
  description: string;
  amount: string;
};

const priceFmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

// Navlun seferlerden gelir; ek kalemlerde varsayılan olarak yakıt farkı önerilir.
const CHARGE_TYPE_ORDER: InvoiceChargeType[] = [
  InvoiceChargeType.FUEL,
  InvoiceChargeType.WAITING,
  InvoiceChargeType.INSURANCE,
  InvoiceChargeType.HANDLING,
  InvoiceChargeType.FREIGHT,
  InvoiceChargeType.OTHER,
];

let lineCounter = 0;
const newLine = (): ExtraLine => ({
  key: `line-${lineCounter++}`,
  chargeType: InvoiceChargeType.FUEL,
  description: "",
  amount: "",
});

export function InvoiceCreateForm({
  billable,
}: {
  billable: BillableShipment[];
}) {
  const customers = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of billable) map.set(s.customerId, s.customerName);
    return [...map].map(([id, name]) => ({ id, name }));
  }, [billable]);

  const [customerId, setCustomerId] = useState(
    customers.length === 1 ? customers[0].id : ""
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [extras, setExtras] = useState<ExtraLine[]>([]);
  const [vatRate, setVatRate] = useState("20");
  const [state, formAction, isPending] = useActionState<
    InvoiceFormState,
    FormData
  >(createInvoiceAction, undefined);

  const rows = useMemo(
    () => billable.filter((s) => s.customerId === customerId),
    [billable, customerId]
  );

  function pickCustomer(id: string) {
    setCustomerId(id);
    setSelected(new Set()); // a selection only makes sense within one customer
  }

  function toggle(id: string, on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function updateExtra(key: string, patch: Partial<ExtraLine>) {
    setExtras((prev) =>
      prev.map((l) => (l.key === key ? { ...l, ...patch } : l))
    );
  }

  const freight = rows
    .filter((s) => selected.has(s.id))
    .reduce((acc, s) => acc + s.price, 0);
  const extrasTotal = extras.reduce((acc, l) => acc + (Number(l.amount) || 0), 0);
  const base = freight + extrasTotal;
  const rate = Number(vatRate) || 0;
  const vat = Math.round(base * rate) / 100;
  const total = base + vat;
  const canSubmit = customerId !== "" && selected.size > 0 && !isPending;

  if (billable.length === 0) {
    return (
      <p className="text-muted-foreground py-10 text-center text-sm">
        Faturalanacak tamamlanmış sefer bulunmuyor.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="customerCompanyId" value={customerId} />
      {[...selected].map((id) => (
        <input key={id} type="hidden" name="shipmentIds" value={id} />
      ))}
      {extras
        .filter((l) => l.amount.trim() !== "")
        .map((l) => (
          <div key={l.key}>
            <input type="hidden" name="lineItemType" value={l.chargeType} />
            <input
              type="hidden"
              name="lineItemDescription"
              value={l.description}
            />
            <input type="hidden" name="lineItemAmount" value={l.amount} />
          </div>
        ))}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Müşteri</CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={customerId || undefined} onValueChange={pickCustomer}>
            <SelectTrigger className="w-full sm:w-80">
              <SelectValue placeholder="Faturalanacak müşteriyi seçin" />
            </SelectTrigger>
            <SelectContent>
              {customers.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {customerId && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Seferler ({selected.size} / {rows.length} seçili)
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {rows.map((s) => (
              <label
                key={s.id}
                className="flex cursor-pointer items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <Checkbox
                  checked={selected.has(s.id)}
                  onCheckedChange={(v) => toggle(s.id, v === true)}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {s.origin} → {s.destination}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    #{s.trackingNumber} · {s.tonnage} ton
                    {s.completedAt &&
                      ` · ${new Date(s.completedAt).toLocaleDateString("tr-TR")}`}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-medium">
                  {priceFmt.format(s.price)} ₺
                </span>
              </label>
            ))}
          </CardContent>
        </Card>
      )}

      {customerId && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ek Kalemler (opsiyonel)</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {extras.length === 0 && (
              <p className="text-muted-foreground text-sm">
                Yakıt farkı, bekleme, sigorta, hamaliye gibi navlun dışı
                kalemleri buraya ekleyebilirsiniz.
              </p>
            )}
            {extras.map((l) => (
              <div
                key={l.key}
                className="flex flex-col gap-2 sm:flex-row sm:items-center"
              >
                <Select
                  value={l.chargeType}
                  onValueChange={(v) =>
                    updateExtra(l.key, { chargeType: v as InvoiceChargeType })
                  }
                >
                  <SelectTrigger className="w-full sm:w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CHARGE_TYPE_ORDER.map((t) => (
                      <SelectItem key={t} value={t}>
                        {invoiceChargeTypeLabels[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  placeholder="Açıklama (opsiyonel)"
                  value={l.description}
                  maxLength={200}
                  onChange={(e) =>
                    updateExtra(l.key, { description: e.target.value })
                  }
                  className="flex-1"
                />
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    placeholder="Tutar"
                    value={l.amount}
                    onChange={(e) =>
                      updateExtra(l.key, { amount: e.target.value })
                    }
                    className="w-32"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Kalemi kaldır"
                    onClick={() =>
                      setExtras((prev) => prev.filter((x) => x.key !== l.key))
                    }
                  >
                    <X />
                  </Button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-fit"
              onClick={() => setExtras((prev) => [...prev, newLine()])}
            >
              <Plus />
              Kalem ekle
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fatura Bilgileri</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="vatRate">KDV oranı (%)</Label>
              <Input
                id="vatRate"
                name="vatRate"
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={vatRate}
                onChange={(e) => setVatRate(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dueDate">Vade tarihi (opsiyonel)</Label>
              <Input id="dueDate" name="dueDate" type="date" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="notes">Not (opsiyonel)</Label>
            <Textarea id="notes" name="notes" rows={2} maxLength={2000} />
          </div>

          <div className="flex flex-col gap-1 border-t pt-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Navlun</span>
              <span>{priceFmt.format(freight)} ₺</span>
            </div>
            {extrasTotal !== 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Ek kalemler</span>
                <span>{priceFmt.format(extrasTotal)} ₺</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ara toplam</span>
              <span>{priceFmt.format(base)} ₺</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">KDV (%{rate})</span>
              <span>{priceFmt.format(vat)} ₺</span>
            </div>
            <div className="flex justify-between text-base font-semibold">
              <span>Genel toplam</span>
              <span>{priceFmt.format(total)} ₺</span>
            </div>
          </div>

          {state?.error && (
            <p className="text-destructive text-sm" role="alert">
              {state.error}
            </p>
          )}

          <Button type="submit" disabled={!canSubmit} className="w-fit">
            {isPending && <Loader2 className="animate-spin" />}
            Faturayı Oluştur
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
