import {
  getBatchStatsApi,
  getBatchesApi,
  getBatchFormOptionsApi,
  type BackendBatch,
} from "./batch.service";
import { getPaymentStatsApi } from "./payment.service";
import { getTrackingStatsApi } from "./tracking.service";
import { getTaxStatsApi } from "./tax.service";
import { getAdminInvoiceStatsApi } from "./invoice.service";
import { getBuyerApprovalStatsApi } from "./buyer-approval.service";
import type {
  DashboardMetricStats,
  RecentBatch,
  CountryDistribution,
  PaymentReviewStats,
  ExchangeRates,
  CountryCode,
  TeamActivityItem,
} from "@/types/dashboard";

const BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) ||
  "https://ceciz-backend.vercel.app";

export const EMPTY_METRIC_STATS: DashboardMetricStats = {
  activeBatches: 0,
  activeBatchesDiff: "0 aktif",
  pendingVerifications: 0,
  pendingVerificationsDiff: "+0 hari ini",
  overduePenaltyBuyers: 0,
  activeTrackingPackages: 0,
  arrivedWarehousePackages: 0,
  pendingTaxAmount: "Rp 0",
  pendingTaxInvoicesCount: 0,
  taxPeriodCutoff: "-",
  pendingBuyerApprovals: 0,
  approvedBuyersCount: 0,
};

export const EMPTY_PAYMENT_STATS: PaymentReviewStats = {
  pending: 0,
  approved: 0,
  rejected: 0,
  total: 0,
};

export const EMPTY_RATES: ExchangeRates = {
  yuan: "-",
  won: "-",
  baht: "-",
  yen: "-",
  checkedTime: "-",
};

export const EMPTY_COUNTRY_DISTRIBUTIONS: CountryDistribution[] = [
  { code: "CH", name: "China", count: 0, percentage: 0 },
  { code: "KR", name: "Korea", count: 0, percentage: 0 },
  { code: "JP", name: "Jepang", count: 0, percentage: 0 },
  { code: "TH", name: "Thailand", count: 0, percentage: 0 },
  { code: "INA", name: "Indonesia", count: 0, percentage: 0 },
];

function formatRelativeTimeId(dateVal?: unknown): string {
  if (!dateVal) return "";
  const d = new Date(String(dateVal));
  if (Number.isNaN(d.getTime())) return String(dateVal);
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 60) return "Baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} hari lalu`;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function resolveActivityIconType(
  raw: Record<string, unknown>,
): TeamActivityItem["iconType"] {
  const rawIcon = String(raw.iconType ?? raw.icon ?? "").toLowerCase();
  if (
    rawIcon === "check" ||
    rawIcon === "reject" ||
    rawIcon === "truck" ||
    rawIcon === "package" ||
    rawIcon === "receipt"
  ) {
    return rawIcon;
  }
  const hint =
    `${raw.type ?? ""} ${raw.category ?? ""} ${raw.eventType ?? ""} ${raw.title ?? ""} ${raw.action ?? ""} ${raw.message ?? ""}`.toLowerCase();
  if (
    hint.includes("ditolak") ||
    hint.includes("reject") ||
    hint.includes("tolak") ||
    hint.includes("gagal")
  ) {
    return "reject";
  }
  if (
    hint.includes("track") ||
    hint.includes("ship") ||
    hint.includes("otw") ||
    hint.includes("wh") ||
    hint.includes("kirim")
  ) {
    return "truck";
  }
  if (
    hint.includes("tax") ||
    hint.includes("pajak") ||
    hint.includes("invoice") ||
    hint.includes("tagihan")
  ) {
    return "receipt";
  }
  if (
    hint.includes("pay") ||
    hint.includes("bayar") ||
    hint.includes("bukti") ||
    hint.includes("verif") ||
    hint.includes("approve")
  ) {
    return "check";
  }
  return "package";
}

/**
 * GET /api/v1/admin/dashboard/activities
 */
