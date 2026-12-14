"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { deleteGateGuardAction } from "@/app/(dashboard)/gate-guards/actions";
import { GateGuardFormDialog } from "@/app/(dashboard)/gate-guards/gate-guard-form-dialog";
import { StatusChip } from "@/components/status-chip";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { SerializableGateGuard } from "@/app/(dashboard)/gate-guards/types";

function GateGuardRow({
  gateGuard,
  isPending,
  onDelete,
}: {
  gateGuard: SerializableGateGuard;
  isPending: boolean;
  onDelete: (g: SerializableGateGuard) => void;
}) {
  const [editOpen, setEditOpen] = useState(false);
  return (
    <TableRow>
      <TableCell className="font-medium">{gateGuard.fullName}</TableCell>
      <TableCell>{gateGuard.email}</TableCell>
      <TableCell>
        <StatusChip variant={gateGuard.isActive ? "success" : "outline"}>
          {gateGuard.isActive ? "Aktif" : "Pasif"}
        </StatusChip>
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-end">
          <RowActionsMenu disabled={isPending}>
            <DropdownMenuItem
              onSelect={() => setTimeout(() => setEditOpen(true), 0)}
            >
              <Pencil />
              Düzenle
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => onDelete(gateGuard)}
            >
              <Trash2 />
              Sil
            </DropdownMenuItem>
          </RowActionsMenu>
          <GateGuardFormDialog
            gateGuard={gateGuard}
            open={editOpen}
            onOpenChange={setEditOpen}
            hideTrigger
          />
        </div>
      </TableCell>
    </TableRow>
  );
}

export function GateGuardTable({
  gateGuards,
}: {
  gateGuards: SerializableGateGuard[];
}) {
  const [isPending, startTransition] = useTransition();

  function handleDelete(gateGuard: SerializableGateGuard) {
    if (
      !confirm(
        `${gateGuard.fullName} adlı nizamiye kullanıcısını silmek istediğinize emin misiniz?`
      )
    ) {
      return;
    }
    startTransition(async () => {
      const result = await deleteGateGuardAction(gateGuard.id);
      if (result?.error) toast.error(result.error);
      else toast.success("Nizamiye kullanıcısı silindi.");
    });
  }

  if (gateGuards.length === 0) {
    return (
      <p className="text-muted-foreground py-10 text-center text-sm">
        Henüz nizamiye kullanıcısı eklenmedi.
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Ad Soyad</TableHead>
          <TableHead>E-posta</TableHead>
          <TableHead>Durum</TableHead>
          <TableHead className="w-0" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {gateGuards.map((gateGuard) => (
          <GateGuardRow
            key={gateGuard.id}
            gateGuard={gateGuard}
            isPending={isPending}
            onDelete={handleDelete}
          />
        ))}
      </TableBody>
    </Table>
  );
}
