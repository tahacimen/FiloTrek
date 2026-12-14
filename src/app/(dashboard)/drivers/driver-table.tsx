"use client";

import { useState, useTransition } from "react";
import {
  CalendarClock,
  Link2Off,
  Pencil,
  Share2,
  Trash2,
  UserRoundX,
} from "lucide-react";
import { toast } from "sonner";

import {
  deleteDriverAction,
  revokeDriverLoginLinkAction,
} from "@/app/(dashboard)/drivers/actions";
import { DriverFormDialog } from "@/app/(dashboard)/drivers/driver-form-dialog";
import { DriverShareDialog } from "@/app/(dashboard)/drivers/driver-share-dialog";
import { DriverStatusDialog } from "@/app/(dashboard)/drivers/driver-status-dialog";
import { DriverDeactivateDialog } from "@/app/(dashboard)/drivers/driver-deactivate-dialog";
import { StatusChip } from "@/components/status-chip";
import { RowActionsMenu } from "@/components/row-actions-menu";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  effectiveDriverStatus,
  effectiveDriverStatusBadgeVariant,
  effectiveDriverStatusLabels,
} from "@/lib/driver-status";
import type { SerializableDriver } from "@/app/(dashboard)/drivers/types";

type ActiveDialog = "status" | "deactivate" | "edit" | "share" | null;

function DriverRow({
  driver,
  isPending,
  onDelete,
  onRevokeLoginLink,
}: {
  driver: SerializableDriver;
  isPending: boolean;
  onDelete: (d: SerializableDriver) => void;
  onRevokeLoginLink: (d: SerializableDriver) => void;
}) {
  const [active, setActive] = useState<ActiveDialog>(null);
  const effective = effectiveDriverStatus(driver);
  // Defer opening a dialog until the menu has closed, so focus doesn't tug
  // between the closing menu and the opening dialog.
  const openLater = (d: Exclude<ActiveDialog, null>) =>
    setTimeout(() => setActive(d), 0);

  return (
    <TableRow className={driver.isActive ? "" : "opacity-60"}>
      <TableCell className="font-medium">{driver.fullName}</TableCell>
      <TableCell>{driver.phone}</TableCell>
      <TableCell>{driver.licenseNumber}</TableCell>
      <TableCell>
        <StatusChip variant={effectiveDriverStatusBadgeVariant[effective]}>
          {effectiveDriverStatusLabels[effective]}
        </StatusChip>
      </TableCell>
      <TableCell>
        <StatusChip variant={driver.hasActiveLoginLink ? "success" : "outline"}>
          {driver.hasActiveLoginLink ? "Bağlantı Aktif" : "Bağlantı Yok"}
        </StatusChip>
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-end">
          <RowActionsMenu disabled={isPending}>
            <DropdownMenuItem onSelect={() => openLater("status")}>
              <CalendarClock />
              Durum & İzin
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openLater("edit")}>
              <Pencil />
              Düzenle
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openLater("share")}>
              <Share2 />
              Giriş Bağlantısı Paylaş
            </DropdownMenuItem>
            {driver.hasActiveLoginLink && (
              <DropdownMenuItem onSelect={() => onRevokeLoginLink(driver)}>
                <Link2Off />
                Giriş Bağlantısını İptal Et
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => openLater("deactivate")}>
              <UserRoundX />
              {driver.isActive ? "Devre Dışı Bırak" : "Yeniden Etkinleştir"}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              disabled={driver.status === "ON_TRIP"}
              onSelect={() => onDelete(driver)}
            >
              <Trash2 />
              Sil
            </DropdownMenuItem>
          </RowActionsMenu>

          {/* Controlled, triggerless dialogs opened from the menu above. */}
          <DriverStatusDialog
            driver={driver}
            open={active === "status"}
            onOpenChange={(o) => setActive(o ? "status" : null)}
            hideTrigger
          />
          <DriverFormDialog
            driver={driver}
            open={active === "edit"}
            onOpenChange={(o) => setActive(o ? "edit" : null)}
            hideTrigger
          />
          <DriverShareDialog
            driver={driver}
            open={active === "share"}
            onOpenChange={(o) => setActive(o ? "share" : null)}
            hideTrigger
          />
          <DriverDeactivateDialog
            driver={driver}
            open={active === "deactivate"}
            onOpenChange={(o) => setActive(o ? "deactivate" : null)}
            hideTrigger
          />
        </div>
      </TableCell>
    </TableRow>
  );
}

export function DriverTable({ drivers }: { drivers: SerializableDriver[] }) {
  const [isPending, startTransition] = useTransition();

  function handleDelete(driver: SerializableDriver) {
    if (!confirm(`${driver.fullName} adlı şoförü silmek istediğinize emin misiniz?`)) {
      return;
    }
    startTransition(async () => {
      const result = await deleteDriverAction(driver.id);
      if (result?.error) toast.error(result.error);
      else toast.success("Şoför silindi.");
    });
  }

  function handleRevokeLoginLink(driver: SerializableDriver) {
    if (
      !confirm(
        `${driver.fullName} adlı şoförün giriş bağlantısını iptal etmek istediğinize emin misiniz? Şoför yeni bir bağlantı gönderilene kadar bu yolla giriş yapamayacak.`
      )
    ) {
      return;
    }
    startTransition(async () => {
      const result = await revokeDriverLoginLinkAction(driver.id);
      if (result?.error) toast.error(result.error);
      else toast.success(`${driver.fullName} adlı şoförün giriş bağlantısı iptal edildi.`);
    });
  }

  if (drivers.length === 0) {
    return (
      <p className="text-muted-foreground py-10 text-center text-sm">
        Henüz şoför eklenmedi.
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Ad Soyad</TableHead>
          <TableHead>Telefon</TableHead>
          <TableHead>Ehliyet No</TableHead>
          <TableHead>Durum</TableHead>
          <TableHead>Giriş</TableHead>
          <TableHead className="w-0" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {drivers.map((driver) => (
          <DriverRow
            key={driver.id}
            driver={driver}
            isPending={isPending}
            onDelete={handleDelete}
            onRevokeLoginLink={handleRevokeLoginLink}
          />
        ))}
      </TableBody>
    </Table>
  );
}
