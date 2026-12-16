import {
  CompanyType,
  ContractPricingMethod,
  CustomsDirection,
  CustomsLine,
  CustomsStatus,
  DemoRequestStatus,
  DockReservationStatus,
  DockReservationType,
  DriverDeactivationReason,
  DriverStatus,
  InvitationRole,
  InvitationStatus,
  InvoiceChargeType,
  InvoiceStatus,
  PaymentStatus,
  ShipmentBidStatus,
  ShipmentStatus,
  SignupRequestStatus,
  VehicleBedType,
  VehicleStatus,
  VehicleType,
} from "@/generated/prisma/enums";

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  [PaymentStatus.PENDING]: "Ödeme Bekliyor",
  [PaymentStatus.PAID]: "Ödendi",
};

export const paymentStatusBadgeVariant: Record<
  PaymentStatus,
  "default" | "secondary" | "outline" | "destructive" | "success" | "warning"
> = {
  [PaymentStatus.PENDING]: "warning",
  [PaymentStatus.PAID]: "success",
};

/** P2: a supplier's own view of their bid outcomes on the marketplace. */
export const shipmentBidStatusLabels: Record<ShipmentBidStatus, string> = {
  [ShipmentBidStatus.PENDING]: "Bekliyor",
  [ShipmentBidStatus.ACCEPTED]: "Kazandınız",
  [ShipmentBidStatus.REJECTED]: "Kaybettiniz",
  [ShipmentBidStatus.WITHDRAWN]: "Geri Çekildi",
};

export const shipmentBidStatusBadgeVariant: Record<
  ShipmentBidStatus,
  "default" | "secondary" | "outline" | "destructive" | "success" | "warning"
> = {
  [ShipmentBidStatus.PENDING]: "warning",
  [ShipmentBidStatus.ACCEPTED]: "success",
  [ShipmentBidStatus.REJECTED]: "destructive",
  [ShipmentBidStatus.WITHDRAWN]: "secondary",
};

export const invoiceStatusLabels: Record<InvoiceStatus, string> = {
  [InvoiceStatus.DRAFT]: "Taslak",
  [InvoiceStatus.SENT]: "Gönderildi",
  [InvoiceStatus.PARTIAL]: "Kısmen Ödendi",
  [InvoiceStatus.PAID]: "Ödendi",
  [InvoiceStatus.CANCELLED]: "İptal Edildi",
};

export const invoiceStatusBadgeVariant: Record<
  InvoiceStatus,
  "default" | "secondary" | "outline" | "destructive" | "success" | "warning"
> = {
  [InvoiceStatus.DRAFT]: "secondary",
  [InvoiceStatus.SENT]: "warning",
  [InvoiceStatus.PARTIAL]: "default",
  [InvoiceStatus.PAID]: "success",
  [InvoiceStatus.CANCELLED]: "destructive",
};

export const invoiceChargeTypeLabels: Record<InvoiceChargeType, string> = {
  [InvoiceChargeType.FREIGHT]: "Navlun",
  [InvoiceChargeType.FUEL]: "Yakıt Farkı",
  [InvoiceChargeType.WAITING]: "Bekleme / Ardiye",
  [InvoiceChargeType.INSURANCE]: "Sigorta",
  [InvoiceChargeType.HANDLING]: "Hamaliye",
  [InvoiceChargeType.OTHER]: "Diğer",
};

export const customsStatusLabels: Record<CustomsStatus, string> = {
  [CustomsStatus.PREPARING]: "Hazırlık",
  [CustomsStatus.DECLARED]: "Beyan Verildi",
  [CustomsStatus.INSPECTION]: "Kontrol / Muayene",
  [CustomsStatus.CLEARED]: "Serbest Bırakıldı",
};

export const customsStatusBadgeVariant: Record<
  CustomsStatus,
  "default" | "secondary" | "outline" | "destructive" | "success" | "warning"
> = {
  [CustomsStatus.PREPARING]: "secondary",
  [CustomsStatus.DECLARED]: "default",
  [CustomsStatus.INSPECTION]: "warning",
  [CustomsStatus.CLEARED]: "success",
};

export const customsDirectionLabels: Record<CustomsDirection, string> = {
  [CustomsDirection.IMPORT]: "İthalat",
  [CustomsDirection.EXPORT]: "İhracat",
};

export const customsLineLabels: Record<CustomsLine, string> = {
  [CustomsLine.RED]: "Kırmızı Hat",
  [CustomsLine.YELLOW]: "Sarı Hat",
  [CustomsLine.GREEN]: "Yeşil Hat",
  [CustomsLine.BLUE]: "Mavi Hat",
};

