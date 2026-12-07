export type PaymentMethodType = "BCA" | "QRIS" | "SeaBank" | "ShopeePay";

export type PoTrackingStatus =
  | "PO"
  | "ON_SELLER_HAND"
  | "ARRIVED_WH_LUAR"
  | "OTW_INA"
  | "ARRIVED_WH_INA"
  | "BISA_DI_CO"
  | "DONE";

export const PO_TRACKING_STATUS_LIST: PoTrackingStatus[] = [
  "PO",
  "ON_SELLER_HAND",
  "ARRIVED_WH_LUAR",
  "OTW_INA",
  "ARRIVED_WH_INA",
  "BISA_DI_CO",
  "DONE",
];

export const PO_TRACKING_LABELS: Record<PoTrackingStatus, string> = {
  PO: "PO",
  ON_SELLER_HAND: "On Seller Hand",
  ARRIVED_WH_LUAR: "Arrived WH Luar",
  OTW_INA: "OTW INA",
  ARRIVED_WH_INA: "Arrived WH INA",
  BISA_DI_CO: "Bisa di CO",
  DONE: "Done",
};

export interface PoAlbumOrder {
  id: string;
  batch: string;
  buyerId?: string;
  buyer: string;
  buyerName?: string;
  album: string;
  member: string;
  qty: number;
  harga: number;
  dp: number;
  dpDone: boolean;
  dpMethod: PaymentMethodType;
  fp: number;
  fpDone: boolean;
  fpMethod: PaymentMethodType;
  trackingStatus: PoTrackingStatus;
  note: string;
  createdAt?: string;
}

export interface PoAlbumDraft {
  key: number;
  member: string;
  qty: string;
  price: string;
  buyerId: string;
  buyer: string;
  dp: string;
  dpMethod: PaymentMethodType;
  dpDone: boolean;
  fp: string;
  fpMethod: PaymentMethodType;
  fpDone: boolean;
  note: string;
}

export interface PoAlbumStats {
  totalOrders: number;
  waitingFp: number;
  readyToCo: number;
  totalCollected: number;
}