export async function getDashboardActivitiesApi(
  limit = 10,
): Promise<TeamActivityItem[]> {
  const url = new URL(`${BASE_URL}/api/v1/admin/dashboard/activities`);
  url.searchParams.set("limit", String(limit));

  const res = await fetch(url.toString(), {
    method: "GET",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const json = await res.json();
  const rawList: Array<Record<string, unknown>> = Array.isArray(json?.data)
    ? json.data
    : Array.isArray(json?.data?.items)
      ? json.data.items
      : Array.isArray(json?.activities)
        ? json.activities
        : Array.isArray(json)
          ? json
          : [];

  return rawList.map((raw, idx) => {
    const title = String(
      raw.title ?? raw.action ?? raw.message ?? "Aktivitas tim",
    );
    const directSubtitle = raw.subtitle ? String(raw.subtitle).trim() : "";
    const actor = String(
      raw.actorName ??
        raw.actor ??
        raw.userName ??
        raw.buyerName ??
        raw.description ??
        "",
    ).trim();
    const relTime =
      raw.timeAgo && String(raw.timeAgo).trim()
        ? String(raw.timeAgo).trim()
        : formatRelativeTimeId(raw.createdAt ?? raw.timestamp ?? raw.updatedAt);

    const subtitle =
      directSubtitle ||
      [actor, relTime].filter(Boolean).join(" · ") ||
      "Baru saja";

    return {
      id: String(raw.id ?? raw.referenceId ?? `act-${idx}`),
      title,
      subtitle,
      iconType: resolveActivityIconType(raw),
    };
  });
}

const COUNTRY_NAMES: Record<string, string> = {
  CH: "China",
  KR: "Korea",
  JP: "Jepang",
  TH: "Thailand",
  INA: "Indonesia",
};

export interface DashboardFetchOptions {
  isOwner?: boolean;
  canAccessBuyerApprovals?: boolean;
}

export interface DashboardDataResult {
  metricStats: DashboardMetricStats;
  recentBatches: RecentBatch[];
  countryDistributions: CountryDistribution[];
  paymentStats: PaymentReviewStats;
  rates: ExchangeRates;
  teamActivities: TeamActivityItem[];
  totalBatchesMonth: number;
  periodLabel: string;
  isLiveBackend: boolean;
  errors: string[];
}

/**
 * Mengambil seluruh data Dashboard secara RBAC-safe (hanya memanggil endpoint yang diizinkan role)
 * Tanpa fallback ke data mock palsu.
 */
export async function fetchDashboardDataApi(
  options: DashboardFetchOptions = {},
): Promise<DashboardDataResult> {
  const { isOwner = true, canAccessBuyerApprovals = true } = options;
  const errors: string[] = [];
  let isLiveBackend = false;

  const [
    batchStatsRes,
    paymentStatsRes,
    trackingStatsRes,
    batchesListRes,
    formOptionsRes,
    taxStatsRes,
    activitiesRes,
    invoiceStatsRes,
    buyerApprovalStatsRes,
  ] = await Promise.allSettled([
    getBatchStatsApi(),
    isOwner ? getPaymentStatsApi() : Promise.resolve(null),
    getTrackingStatsApi(),
    getBatchesApi(),
    getBatchFormOptionsApi(),
    isOwner ? getTaxStatsApi() : Promise.resolve(null),
    getDashboardActivitiesApi(6),
    isOwner ? getAdminInvoiceStatsApi() : Promise.resolve(null),
    isOwner || canAccessBuyerApprovals
      ? getBuyerApprovalStatsApi()
      : Promise.resolve(null),
  ]);

  // 1. Batch Stats
  let activeBatches = 0;
  let activeBatchesDiff = "0 aktif";
  if (batchStatsRes.status === "fulfilled") {
    isLiveBackend = true;
    activeBatches = batchStatsRes.value.activeBatches ?? 0;
    activeBatchesDiff = `${activeBatches} aktif`;
  } else {
    errors.push(`Statistik Batch: ${batchStatsRes.reason?.message || "Gagal"}`);
  }

  // 2. Payment Stats (Owner only)
  let pendingVerifications = 0;
  let pendingVerificationsDiff = "+0 hari ini";
  let paymentStats: PaymentReviewStats = { ...EMPTY_PAYMENT_STATS };

  if (isOwner) {
    if (paymentStatsRes.status === "fulfilled" && paymentStatsRes.value) {
      isLiveBackend = true;
      const pStats = paymentStatsRes.value;
      const waiting = pStats.menungguVerifikasi?.count ?? 0;
      const waitingToday = pStats.menungguVerifikasi?.diunggahHariIni ?? 0;
      const approvedToday = pStats.disetujuiHariIni?.count ?? 0;
      const rejectedToday = pStats.ditolakHariIni?.count ?? 0;

      pendingVerifications = waiting;
      pendingVerificationsDiff = `+${waitingToday} hari ini`;
      paymentStats = {
        pending: waiting,
        approved: approvedToday,
        rejected: rejectedToday,
        total: waiting + approvedToday + rejectedToday,
      };
    } else if (paymentStatsRes.status === "rejected") {
      errors.push(
        `Statistik Pembayaran: ${paymentStatsRes.reason?.message || "Gagal"}`,
      );
    }
  }

  // 3. Tracking Stats
  let activeTrackingPackages = 0;
  let arrivedWarehousePackages = 0;
  if (trackingStatsRes.status === "fulfilled") {
    isLiveBackend = true;
    const tStats = trackingStatsRes.value;
    activeTrackingPackages =
      tStats.totalPaketBerjalan ?? tStats.activePackages ?? 0;
    arrivedWarehousePackages =
      tStats.tibaDiWarehouseId ?? tStats.arrivedWhIna ?? 0;
  } else {
    errors.push(
      `Statistik Tracking: ${trackingStatsRes.reason?.message || "Gagal"}`,
    );
  }

  // 4. Batches List (Recent Batches & Country Distribution)
  let recentBatches: RecentBatch[] = [];
  let countryDistributions: CountryDistribution[] =
    EMPTY_COUNTRY_DISTRIBUTIONS.map((c) => ({ ...c }));
  let totalBatchesAll = 0;
  let periodLabel = "Total · 0 batch";

  if (
    batchesListRes.status === "fulfilled" &&
    Array.isArray(batchesListRes.value)
  ) {
    isLiveBackend = true;
    const allBatches: BackendBatch[] = batchesListRes.value;
    totalBatchesAll = allBatches.length;
    periodLabel = `Total · ${totalBatchesAll} batch`;

    if (allBatches.length > 0) {
      const sortedBatches = [...allBatches].sort((a, b) => {
        const timeA = new Date(a.batchDate || a.createdAt).getTime();
        const timeB = new Date(b.batchDate || b.createdAt).getTime();
        return timeB - timeA;
      });

      recentBatches = sortedBatches.slice(0, 5).map((b) => {
        const cCode = (b.countryCode as CountryCode) || "CH";
        const dateStr = b.batchDate
          ? new Date(b.batchDate).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "short",
            })
          : "-";

        const buyerCount = Array.isArray(b.items)
          ? new Set(b.items.map((i) => i.buyerId)).size
          : (b._count?.items ?? 0);

        const totalNominal = b.hargaTotal
          ? Number(b.hargaTotal)
          : Array.isArray(b.items)
            ? b.items.reduce(
                (sum, it) =>
                  sum +
                  (Number(it.hargaJualPerBuyer || it.hargaPerBuyer) || 0),
                0,
              )
            : 0;

        const mappedStatus: RecentBatch["status"] =
          b.status === "OPEN"
            ? "Open"
            : b.status === "ARCHIVED"
              ? "Archived"
              : "Closed";

        return {
          id: b.id,
          batchNumber: `${b.countryCode}-${String(b.batchNumber).padStart(3, "0")}`,
          countryCode: cCode,
          countryName: COUNTRY_NAMES[b.countryCode] || b.countryCode,
          date: dateStr,
          buyerCount,
          totalAmount: `Rp ${Math.round(totalNominal).toLocaleString("id-ID")}`,
          status: mappedStatus,
        };
      });

      const countryCounts: Record<CountryCode, number> = {
        CH: 0,
        KR: 0,
        JP: 0,
        TH: 0,
        INA: 0,
      };
      for (const b of allBatches) {
        const code = b.countryCode as CountryCode;
        if (code in countryCounts) {
          countryCounts[code]++;
        }
      }

      countryDistributions = (
        ["CH", "KR", "JP", "TH", "INA"] as CountryCode[]
      ).map((code) => {
        const count = countryCounts[code] || 0;
        const percentage =
          allBatches.length > 0
            ? Math.round((count / allBatches.length) * 100)
            : 0;
        return {
          code,
          name: COUNTRY_NAMES[code] || code,
          count,
          percentage,
        };
      });
    }
  } else if (batchesListRes.status === "rejected") {
    errors.push(`Daftar Batch: ${batchesListRes.reason?.message || "Gagal"}`);
  }

  // 5. Kurs Valas Live dari Settings Backend
  let rates: ExchangeRates = { ...EMPTY_RATES };
  if (
    formOptionsRes.status === "fulfilled" &&
    formOptionsRes.value?.settings?.dailyRate
  ) {
    isLiveBackend = true;
    const dRate = formOptionsRes.value.settings.dailyRate as Record<
      string,
      number | undefined
    >;
    const yuanVal = Number(dRate.CH ?? dRate.yuan ?? 0);
    const wonVal = Number(dRate.KR ?? dRate.won ?? 0);
    const bahtVal = Number(dRate.TH ?? dRate.baht ?? 0);
    const yenVal = Number(dRate.JP ?? dRate.yen ?? 0);
    rates = {
      yuan: yuanVal > 0 ? yuanVal.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "-",
      won: wonVal > 0 ? wonVal.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "-",
      baht: bahtVal > 0 ? bahtVal.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "-",
      yen: yenVal > 0 ? yenVal.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "-",
      checkedTime: "Hari ini (Live)",
    };
  } else if (formOptionsRes.status === "rejected") {
    errors.push(`Kurs Harian: ${formOptionsRes.reason?.message || "Gagal"}`);
  }

  // 6. Tax Stats (Owner only)
  let pendingTaxAmount = "Rp 0";
  let pendingTaxInvoicesCount = 0;
  let taxPeriodCutoff = "-";
  if (isOwner) {
    if (taxStatsRes.status === "fulfilled" && taxStatsRes.value) {
      isLiveBackend = true;
      const tx = taxStatsRes.value;
      pendingTaxAmount = `Rp ${new Intl.NumberFormat("id-ID", {
        maximumFractionDigits: 0,
      }).format(tx.unpaidAmount)}`;
      pendingTaxInvoicesCount = tx.unpaidCount;
      taxPeriodCutoff = tx.activePeriodMonth || tx.activePeriodName || "-";
    } else if (taxStatsRes.status === "rejected") {
      errors.push(`Statistik Tax: ${taxStatsRes.reason?.message || "Gagal"}`);
    }
  }

  // 7. Team Activities
  let teamActivities: TeamActivityItem[] = [];
  if (activitiesRes.status === "fulfilled") {
    isLiveBackend = true;
    teamActivities = activitiesRes.value;
  } else {
    errors.push(
      `Aktivitas Tim: ${activitiesRes.reason?.message || "Gagal"}`,
    );
  }

  // 8. Overdue Invoices (Owner only)
  let overduePenaltyBuyers = 0;
  if (isOwner) {
    if (invoiceStatsRes.status === "fulfilled" && invoiceStatsRes.value) {
      isLiveBackend = true;
      overduePenaltyBuyers = invoiceStatsRes.value.overdueCount;
    } else if (invoiceStatsRes.status === "rejected") {
      errors.push(
        `Statistik Tagihan: ${invoiceStatsRes.reason?.message || "Gagal"}`,
      );
    }
  }

  // 9. Buyer Approvals Stats (Owner & permitted Staff)
  let pendingBuyerApprovals = 0;
  let approvedBuyersCount = 0;
  if (
    buyerApprovalStatsRes.status === "fulfilled" &&
    buyerApprovalStatsRes.value
  ) {
    isLiveBackend = true;
    pendingBuyerApprovals = buyerApprovalStatsRes.value.pendingCount ?? 0;
    approvedBuyersCount = buyerApprovalStatsRes.value.approvedCount ?? 0;
  } else if (buyerApprovalStatsRes.status === "rejected") {
    errors.push(
      `Persetujuan Buyer: ${buyerApprovalStatsRes.reason?.message || "Gagal"}`,
    );
  }

  if (!isLiveBackend && errors.length > 0) {
    throw new Error(
      `Gagal terhubung ke server backend (${errors[0]}). Silakan coba lagi.`,
    );
  }

  return {
    metricStats: {
      activeBatches,
      activeBatchesDiff,
      pendingVerifications,
      pendingVerificationsDiff,
      overduePenaltyBuyers,
      activeTrackingPackages,
      arrivedWarehousePackages,
      pendingTaxAmount,
      pendingTaxInvoicesCount,
      taxPeriodCutoff,
      pendingBuyerApprovals,
      approvedBuyersCount,
    },
    recentBatches,
    countryDistributions,
    paymentStats,
    rates,
    teamActivities,
    totalBatchesMonth: totalBatchesAll,
    periodLabel,
    isLiveBackend,
    errors,
  };
}