export const vehicleTypeLabels: Record<VehicleType, string> = {
  [VehicleType.TIR]: "Tır",
  [VehicleType.KAMYON]: "Kamyon",
  [VehicleType.KAMYONET]: "Kamyonet",
  [VehicleType.PANELVAN]: "Panelvan",
};

export const vehicleBedTypeLabels: Record<VehicleBedType, string> = {
  [VehicleBedType.ACIK_KASA]: "Açık Kasa",
  [VehicleBedType.KAPALI_KASA]: "Kapalı Kasa",
  [VehicleBedType.TENTELI]: "Tenteli",
  [VehicleBedType.FRIGORIFIK]: "Frigorifik",
  [VehicleBedType.KONTEYNER]: "Konteyner",
  [VehicleBedType.LOWBED]: "Lowbed",
};

export const vehicleStatusLabels: Record<VehicleStatus, string> = {
  [VehicleStatus.AVAILABLE]: "Müsait",
  [VehicleStatus.ASSIGNED]: "Atandı",
  [VehicleStatus.HEADING_TO_PICKUP]: "Yüklemeye Gidiyor",
  [VehicleStatus.LOADING]: "Yüklemede",
  [VehicleStatus.EN_ROUTE]: "Yolda",
  [VehicleStatus.AT_DELIVERY_POINT]: "Teslimat Noktasında",
  [VehicleStatus.MAINTENANCE]: "Bakımda",
};

export const driverStatusLabels: Record<DriverStatus, string> = {
  [DriverStatus.AVAILABLE]: "Müsait",
  [DriverStatus.ON_TRIP]: "Seferde",
  // The date-range "İzinli" is a separate, derived state (see
  // src/lib/driver-status.ts); the stored OFF_DUTY is the manual "not on duty".
  [DriverStatus.OFF_DUTY]: "Görevde Değil",
};

export const driverDeactivationReasonLabels: Record<
  DriverDeactivationReason,
  string
> = {
  [DriverDeactivationReason.LEFT_JOB]: "İşten Ayrıldı",
  [DriverDeactivationReason.DISCIPLINE]: "Disiplin",
  [DriverDeactivationReason.HEALTH]: "Sağlık",
  [DriverDeactivationReason.MISSING_DOCUMENTS]: "Belge Eksik",
  [DriverDeactivationReason.OTHER]: "Diğer",
};

export const shipmentStatusLabels: Record<ShipmentStatus, string> = {
  [ShipmentStatus.PENDING]: "Atama Bekliyor",
  [ShipmentStatus.ASSIGNED]: "Atandı",
  [ShipmentStatus.HEADING_TO_PICKUP]: "Yüklemeye Gidiyor",
  [ShipmentStatus.LOADING]: "Yüklemede",
  [ShipmentStatus.AT_PICKUP_GATE]: "Yüklemeye Hazır",
  [ShipmentStatus.EN_ROUTE]: "Yolda",
  [ShipmentStatus.AT_DELIVERY_POINT]: "Teslimat Noktasında",
  [ShipmentStatus.COMPLETED]: "Tamamlandı",
  [ShipmentStatus.CANCELLED]: "İptal Edildi",
};

/**
 * Customer-facing override: HEADING_TO_PICKUP reads "Gidiyor" (leaving) from
 * the supplier's own perspective — used as-is for their action button and
 * status badges — but the same vehicle is "Geliyor" (arriving) from the
 * customer's side. Every other status reads identically for both roles.
 */
export const customerShipmentStatusLabels: Record<ShipmentStatus, string> = {
  ...shipmentStatusLabels,
  [ShipmentStatus.HEADING_TO_PICKUP]: "Yüklemeye Geliyor",
};

/**
 * The driver's own action-button text, keyed by the shipment's CURRENT
 * status — deliberately worded as first-person actions ("Vardım", "Aldım")
 * rather than the passive/state-describing shipmentStatusLabels, matching
 * DRIVER_NEXT_TARGET_STATUS in shipment-transitions.ts.
 */
export const driverNextStepLabels: Partial<Record<ShipmentStatus, string>> = {
  [ShipmentStatus.HEADING_TO_PICKUP]: "Yükleme Noktasına Vardım",
  [ShipmentStatus.LOADING]: "Depo Kapısına Vardım",
  [ShipmentStatus.AT_PICKUP_GATE]: "Malı Teslim Aldım, Yola Çıkıyorum",
  [ShipmentStatus.EN_ROUTE]: "Teslimat Noktasına Vardım",
  [ShipmentStatus.AT_DELIVERY_POINT]: "Malı Teslim Ettim",
};

