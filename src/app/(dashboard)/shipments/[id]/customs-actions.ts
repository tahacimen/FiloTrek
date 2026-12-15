"use server";

import { revalidatePath } from "next/cache";

import { requireTenantContext } from "@/core/shared/tenant-context";
import * as customsService from "@/core/customs/customs-service";
import { toActionErrorMessage } from "@/lib/action-error";

export type CustomsFormState = { error?: string } | undefined;

export async function saveCustomsAction(
  shipmentId: string,
  _prevState: CustomsFormState,
  formData: FormData
): Promise<CustomsFormState> {
  try {
    const ctx = await requireTenantContext();
    await customsService.saveCustoms(ctx, shipmentId, {
      direction: formData.get("direction"),
      status: formData.get("status"),
      declarationNumber: formData.get("declarationNumber") || undefined,
      customsOffice: formData.get("customsOffice") || undefined,
      line: formData.get("line") || undefined,
      notes: formData.get("notes") || undefined,
    });
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  revalidatePath("/dashboard");
  return undefined;
}

export async function deleteCustomsAction(
  shipmentId: string
): Promise<CustomsFormState> {
  try {
    const ctx = await requireTenantContext();
    await customsService.deleteCustoms(ctx, shipmentId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  revalidatePath("/dashboard");
  return undefined;
}
