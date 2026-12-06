import type { FeeRekapTier } from "@/lib/calculations/fee-rekap";
export type { FeeRekapTier };

export interface BuyerCheckoutLinks {
  googleFormUrl: string;
  shopeeCheckoutUrl: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  isGoogleFormOpen: boolean;
  isShopeeOpen: boolean;
}

export interface FeeNyelemSettings {
  defaultFeePerPc: number;
}

export interface DailyRatesSettings {
  yuan: number;
  won: number;
  baht: number;
  yen: number;
}

export interface FeeRekapSettings {
  tiers: FeeRekapTier[];
}

export interface PenaltyRulesSettings {
  amountPerDay: number;
  batchDeadlineDays: number;
  taxDeadlineDays: number;
}

export interface TaxRateSettings {
  chPcTax: number;
  krPcTax: number;
  thPcTax: number;
  jpPcTax: number;
  nonPcPerGram: number;
}

export interface StorageSettings {
  maxDurationDays: number;
}

export interface CsContactSettings {
  csContact: string;
}

export interface AppSettings {
  checkoutLinks: BuyerCheckoutLinks;
  feeNyelem: FeeNyelemSettings;
  dailyRates: DailyRatesSettings;
  feeRekap: FeeRekapSettings;
  penaltyRules: PenaltyRulesSettings;
  taxRate: TaxRateSettings;
  storage: StorageSettings;
  csContact: CsContactSettings;
}