export const contractPricingMethodLabels: Record<ContractPricingMethod, string> = {
  [ContractPricingMethod.LANE_FIXED]: "Hat Bazlı Sabit (il/ilçe)",
  [ContractPricingMethod.PER_KM]: "Km Başına (TL/km)",
  [ContractPricingMethod.PER_TON]: "Ton Başına (TL/ton)",
};

export const companyTypeLabels: Record<CompanyType, string> = {
  [CompanyType.SUPPLIER]: "Tedarikçi",
  [CompanyType.CUSTOMER]: "Müşteri",
};

export const dockReservationTypeLabels: Record<DockReservationType, string> = {
  [DockReservationType.LOADING]: "Yükleme",
  [DockReservationType.UNLOADING]: "Boşaltma",
};

export const dockReservationStatusLabels: Record<DockReservationStatus, string> = {
  [DockReservationStatus.REQUESTED]: "Şoför Talebi",
  [DockReservationStatus.CREATED]: "Oluşturuldu",
  [DockReservationStatus.VEHICLE_ARRIVED]: "Araç Geldi",
  [DockReservationStatus.COMPLETED]: "Tamamlandı",
  [DockReservationStatus.CANCELLED]: "İptal Edildi",
};

export const dockReservationStatusBadgeVariant: Record<
  DockReservationStatus,
  "default" | "secondary" | "outline" | "destructive" | "success" | "warning"
> = {
  [DockReservationStatus.REQUESTED]: "warning",
  [DockReservationStatus.CREATED]: "default",
  [DockReservationStatus.VEHICLE_ARRIVED]: "warning",
  [DockReservationStatus.COMPLETED]: "success",
  [DockReservationStatus.CANCELLED]: "destructive",
};

export const invitationRoleLabels: Record<InvitationRole, string> = {
  [InvitationRole.SUPPLIER_COMPANY]: "Tedarikçi",
  [InvitationRole.CUSTOMER_COMPANY]: "Müşteri",
};

export const invitationStatusLabels: Record<InvitationStatus, string> = {
  [InvitationStatus.PENDING]: "Bekliyor",
  [InvitationStatus.ACCEPTED]: "Kabul Edildi",
  [InvitationStatus.REVOKED]: "İptal Edildi",
};

export const invitationStatusBadgeVariant: Record<
  InvitationStatus,
  "default" | "secondary" | "outline" | "destructive" | "success" | "warning"
> = {
  [InvitationStatus.PENDING]: "warning",
  [InvitationStatus.ACCEPTED]: "success",
  [InvitationStatus.REVOKED]: "destructive",
};

export const signupRequestStatusLabels: Record<SignupRequestStatus, string> = {
  [SignupRequestStatus.PENDING]: "Bekliyor",
  [SignupRequestStatus.APPROVED]: "Onaylandı",
  [SignupRequestStatus.REJECTED]: "Reddedildi",
};

export const signupRequestStatusBadgeVariant: Record<
  SignupRequestStatus,
  "default" | "secondary" | "outline" | "destructive" | "success" | "warning"
> = {
  [SignupRequestStatus.PENDING]: "warning",
  [SignupRequestStatus.APPROVED]: "success",
  [SignupRequestStatus.REJECTED]: "destructive",
};

export const demoRequestStatusLabels: Record<DemoRequestStatus, string> = {
  [DemoRequestStatus.NEW]: "Yeni",
  [DemoRequestStatus.CONTACTED]: "İletişime Geçildi",
};

export const demoRequestStatusBadgeVariant: Record<
  DemoRequestStatus,
  "default" | "secondary" | "outline" | "destructive" | "success" | "warning"
> = {
  [DemoRequestStatus.NEW]: "warning",
  [DemoRequestStatus.CONTACTED]: "success",
};

/** Badge color variant per status, shared by vehicle/driver/shipment status chips. */
export const statusBadgeVariant: Record<
  VehicleStatus | DriverStatus | ShipmentStatus,
  "default" | "secondary" | "outline" | "destructive" | "success" | "warning"
> = {
  AVAILABLE: "success",
  ASSIGNED: "default",
  HEADING_TO_PICKUP: "default",
  LOADING: "warning",
  AT_PICKUP_GATE: "warning",
  EN_ROUTE: "default",
  AT_DELIVERY_POINT: "warning",
  MAINTENANCE: "secondary",
  ON_TRIP: "default",
  OFF_DUTY: "secondary",
  PENDING: "secondary",
  COMPLETED: "success",
  CANCELLED: "destructive",
};
