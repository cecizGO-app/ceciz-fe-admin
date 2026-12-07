import React from "react";
import { TrendingUp, AlertTriangle, Truck, UserCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { DashboardMetricStats } from "@/types/dashboard";

interface DashboardStatsGridProps {
  stats: DashboardMetricStats;
  isOwner?: boolean;
  canAccessBatch?: boolean;
  canAccessBuyerApprovals?: boolean;
  canAccessTracking?: boolean;
  onNavigateBatch?: () => void;
  onNavigateVerifikasi?: () => void;
  onNavigateBuyerApprovals?: () => void;
  onNavigateTracking?: () => void;
  onNavigateTax?: () => void;
}

export const DashboardStatsGrid: React.FC<DashboardStatsGridProps> = ({
  stats,
  isOwner = true,
  canAccessBatch = true,
  canAccessBuyerApprovals = true,
  canAccessTracking = true,
  onNavigateBatch,
  onNavigateVerifikasi,
  onNavigateBuyerApprovals,
  onNavigateTracking,
  onNavigateTax,
}) => {
  const staffVisibleCardsCount =
    (canAccessBatch ? 1 : 0) +
    (canAccessBuyerApprovals ? 1 : 0) +
    (canAccessTracking ? 1 : 0);

  const gridColsClass = isOwner
    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
    : staffVisibleCardsCount <= 2
      ? "grid-cols-1 sm:grid-cols-2"
      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div className={`grid ${gridColsClass} gap-4`}>
      {/* Card 1: Batch Aktif */}
      {(isOwner || canAccessBatch) && (
        <Card
          onClick={onNavigateBatch}
          className="rounded-[20px] p-5 bg-white border border-[#FBCFE8]/50 shadow-[0_4px_20px_rgba(236,72,153,0.04)] hover:border-[#FBCFE8] hover:shadow-[0_8px_24px_rgba(236,72,153,0.08)] transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-[#71717A] whitespace-nowrap">
              Batch Aktif
            </span>
            <Badge
              variant="success"
              className="gap-1 font-semibold text-[11px] h-6 px-2 shrink-0 whitespace-nowrap tabular-nums"
            >
              <TrendingUp className="w-3 h-3 text-[#16A34A]" />
              {stats.activeBatchesDiff}
            </Badge>
          </div>
          <div className="mt-3 flex items-baseline">
            <span className="text-[24px] sm:text-[28px] font-bold text-[#18181B] tracking-tight tabular-nums">
              {stats.activeBatches}
            </span>
            <span className="text-xs font-medium text-[#71717A] ml-2">
              batch aktif
            </span>
          </div>
          <div className="mt-3 text-xs text-[#71717A] group-hover:text-[#EC4899] transition-colors flex items-center gap-1">
            <span>Buka batch &amp; kalkulasi</span>
          </div>
        </Card>
      )}

      {/* Card 2 (Owner Only): Menunggu Verifikasi Pembayaran */}
      {isOwner && (
        <Card
          onClick={onNavigateVerifikasi}
          className="rounded-[20px] p-5 bg-white border border-[#FBCFE8]/50 shadow-[0_4px_20px_rgba(236,72,153,0.04)] hover:border-[#FBCFE8] hover:shadow-[0_8px_24px_rgba(236,72,153,0.08)] transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-[#71717A] whitespace-nowrap">
              Menunggu Verifikasi
            </span>
            <Badge
              variant="warning"
              className="gap-1 font-semibold text-[11px] h-6 px-2 shrink-0 whitespace-nowrap tabular-nums"
            >
              <TrendingUp className="w-3 h-3 text-[#D97706]" />
              {stats.pendingVerificationsDiff}
            </Badge>
          </div>
          <div className="mt-3 flex items-baseline">
            <span className="text-[24px] sm:text-[28px] font-bold text-[#18181B] tracking-tight tabular-nums">
              {stats.pendingVerifications}
            </span>
            <span className="text-xs font-medium text-[#71717A] ml-2">
              bukti bayar
            </span>
          </div>
          <div className="mt-3 text-xs text-[#DC2626] font-medium flex items-center gap-1.5 tabular-nums">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#DC2626]" />
            <span>{stats.overduePenaltyBuyers} buyer lewat deadline / denda</span>
          </div>
        </Card>
      )}

      {/* Card 2b (Staff): Pengajuan Akun Buyer Pending */}
      {!isOwner && canAccessBuyerApprovals && (
        <Card
          onClick={onNavigateBuyerApprovals}
          className="rounded-[20px] p-5 bg-white border border-[#FBCFE8]/50 shadow-[0_4px_20px_rgba(236,72,153,0.04)] hover:border-[#FBCFE8] hover:shadow-[0_8px_24px_rgba(236,72,153,0.08)] transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-[#71717A] whitespace-nowrap">
              Persetujuan Akun Buyer
            </span>
            <UserCheck className="w-4 h-4 text-[#EC4899] shrink-0" />
          </div>
          <div className="mt-3 flex items-baseline">
            <span className="text-[24px] sm:text-[28px] font-bold text-[#18181B] tracking-tight tabular-nums">
              {stats.pendingBuyerApprovals}
            </span>
            <span className="text-xs font-medium text-[#71717A] ml-2">
              pending
            </span>
          </div>
          <div className="mt-3 text-xs text-[#71717A] tabular-nums">
            {stats.approvedBuyersCount} member buyer terverifikasi
          </div>
        </Card>
      )}

      {/* Card 3: Tracking Berjalan */}
      {(isOwner || canAccessTracking) && (
        <Card
          onClick={onNavigateTracking}
          className="rounded-[20px] p-5 bg-white border border-[#FBCFE8]/50 shadow-[0_4px_20px_rgba(236,72,153,0.04)] hover:border-[#FBCFE8] hover:shadow-[0_8px_24px_rgba(236,72,153,0.08)] transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-[#71717A] whitespace-nowrap">
              Tracking Berjalan
            </span>
            <Truck className="w-4 h-4 text-[#71717A] shrink-0" />
          </div>
          <div className="mt-3 flex items-baseline">
            <span className="text-[24px] sm:text-[28px] font-bold text-[#18181B] tracking-tight tabular-nums">
              {stats.activeTrackingPackages}
            </span>
            <span className="text-xs font-medium text-[#71717A] ml-2">
              paket
            </span>
          </div>
          <div className="mt-3 text-xs text-[#71717A] tabular-nums">
            {stats.arrivedWarehousePackages} barang tiba di warehouse ID
          </div>
        </Card>
      )}

      {/* Card 4 (Owner Only): Tagihan Tax Pending */}
      {isOwner && (
        <Card
          onClick={onNavigateTax}
          className="rounded-[20px] p-5 bg-white border border-[#FBCFE8]/50 shadow-[0_4px_20px_rgba(236,72,153,0.04)] hover:border-[#FBCFE8] hover:shadow-[0_8px_24px_rgba(236,72,153,0.08)] transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-[#71717A] whitespace-nowrap">
              Tagihan Tax Pending
            </span>
            <span className="text-[11px] text-[#71717A] shrink-0 whitespace-nowrap">
              {stats.taxPeriodCutoff !== "-" ? `s/d ${stats.taxPeriodCutoff}` : "Aktif"}
            </span>
          </div>
          <div className="mt-3 flex items-baseline">
            <span className="text-[24px] sm:text-[28px] font-bold text-[#18181B] tracking-tight tabular-nums">
              {stats.pendingTaxAmount}
            </span>
          </div>
          <div className="mt-3 text-xs text-[#71717A] tabular-nums">
            {stats.pendingTaxInvoicesCount} invoice tax belum lunas
          </div>
        </Card>
      )}
    </div>
  );
};
