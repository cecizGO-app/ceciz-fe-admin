import { useState, useEffect, useCallback } from "react";
import {
  fetchDashboardDataApi,
  EMPTY_METRIC_STATS,
  EMPTY_PAYMENT_STATS,
  EMPTY_RATES,
  EMPTY_COUNTRY_DISTRIBUTIONS,
  type DashboardDataResult,
  type DashboardFetchOptions,
} from "@/services/dashboard.service";
import type {
  DashboardMetricStats,
  RecentBatch,
  CountryDistribution,
  PaymentReviewStats,
  ExchangeRates,
  TeamActivityItem,
} from "@/types/dashboard";
import { useNotificationStore } from "@/stores/useNotificationStore";
import { settingsService } from "@/services/settings.service";

function parseRateInput(raw: string, fallback: number): number {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.includes(",")) {
    const n = Number(trimmed.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(trimmed)) {
    const n = Number(trimmed.replace(/\./g, ""));
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function useDashboard(options: DashboardFetchOptions = {}) {
  const { isOwner = true, canAccessBuyerApprovals = true } = options;

  const [metricStats, setMetricStats] =
    useState<DashboardMetricStats>(EMPTY_METRIC_STATS);
  const [recentBatches, setRecentBatches] = useState<RecentBatch[]>([]);
  const [countryDistributions, setCountryDistributions] = useState<
    CountryDistribution[]
  >(EMPTY_COUNTRY_DISTRIBUTIONS);
  const [paymentStats, setPaymentStats] =
    useState<PaymentReviewStats>(EMPTY_PAYMENT_STATS);
  const [rates, setRates] = useState<ExchangeRates>(EMPTY_RATES);
  const [teamActivities, setTeamActivities] = useState<TeamActivityItem[]>([]);
  const [totalBatchesMonth, setTotalBatchesMonth] = useState<number>(0);
  const [periodLabel, setPeriodLabel] = useState<string>("Total · 0 batch");

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isLiveBackend, setIsLiveBackend] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<string>("Memuat...");
  const [error, setError] = useState<string | null>(null);

  const loadDashboardData = useCallback(
    async (isInitial = false): Promise<boolean> => {
      try {
        if (isInitial) setIsLoading(true);
        else setIsSyncing(true);
        setError(null);

        const result: DashboardDataResult = await fetchDashboardDataApi({
          isOwner,
          canAccessBuyerApprovals,
        });

        setMetricStats(result.metricStats);
        setRecentBatches(result.recentBatches);
        setCountryDistributions(result.countryDistributions);
        setPaymentStats(result.paymentStats);
        setRates(result.rates);
        setTeamActivities(result.teamActivities);
        setTotalBatchesMonth(result.totalBatchesMonth);
        setPeriodLabel(result.periodLabel);
        setIsLiveBackend(result.isLiveBackend);

        const badgeUpdates: Record<string, number> = {};
        if (isOwner || canAccessBuyerApprovals) {
          badgeUpdates["buyer-approvals"] =
            result.metricStats.pendingBuyerApprovals;
        }
        if (isOwner) {
          badgeUpdates.verifikasi = result.metricStats.pendingVerifications;
          badgeUpdates["rekapan-jajan"] =
            result.metricStats.overduePenaltyBuyers;
          badgeUpdates.tax = result.metricStats.pendingTaxInvoicesCount;
        }
        useNotificationStore.getState().setBadges(badgeUpdates);

        const now = new Date();
        setLastUpdated(
          `${String(now.getHours()).padStart(2, "0")}:${String(
            now.getMinutes(),
          ).padStart(2, "0")} WIB`,
        );
        return true;
      } catch (err) {
        console.error("Gagal memuat data dashboard dari backend:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat data dashboard dari server.",
        );
        setIsLiveBackend(false);
        const now = new Date();
        setLastUpdated(
          `${String(now.getHours()).padStart(2, "0")}:${String(
            now.getMinutes(),
          ).padStart(2, "0")} WIB (Gagal sinkron)`,
        );
        return false;
      } finally {
        setIsLoading(false);
        setIsSyncing(false);
      }
    },
    [isOwner, canAccessBuyerApprovals],
  );

  useEffect(() => {
    loadDashboardData(true);
  }, [loadDashboardData]);

  const updateRates = async (newRates: ExchangeRates) => {
    const prevRates = rates;
    const current = settingsService.getSettings().dailyRates;
    const parsedRates = {
      yuan: parseRateInput(newRates.yuan, current.yuan),
      won: parseRateInput(newRates.won, current.won),
      baht: parseRateInput(newRates.baht, current.baht),
      yen: parseRateInput(newRates.yen, current.yen),
    };

    const nextDisplay: ExchangeRates = {
      yuan: parsedRates.yuan.toLocaleString("id-ID", {
        maximumFractionDigits: 2,
      }),
      won: parsedRates.won.toLocaleString("id-ID", {
        maximumFractionDigits: 2,
      }),
      baht: parsedRates.baht.toLocaleString("id-ID", {
        maximumFractionDigits: 2,
      }),
      yen: parsedRates.yen.toLocaleString("id-ID", {
        maximumFractionDigits: 2,
      }),
      checkedTime: newRates.checkedTime,
    };

    setRates(nextDisplay);

    try {
      await settingsService.updateSectionAsync("dailyRates", parsedRates);
    } catch (err) {
      setRates(prevRates);
      throw err;
    }
  };

  return {
    metricStats,
    recentBatches,
    countryDistributions,
    paymentStats,
    rates,
    teamActivities,
    totalBatchesMonth,
    periodLabel,
    isLoading,
    isSyncing,
    isLiveBackend,
    lastUpdated,
    error,
    refetch: () => loadDashboardData(false),
    updateRates,
  };
}
