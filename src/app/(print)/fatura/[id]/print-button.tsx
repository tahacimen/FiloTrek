"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Triggers the browser print dialog (→ "Save as PDF"). Hidden when printing. */
export function PrintButton() {
  return (
    <Button onClick={() => window.print()} className="print:hidden">
      <Printer />
      Yazdır / PDF
    </Button>
  );
}
