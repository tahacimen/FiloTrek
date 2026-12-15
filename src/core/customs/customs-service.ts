import { prisma } from "@/lib/db";
import { requireCompanyType } from "@/core/shared/authorization";
import type { TenantContext } from "@/core/shared/tenant-context";
import { NotFoundError } from "@/core/shared/errors";
import * as shipmentRepository from "@/core/shipment/shipment-repository";
import { customsInputSchema } from "@/lib/validation/customs";
import { CUSTOMS_STATUS_SEQUENCE } from "@/lib/customs";
import { CompanyType } from "@/generated/prisma/client";

/** Read the shipment's customs declaration — visible to both parties. */
export async function getCustomsForShipment(
  ctx: TenantContext,
  shipmentId: string
) {
  const shipment = await shipmentRepository.getShipmentForTenant(ctx, shipmentId);
  if (!shipment) throw new NotFoundError("Sefer bulunamadı.");
  return prisma.customsDeclaration.findUnique({ where: { shipmentId } });
}

/**
 * Supplier-only create/update of the shipment's customs declaration. declaredAt
 * is stamped once the status reaches "beyan", clearedAt once "serbest"; both
 * are cleared if the status moves back below those steps.
 */
export async function saveCustoms(
  ctx: TenantContext,
  shipmentId: string,
  rawInput: unknown
) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  const shipment = await shipmentRepository.getShipmentForTenant(ctx, shipmentId);
  if (!shipment || shipment.supplierCompanyId !== ctx.companyId) {
    throw new NotFoundError("Sefer bulunamadı.");
  }
  const input = customsInputSchema.parse(rawInput);

  const existing = await prisma.customsDeclaration.findUnique({
    where: { shipmentId },
  });

  const idx = CUSTOMS_STATUS_SEQUENCE.indexOf(input.status);
  const now = new Date();
  const declaredAt = idx >= 1 ? (existing?.declaredAt ?? now) : null;
  const clearedAt = idx >= 3 ? (existing?.clearedAt ?? now) : null;

  const data = {
    direction: input.direction,
    status: input.status,
    declarationNumber: input.declarationNumber ?? null,
    customsOffice: input.customsOffice ?? null,
    line: input.line ?? null,
    notes: input.notes ?? null,
    declaredAt,
    clearedAt,
  };

  return prisma.customsDeclaration.upsert({
    where: { shipmentId },
    create: { shipmentId, createdByUserId: ctx.userId, ...data },
    update: data,
  });
}

/** Supplier-only: remove the customs declaration from a shipment. */
export async function deleteCustoms(ctx: TenantContext, shipmentId: string) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  const shipment = await shipmentRepository.getShipmentForTenant(ctx, shipmentId);
  if (!shipment || shipment.supplierCompanyId !== ctx.companyId) {
    throw new NotFoundError("Sefer bulunamadı.");
  }
  await prisma.customsDeclaration.deleteMany({ where: { shipmentId } });
}
