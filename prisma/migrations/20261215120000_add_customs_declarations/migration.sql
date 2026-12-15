-- Gümrük beyanname/takip kaydı: sefere 1-1 bağlı (deniz/hava, uluslararası).

CREATE TYPE "CustomsDirection" AS ENUM ('IMPORT', 'EXPORT');
CREATE TYPE "CustomsLine" AS ENUM ('RED', 'YELLOW', 'GREEN', 'BLUE');
CREATE TYPE "CustomsStatus" AS ENUM ('PREPARING', 'DECLARED', 'INSPECTION', 'CLEARED');

CREATE TABLE "customs_declarations" (
  "id" uuid NOT NULL,
  "shipment_id" uuid NOT NULL,
  "direction" "CustomsDirection" NOT NULL,
  "status" "CustomsStatus" NOT NULL DEFAULT 'PREPARING',
  "declaration_number" text,
  "customs_office" text,
  "line" "CustomsLine",
  "notes" text,
  "declared_at" timestamp(3),
  "cleared_at" timestamp(3),
  "created_by_user_id" uuid,
  "created_at" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" timestamp(3) NOT NULL,
  CONSTRAINT "customs_declarations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "customs_declarations_shipment_id_key" ON "customs_declarations"("shipment_id");

ALTER TABLE "customs_declarations"
  ADD CONSTRAINT "customs_declarations_shipment_id_fkey"
  FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
