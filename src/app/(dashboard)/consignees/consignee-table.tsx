"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { removeConsigneeAction } from "@/app/(dashboard)/consignees/actions";
import {
  ConsigneeFormDialog,
  type ConsigneeDTO,
} from "@/app/(dashboard)/consignees/consignee-form-dialog";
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

function ConsigneeRow({
  consignee,
  isPending,
  onRemove,
}: {
  consignee: ConsigneeDTO;
  isPending: boolean;
  onRemove: (c: ConsigneeDTO) => void;
}) {
  const [editOpen, setEditOpen] = useState(false);
  return (
    <TableRow>
      <TableCell className="font-medium">{consignee.title}</TableCell>
      <TableCell>
        {consignee.province} / {consignee.district}
      </TableCell>
      <TableCell>{consignee.phone ?? "—"}</TableCell>
      <TableCell>
        <div className="flex items-center justify-end">
          <RowActionsMenu disabled={isPending}>
            {/* Defer opening until the menu has closed, so focus doesn't
                tug between the closing menu and the opening dialog. */}
            <DropdownMenuItem
              onSelect={() => setTimeout(() => setEditOpen(true), 0)}
            >
              <Pencil />
              Düzenle
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => onRemove(consignee)}
            >
              <Trash2 />
              Sil
            </DropdownMenuItem>
          </RowActionsMenu>
          <ConsigneeFormDialog
            consignee={consignee}
            open={editOpen}
            onOpenChange={setEditOpen}
            hideTrigger
          />
        </div>
      </TableCell>
    </TableRow>
  );
}

export function ConsigneeTable({ consignees }: { consignees: ConsigneeDTO[] }) {
  const [isPending, startTransition] = useTransition();

  function handleRemove(c: ConsigneeDTO) {
    if (!confirm(`${c.title} carisini silmek istediğinize emin misiniz?`)) return;
    startTransition(async () => {
      const result = await removeConsigneeAction(c.id);
      if (result?.error) toast.error(result.error);
      else toast.success("Cari silindi.");
    });
  }

  if (consignees.length === 0) {
    return (
      <p className="text-muted-foreground py-10 text-center text-sm">
        Henüz cari eklenmedi. Teslim noktalarınızı buraya ekleyin.
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Ünvan</TableHead>
          <TableHead>İl / İlçe</TableHead>
          <TableHead>Telefon</TableHead>
          <TableHead className="w-0" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {consignees.map((c) => (
          <ConsigneeRow
            key={c.id}
            consignee={c}
            isPending={isPending}
            onRemove={handleRemove}
          />
        ))}
      </TableBody>
    </Table>
  );
}
