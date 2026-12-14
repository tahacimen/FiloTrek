import { FileSpreadsheet, X } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * The shared bottom row of every list screen: a "<shown> / <total> <unit>"
 * count on the left (with an optional "Filtreleri Temizle" when filters are
 * active), and an optional "Excel İndir" on the right. Keeping this in one
 * place makes Seferler, Tekliflerim and Taleplerim line up pixel-for-pixel.
 */
export function ListToolbar({
  count,
  total,
  unit,
  hasActiveFilters = false,
  onClear,
  exportHref,
}: {
  count: number;
  total: number;
  unit: string;
  hasActiveFilters?: boolean;
  onClear?: () => void;
  exportHref?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground text-sm">
          {count} / {total} {unit}
        </span>
        {hasActiveFilters && onClear && (
          <Button
            variant="ghost"
            size="sm"
            className="h-auto px-2 py-1"
            onClick={onClear}
          >
            <X />
            Filtreleri Temizle
          </Button>
        )}
      </div>
      {exportHref && (
        <Button asChild variant="outline" size="sm">
          <a href={exportHref}>
            <FileSpreadsheet />
            Excel İndir
          </a>
        </Button>
      )}
    </div>
  );
}
