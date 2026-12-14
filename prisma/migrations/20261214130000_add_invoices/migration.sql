-- Faturalama: nakliyecinin müşteriye kestiği fatura (bir veya daha fazla
-- tamamlanmış seferi gruplar) ve seferin fatura bağı.

CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'SENT', 'PAID', 'CANCELLED');

CREATE TABLE "invoices" (
  "id" uuid NOT NULL,
  "number" SERIAL NOT NULL,
  "supplier_company_id" uuid NOT NULL,
  "customer_company_id" uuid NOT NULL,
  "status" "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
  "issue_date" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "due_date" timestamp(3),
  "vat_rate" decimal(5,2) NOT NULL DEFAULT 20,
  "base_amount" decimal(12,2) NOT NULL,
  "vat_amount" decimal(12,2) NOT NULL,
  "total_amount" decimal(12,2) NOT NULL,
  "notes" text,
  "sent_at" timestamp(3),
  "paid_at" timestamp(3),
  "cancelled_at" timestamp(3),
  "created_by_user_id" uuid,
  "created_at" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" timestamp(3) NOT NULL,
  CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "invoices_number_key" ON "invoices"("number");
CREATE INDEX "invoices_supplier_company_id_status_idx" ON "invoices"("supplier_company_id", "status");
CREATE INDEX "invoices_customer_company_id_status_idx" ON "invoices"("customer_company_id", "status");

ALTER TABLE "shipments" ADD COLUMN "invoice_id" uuid;
CREATE INDEX "shipments_invoice_id_idx" ON "shipments"("invoice_id");

ALTER TABLE "invoices"
  ADD CONSTRAINT "invoices_supplier_company_id_fkey"
  FOREIGN KEY ("supplier_company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invoices"
  ADD CONSTRAINT "invoices_customer_company_id_fkey"
  FOREIGN KEY ("customer_company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "shipments"
  ADD CONSTRAINT "shipments_invoice_id_fkey"
  FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;
