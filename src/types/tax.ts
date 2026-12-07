export type TaxStatus = "Pending" | "Unpaid" | "Approved" | "Overdue";

import type { CountryCode } from "./common";
export type { CountryCode };




export type SortOrder = "asc" | "desc";

export type TaxSortField = "buyer" | "batch" | "items" | "amount" | "deadline" | "status";

export interface TaxSortConfig {
  field: TaxSortField;
  order: SortOrder;
}


export interface BatchItemRef {
  batchCode: string;
  country: CountryCode;
  itemName: string;
  qty: number;
  isPhotocard: boolean;
  itemTax: number;
  rateTax?: number;
  weightGrams?: number;
}

export interface TaxInvoiceItem {
  id: string; // DB ID or code
  invoiceNumber?: string; // e.g. "TAX-2026-001"
  buyerName: string;
  buyerHandle: string;
  buyerPhone: string;
  buyerLineId: string;
  status: TaxStatus;
  batches: BatchItemRef[];
  totalItemsCount?: number;
  itemSummary?: string;
  totalAmount: number;
  penaltyAmount: number;
  daysLate?: number;
  penaltyWaived: boolean;
  penaltyWaiveReason?: string;
  deadline: string; // e.g. "25 Sep 2026"
  rawDeadline: string; // ISO date for late calculations
  maxCheckoutDate: string; // e.g. "24 Nov 2026" (H+60)
  rawMaxCheckoutDate?: string; // ISO date for editing maxCheckoutDate
  period: string; // "TAGIHAN TAX 2"
  periodMonth: string; // "September 2026"
  hasProof: boolean;
  proofImageUrl?: string;
  proofStatus:
    | "none"
    | "pending"
    | "verified_bca"
    | "verified_shopeepay"
    | "verified_seabank"
    | "verified_qris";
  paymentMethod?: string;
  bankName?: string;
  refNumber?: string;
  transferDate?: string;
  notes?: string;
}

export interface TaxStats {
  activePeriodName: string;
  activePeriodMonth: string;
  unpaidAmount: number;
  unpaidCount: number;
  pendingCount: number;
  paidAmount: number;
}

export interface AvailableReleaseBatch {
  id: string;
  batchCode: string;
  title: string;
  country: CountryCode;
  warehouse: string;
  arrivedDate: string;
  totalPcs: number;
  totalBuyers: number;
  pcCount: number;
  nonPcCount: number;
  estimatedTax: number;
}

export function formatReadableDateTime(dtStr: string): string {
  if (!dtStr) return "-";
  try {
    const d = new Date(dtStr);
    if (isNaN(d.getTime())) return dtStr;
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dtStr;
  }
}
