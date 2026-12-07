import type { CountryCode } from "./common";

export type AdminInvoiceStatus =
  | "UNPAID"
  | "AWAITING_VERIFICATION"
  | "PAID"
  | "OVERDUE";

export interface AdminInvoiceLineItem {
  itemName: string;
  qty: number;
  unitPrice: number;
  subtotal: number;
}

export interface AdminInvoiceItem {
  id: string;
  invoiceCode: string;
  batchId: string;
  batchCode: string;
  batchTitle: string;
  countryCode: CountryCode;
  buyerId: string;
  buyerName: string;
  buyerHandle: string;
  itemCount: number;
  items: AdminInvoiceLineItem[];
  amount: number;
  amountPaid: number;
  remainingAmount: number;
  penaltyAmount: number;
  daysLate: number;
  penaltyWaived: boolean;
  penaltyWaiveReason?: string | null;
  totalDue: number;
  deadlinePayment: string;
  status: AdminInvoiceStatus;
  source?: "BATCH" | "PO_ALBUM";
  createdAt: string;
}

export interface AdminInvoiceStats {
  totalInvoices: number;
  unpaidCount: number;
  awaitingVerificationCount: number;
  paidCount: number;
  overdueCount: number;
  totalOutstandingAmount: number;
  totalPenaltyAmount: number;
}

