import Link from "next/link";
import { AlertTriangle, ChevronRight, Clock } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { AttentionItem } from "@/lib/attention";

/**
 * The dashboard's "control tower" exception panel: a compact list of the
 * things waiting on the viewer's action, each linking to where they're
 * handled. Renders nothing when there's nothing to act on, so a quiet day
 * stays quiet.
 */
export function AttentionPanel({ items }: { items: AttentionItem[] }) {
  if (items.length === 0) return null;

  return (
    <Card className="border-amber-300/70 dark:border-amber-400/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
          Dikkat Gerektirenler
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col divide-y">
        {items.map((item) => {
          const destructive = item.tone === "destructive";
          const Icon = destructive ? AlertTriangle : Clock;
          return (
            <Link
              key={item.key}
              href={item.href}
              className="group flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full",
                  destructive
                    ? "bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-300"
                    : "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                )}
              >
                <Icon className="size-3.5" />
              </span>
              <span className="flex-1 text-sm">{item.label}</span>
              <span
                className={cn(
                  "min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-semibold",
                  destructive
                    ? "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300"
                    : "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                )}
              >
                {item.count}
              </span>
              <ChevronRight className="text-muted-foreground size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
