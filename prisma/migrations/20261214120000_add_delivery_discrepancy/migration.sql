-- Teslimde fark/hasar notu (SAP TM freight order discrepancy): the receiver
-- (customer or supplier) records a free-text discrepancy on a delivered or
-- completed shipment. A present note means a discrepancy was reported.

ALTER TABLE "shipments"
  ADD COLUMN "delivery_discrepancy_note" text,
  ADD COLUMN "delivery_discrepancy_at" timestamp(3),
  ADD COLUMN "delivery_discrepancy_by_user_id" uuid;
