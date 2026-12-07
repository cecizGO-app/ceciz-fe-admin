import React, { useState } from "react";
import { Check, RefreshCw, AlertCircle, XCircle } from "lucide-react";
import {
  KursBanner,
  DashboardStatsGrid,
  RecentBatchesCard,
  CountryDistributionCard,
  QuickActionsCard,
  PaymentReviewCard,
  TeamActivityCard,
  UpdateKursModal,
} from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import type { ExchangeRates } from "@/types/dashboard";
import { useDashboard } from "@/hooks";
import { cn } from "@/lib/utils";

interface DashboardPageProps {
  isOwner?: boolean;
  canAccessBatch?: boolean;
  canCreateBatch?: boolean;
  canAccessBuyerApprovals?: boolean;
  canAccessTracking?: boolean;
  onCreateBatch?: () => void;
  onViewAllBatches?: () => void;
  onNavigate?: (menu: string) => void;
  pendingVerificationCount?: number;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  isOwner = true,
  canAccessBatch = true,
  canCreateBatch = true,
  canAccessBuyerApprovals = true,
  canAccessTracking = true,
  onCreateBatch,
  onViewAllBatches,
  onNavigate,
  pendingVerificationCount: propPendingCount,
}) => {
  const {
    metricStats,
    recentBatches,
    countryDistributions,
    paymentStats,
    rates,
    teamActivities,
    totalBatchesMonth,
    periodLabel,
    isSyncing,
    lastUpdated,
    error,
    refetch,
    updateRates,
  } = useDashboard({
    isOwner,
    canAccessBuyerApprovals,
  });

  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const pendingVerificationBadge = isOwner
    ? propPendingCount !== undefined && propPendingCount > 0
      ? propPendingCount
      : (metricStats.pendingVerifications ?? 0)
    : 0;

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const handleSaveRates = async (newRates: ExchangeRates) => {
    try {
      await updateRates(newRates);
      showToast("Kurs harian berhasil disimpan ke server & diterapkan!");
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Gagal menyimpan kurs: ${err.message}`
          : "Gagal menyimpan kurs harian ke server.",
        "error",
      );
      throw err;
    }
  };

  const handleManualSync = async () => {
    const ok = await refetch();
    if (ok) {
      showToast("Dashboard berhasil disinkronkan dengan server!");
    } else {
      showToast("Gagal menyinkronkan data dashboard dari server.", "error");
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notifikasi Ringkas */}
      {toast && (
        <div
          className={cn(
            "fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-[12px] shadow-lg text-xs font-semibold animate-in fade-in slide-in-from-bottom-2 duration-150",
            toast.type === "success"
              ? "bg-[#18181B] text-white"
              : "bg-rose-600 text-white",
          )}
        >
          {toast.type === "success" ? (
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-white shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <h1 className="text-[24px] sm:text-[30px] font-bold text-[#18181B] tracking-tight">
          Dashboard
        </h1>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <p className="text-xs text-[#71717A] tabular-nums">
            Diperbarui: {lastUpdated}
          </p>
          <button
            type="button"
            onClick={handleManualSync}
            disabled={isSyncing}
            title="Muat ulang data dari server backend"
            className="h-10 sm:h-11 px-3.5 rounded-[12px] border border-[#FBCFE8] bg-white hover:bg-[#FFF5FA] text-[#71717A] hover:text-[#EC4899] text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={cn(
                "w-3.5 h-3.5 text-[#EC4899]",
                isSyncing && "animate-spin",
              )}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Error Alert Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleManualSync}
            className="h-8 text-xs font-semibold text-rose-700 border-rose-300 hover:bg-rose-100 self-start sm:self-auto cursor-pointer"
          >
            Coba Lagi
          </Button>
        </div>
      )}

      {/* Widget: Kurs Hari Ini (Update Kurs khusus Owner) */}
      <KursBanner
        rates={rates}
        canUpdateRates={isOwner}
        onOpenUpdateModal={() => setIsUpdateModalOpen(true)}
      />

      {/* Widget: Statistik Hari Ini (RBAC-aware untuk Owner vs Staff) */}
      <DashboardStatsGrid
        stats={metricStats}
        isOwner={isOwner}
        canAccessBatch={canAccessBatch}
        canAccessBuyerApprovals={canAccessBuyerApprovals}
        canAccessTracking={canAccessTracking}
        onNavigateBatch={canAccessBatch ? onViewAllBatches : undefined}
        onNavigateVerifikasi={
          isOwner ? () => onNavigate?.("verifikasi") : undefined
        }
        onNavigateBuyerApprovals={
          isOwner || canAccessBuyerApprovals
            ? () => onNavigate?.("buyer-approvals")
            : undefined
        }
        onNavigateTracking={
          isOwner || canAccessTracking
            ? () => onNavigate?.("tracking")
            : undefined
        }
        onNavigateTax={isOwner ? () => onNavigate?.("tax") : undefined}
      />

      {/* Main Grid: Kolom Kiri (7) & Kolom Kanan (5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4.5 items-start">
        {/* Kolom Kiri (7 Kolom) */}
        <div className="lg:col-span-7 space-y-4.5 flex flex-col">
          <RecentBatchesCard
            batches={recentBatches}
            totalBatchesMonth={totalBatchesMonth}
            onViewAllBatches={canAccessBatch ? onViewAllBatches : undefined}
          />

          <CountryDistributionCard
            distributions={countryDistributions}
            periodLabel={periodLabel}
          />
        </div>

        {/* Kolom Kanan (5 Kolom) */}
        <div className="lg:col-span-5 space-y-4.5 flex flex-col">
          <QuickActionsCard
            isOwner={isOwner}
            canCreateBatch={canCreateBatch}
            canAccessBuyerApprovals={canAccessBuyerApprovals}
            canAccessTracking={canAccessTracking}
            pendingVerificationCount={pendingVerificationBadge}
            pendingBuyerApprovalCount={metricStats.pendingBuyerApprovals}
            onCreateBatch={canCreateBatch ? onCreateBatch : undefined}
            onNavigateVerifikasi={
              isOwner ? () => onNavigate?.("verifikasi") : undefined
            }
            onNavigateBuyerApprovals={
              isOwner || canAccessBuyerApprovals
                ? () => onNavigate?.("buyer-approvals")
                : undefined
            }
            onNavigateTracking={
              isOwner || canAccessTracking
                ? () => onNavigate?.("tracking")
                : undefined
            }
            onNavigateTax={isOwner ? () => onNavigate?.("tax") : undefined}
            onNavigateLaporan={
              isOwner ? () => onNavigate?.("reports") : undefined
            }
          />

          {isOwner && (
            <PaymentReviewCard
              stats={paymentStats}
              onNavigateVerifikasi={() => onNavigate?.("verifikasi")}
            />
          )}

          <TeamActivityCard activities={teamActivities} />
        </div>
      </div>

      {/* Modal Dialog: Update Kurs Harian (Owner Only) */}
      {isOwner && (
        <UpdateKursModal
          open={isUpdateModalOpen}
          onOpenChange={setIsUpdateModalOpen}
          currentRates={rates}
          onSaveRates={handleSaveRates}
        />
      )}
    </div>
  );
};

export default DashboardPage;
