import { z } from "zod";

/**
 * Nakliyecinin bir müşteri için seçtiği tamamlanmış seferlerden fatura
 * oluşturma girdisi. Tutarlar sunucuda seferlerin agreedPrice'ından
 * hesaplanır; istemci yalnızca hangi seferler, KDV oranı, vade ve notu verir.
 */
export const createInvoiceInputSchema = z.object({
  customerCompanyId: z.uuid(),
  shipmentIds: z.array(z.uuid()).min(1, "En az bir sefer seçin.").max(100),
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
