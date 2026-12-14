"use client";

import * as React from "react";
import { MoreHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * The single row-level action menu used across every table: a ghost "⋯"
 * trigger that opens a right-aligned dropdown of actions. Keeps rows calm —
 * one affordance instead of a row of floating icon buttons — and makes every
 * table's actions look and behave the same.
 *
 * Put <DropdownMenuItem>s as children. Dialogs opened by an item should live
 * OUTSIDE this menu (rendered as siblings, controlled by row state) so the
 * menu closing never unmounts them.
 */
export function RowActionsMenu({
  children,
  disabled = false,
  label = "İşlemler",
}: {
  children: React.ReactNode;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          disabled={disabled}
          aria-label={label}
          title={label}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}
