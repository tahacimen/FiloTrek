import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * A single KPI tile: muted label over a large value. Shared by every summary
 * strip (Taleplerim, Tekliflerim, dashboard) so the numbers read the same
 * everywhere. Lay several out in a responsive grid at the call site.
 */
export type StatTone = "default" | "success" | "warning" | "destructive";

const toneClass: Record<StatTone, string> = {
  default: "text-foreground",
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  destructive: "text-destructive",
};

export function StatCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string | number;
  tone?: StatTone;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-1 py-4">
        <span className="text-muted-foreground text-xs">{label}</span>
        <span className={cn("text-2xl font-semibold", toneClass[tone])}>
          {value}
        </span>
      </CardContent>
    </Card>
  );
}
