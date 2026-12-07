import { useEffect, useCallback } from "react";
import { useNotificationStore } from "@/stores/useNotificationStore";
import { getBuyerApprovalStatsApi } from "@/services/buyer-approval.service";
import { getPaymentStatsApi } from "@/services/payment.service";
import { getBatchStatsApi } from "@/services/batch.service";
import { getAdminInvoiceStatsApi } from "@/services/invoice.service";
import { getTaxStatsApi } from "@/services/tax.service";

interface UseSidebarBadgesOptions {
  enabled: boolean;
  isOwner: boolean;
  canAccessBuyerApprovals: boolean;
}

/**
 * Sinkronisasi global angka pending / butuh aksi di Sidebar secara RBAC-safe.
 * - Persetujuan Akun Buyer ("buyer-approvals"): jumlah PENDING (Owner & Staff berizin)
 * - Verifikasi Pembayaran ("verifikasi"): jumlah PENDING (Owner only)
 * - Batch & Harga ("batch"): jumlah menunggu kalkulasi laba (Owner only)
 * - Rekapan Jajan ("rekapan-jajan"): jumlah tagihan OVERDUE (Owner only)
 * - Tagihan Tax ("tax"): jumlah invoice tax belum lunas (Owner only)
 */
export function useSidebarBadges({
  enabled,
  isOwner,
  canAccessBuyerApprovals,
}: UseSidebarBadgesOptions) {
  const syncBadges = useCallback(async () => {
    if (!enabled) return;

    const [buyerRes, paymentRes, batchRes, invoiceRes, taxRes] =
      await Promise.allSettled([
        isOwner || canAccessBuyerApprovals
          ? getBuyerApprovalStatsApi()
          : Promise.resolve(null),
        isOwner ? getPaymentStatsApi() : Promise.resolve(null),
        isOwner ? getBatchStatsApi() : Promise.resolve(null),
        isOwner ? getAdminInvoiceStatsApi() : Promise.resolve(null),
        isOwner ? getTaxStatsApi() : Promise.resolve(null),
      ]);

    const updates: Record<string, number> = {};

    if (!isOwner) {
      updates.verifikasi = 0;
      updates.batch = 0;
      updates["rekapan-jajan"] = 0;
      updates.tax = 0;
    }

    if (!isOwner && !canAccessBuyerApprovals) {
      updates["buyer-approvals"] = 0;
    } else if (buyerRes.status === "fulfilled" && buyerRes.value) {
      updates["buyer-approvals"] = buyerRes.value.pendingCount ?? 0;
    }

    if (isOwner) {
      if (paymentRes.status === "fulfilled" && paymentRes.value) {
        updates.verifikasi =
          paymentRes.value.menungguVerifikasi?.count ?? 0;
      }
      if (batchRes.status === "fulfilled" && batchRes.value) {
        updates.batch = batchRes.value.waitingCalculation ?? 0;
      }
      if (invoiceRes.status === "fulfilled" && invoiceRes.value) {
        updates["rekapan-jajan"] = invoiceRes.value.overdueCount ?? 0;
      }
      if (taxRes.status === "fulfilled" && taxRes.value) {
        updates.tax = taxRes.value.unpaidCount ?? 0;
      }
    }

    if (Object.keys(updates).length > 0) {
      useNotificationStore.getState().setBadges(updates);
    }
  }, [enabled, isOwner, canAccessBuyerApprovals]);

  useEffect(() => {
    if (!enabled) return;

    void syncBadges();

    const intervalId = window.setInterval(() => {
      void syncBadges();
    }, 60_000);

    const handleFocus = () => {
      void syncBadges();
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
    };
  }, [enabled, syncBadges]);
}
