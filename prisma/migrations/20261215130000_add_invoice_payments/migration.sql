-- Kısmi tahsilat: faturaya karşı (kısmi/tam) tahsilat kayıtları + PARTIAL durumu.

ALTER TYPE "InvoiceStatus" ADD VALUE IF NOT EXISTS 'PARTIAL' AFTER 'SENT';

CREATE TABLE "invoice_payments" (
  "id" uuid NOT NULL,
  "invoice_id" uuid NOT NULL,
  "amount" decimal(12,2) NOT NULL,
  "paid_at" timestamp(3) NOT NULL,
  "note" text,
  "created_by_user_id" uuid,
  "created_at" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "invoice_payments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "invoice_payments_invoice_id_idx" ON "invoice_payments"("invoice_id");

ALTER TABLE "invoice_payments"
  ADD CONSTRAINT "invoice_payments_invoice_id_fkey"
  FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
