import { z } from "zod";

import { InvoiceChargeType } from "@/generated/prisma/enums";

/**
 * Navlun dışı ek fatura kalemi (yakıt farkı, bekleme, sigorta, hamaliye vb.).
 * Tür zorunlu, açıklama opsiyonel; tutar sıfırdan büyük olmalı.
 */
export const invoiceLineItemSchema = z.object({
  chargeType: z.nativeEnum(InvoiceChargeType),
  description: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => (v ? v : undefined)),
  amount: z.coerce
    .number()
    .positive("Kalem tutarı sıfırdan büyük olmalı.")
    .max(1_000_000_000),
});

export type InvoiceLineItemInput = z.infer<typeof invoiceLineItemSchema>;

/**
 * Nakliyecinin bir müşteri için seçtiği tamamlanmış seferlerden fatura
 * oluşturma girdisi. Taban tutar sunucuda seferlerin agreedPrice toplamına ek
 * kalemlerin eklenmesiyle hesaplanır; istemci seferleri, ek kalemleri, KDV
 * oranını, vadeyi ve notu verir.
 */
export const createInvoiceInputSchema = z.object({
  customerCompanyId: z.uuid(),
  shipmentIds: z.array(z.uuid()).min(1, "En az bir sefer seçin.").max(100),
  lineItems: z.array(invoiceLineItemSchema).max(50).optional().default([]),
  vatRate: z.coerce.number().min(0).max(100).default(20),
  dueDate: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined)),
  notes: z.string().trim().max(2000).optional(),
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceInputSchema>;

/** Bir faturaya karşı tahsilat (kısmi/tam) kaydı girdisi. */
export const paymentInputSchema = z.object({
  amount: z.coerce.number().positive("Tutar sıfırdan büyük olmalı.").max(1_000_000_000),
  paidAt: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined)),
  note: z.string().trim().max(500).optional(),
});

export type PaymentInput = z.infer<typeof paymentInputSchema>;
