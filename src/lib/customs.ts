/**
 * Customs status helpers, pure and client-safe so the card, timeline and
 * dashboard agree on the clearance lifecycle. The sequence is linear:
 * hazırlık → beyan → kontrol → serbest.
 */
export const CUSTOMS_STATUS_SEQUENCE = [
  "PREPARING",
  "DECLARED",
  "INSPECTION",
  "CLEARED",
] as const;

export type CustomsStatusName = (typeof CUSTOMS_STATUS_SEQUENCE)[number];

/** Position in the lifecycle (-1 if unknown). */
export function customsStatusIndex(status: string): number {
  return CUSTOMS_STATUS_SEQUENCE.indexOf(status as CustomsStatusName);
}

/** True once the goods have been released from customs. */
export function customsCleared(status: string): boolean {
  return status === "CLEARED";
}

/** Fraction of the lifecycle completed, 0–1 (for a progress bar). */
export function customsProgress(status: string): number {
  const i = customsStatusIndex(status);
  if (i < 0) return 0;
  return i / (CUSTOMS_STATUS_SEQUENCE.length - 1);
}
