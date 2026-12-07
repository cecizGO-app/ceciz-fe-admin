import type { AppSettings } from "@/types/settings";
import { DEFAULT_PRD_FEE_REKAP_TIERS } from "@/lib/calculations/fee-rekap";

export const DEFAULT_SETTINGS: AppSettings = {
  checkoutLinks: {
    googleFormUrl: "",
    shopeeCheckoutUrl: "",
    startDate: "",
    endDate: "",
    isGoogleFormOpen: false,
    isShopeeOpen: false,
  },
  feeNyelem: {
    defaultFeePerPc: 2000,
  },
  dailyRates: {
    yuan: 2250,
    won: 11.8,
    baht: 450,
    yen: 108,
  },
  feeRekap: {
    tiers: DEFAULT_PRD_FEE_REKAP_TIERS.map((t) => ({ ...t })),
  },
  penaltyRules: {
    amountPerDay: 2000,
    batchDeadlineHours: 24,
    taxDeadlineHours: 72,
  },
  taxRate: {
    chThJpPcTax: 7000,
    krPcTax: 6000,
    nonPcPerGram: null,
  },
  storage: {
    maxDurationDays: 60,
  },
};
