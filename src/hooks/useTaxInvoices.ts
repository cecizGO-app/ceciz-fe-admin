import { useState, useMemo, useEffect, useCallback } from "react";
import {
  getTaxStatsApi,
  getTaxInvoicesApi,
  getTaxInvoiceDetailApi,
  getTaxPaymentsApi,
  verifyTaxPaymentApi,
  releaseTaxApi,
  waiveTaxPenaltyApi,
  updateTaxInvoiceApi,
  type BackendTaxInvoiceWithMeta,
  type BackendTaxPaymentSummary,
} from "@/services/tax.service";
import type { TaxReleaseRequestPayload } from "@/components/tax/ReleaseTaxWizardModal";
import type {
  TaxInvoiceItem,
  TaxStats,
  TaxSortField,
  TaxSortConfig,
  TaxStatus,
} from "@/types/tax";

export const TAX_PAGE_SIZE = 10;

const EMPTY_TAX_STATS: TaxStats = {
  activePeriodName: "Belum ada rilis",
  activePeriodMonth: "-",
  unpaidAmount: 0,
  unpaidCount: 0,
  pendingCount: 0,
  paidAmount: 0,
};

function mapFrontendTaxStatusToBackend(
  status: TaxStatus,
): "RELEASED" | "PAID" | "OVERDUE" {
  if (status === "Approved") return "PAID";
  if (status === "Overdue") return "OVERDUE";
  return "RELEASED";
}

export function useTaxInvoices() {
  const [invoices, setInvoices] = useState<BackendTaxInvoiceWithMeta[]>([]);
  const [stats, setStats] = useState<TaxStats>(EMPTY_TAX_STATS);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const enrichInvoicesWithPayments = (
    list: BackendTaxInvoiceWithMeta[],
    payments: BackendTaxPaymentSummary[],
  ): BackendTaxInvoiceWithMeta[] => {
    if (payments.length === 0) return list;
    const byInvoice = new Map<string, BackendTaxPaymentSummary>();
    for (const p of payments) {
      const existing = byInvoice.get(p.taxInvoiceId);
      // Prioritaskan payment berstatus PENDING agar tombol approve/reject selalu mengarah ke bukti terbaru yg menunggu verifikasi
      if (!existing || p.status === "PENDING") {
        byInvoice.set(p.taxInvoiceId, p);
      }
    }
    return list.map((inv) => {
      const matched = byInvoice.get(inv.id);
      if (!matched) return inv;
      return {
        ...inv,
        backendPaymentId: inv.backendPaymentId || matched.id,
        proofImageUrl: inv.proofImageUrl || matched.proofImageUrl,
        hasProof: inv.hasProof || Boolean(matched.proofImageUrl),
        paymentMethod: inv.paymentMethod || matched.paymentMethod,
        bankName: inv.bankName || matched.paymentMethod,
      };
    });
  };

  const refreshTaxData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [statsRes, invoicesRes, paymentsRes] = await Promise.allSettled([
        getTaxStatsApi(),
        getTaxInvoicesApi(),
        getTaxPaymentsApi(),
      ]);
      if (statsRes.status === "fulfilled") {
        setStats(statsRes.value);
      }
      if (invoicesRes.status === "fulfilled") {
        const payments = paymentsRes.status === "fulfilled" ? paymentsRes.value : [];
        setInvoices(enrichInvoicesWithPayments(invoicesRes.value, payments));
      } else {
        setLoadError(
          invoicesRes.reason instanceof Error
            ? invoicesRes.reason.message
            : "Gagal memuat daftar tagihan tax dari server.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Sinkronkan data Tagihan Tax live dari backend saat pertama dimuat
  useEffect(() => {
    void refreshTaxData();
  }, [refreshTaxData]);

  const availablePeriods = useMemo(() => {
    const set = new Set<string>();
    for (const inv of invoices) {
      if (inv.periodMonth && inv.periodMonth !== "-") set.add(inv.periodMonth);
    }
    return Array.from(set);
  }, [invoices]);

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [periodFilter, setPeriodFilter] = useState("ALL");
  const [countryFilter, setCountryFilter] = useState("ALL");

  // Multi-column sorting state
  const [sortConfig, setSortConfig] = useState<TaxSortConfig | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Modals state
  const [selectedItem, setSelectedItem] = useState<TaxInvoiceItem | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<TaxInvoiceItem | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectItem, setRejectItem] = useState<TaxInvoiceItem | null>(null);
  const [waiveModalOpen, setWaiveModalOpen] = useState(false);
  const [waiveItem, setWaiveItem] = useState<TaxInvoiceItem | null>(null);
  const [releaseWizardOpen, setReleaseWizardOpen] = useState(false);

  // Toast feedback state
  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (type: "success" | "error", text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Filter items
  const filteredInvoices = useMemo(() => {
    return invoices.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchId =
          item.id.toLowerCase().includes(q) ||
          (item.invoiceNumber || "").toLowerCase().includes(q);
        const matchName = item.buyerName.toLowerCase().includes(q);
        const matchHandle = item.buyerHandle.toLowerCase().includes(q);
        const matchBatch = item.batches.some(
          (b) =>
            b.batchCode.toLowerCase().includes(q) ||
            b.itemName.toLowerCase().includes(q),
        );
        if (!matchId && !matchName && !matchHandle && !matchBatch) {
          return false;
        }
      }

      if (statusFilter !== "ALL" && item.status !== statusFilter) {
        return false;
      }

      if (
        periodFilter !== "ALL" &&
        item.periodMonth !== periodFilter &&
        item.period !== periodFilter
      ) {
        return false;
      }

      if (
        countryFilter !== "ALL" &&
        !item.batches.some((b) => b.country === countryFilter)
      ) {
        return false;
      }

      return true;
    });
  }, [invoices, searchQuery, statusFilter, periodFilter, countryFilter]);

  // Sort items
  const sortedInvoices = useMemo(() => {
    if (!sortConfig) {
      return filteredInvoices;
    }

    const { field, order } = sortConfig;
    const multiplier = order === "asc" ? 1 : -1;

    return [...filteredInvoices].sort((a, b) => {
      switch (field) {
        case "buyer": {
          return multiplier * a.buyerName.localeCompare(b.buyerName, "id-ID");
        }
        case "batch": {
          const aCount = a.batches.length;
          const bCount = b.batches.length;
          if (aCount !== bCount) return multiplier * (aCount - bCount);
          return (
            multiplier *
            (a.batches[0]?.batchCode || "").localeCompare(
              b.batches[0]?.batchCode || "",
            )
          );
        }
        case "items": {
          const aQty =
            a.totalItemsCount || a.batches.reduce((sum, b) => sum + b.qty, 0);
          const bQty =
            b.totalItemsCount || b.batches.reduce((sum, b) => sum + b.qty, 0);
          return multiplier * (aQty - bQty);
        }
        case "amount": {
          return multiplier * (a.totalAmount - b.totalAmount);
        }
        case "deadline": {
          const timeA = new Date(a.rawDeadline).getTime() || 0;
          const timeB = new Date(b.rawDeadline).getTime() || 0;
          return multiplier * (timeA - timeB);
        }
        case "status": {
          const statusRank: Record<string, number> = {
            Pending: 1,
            Unpaid: 2,
            Overdue: 3,
            Approved: 4,
          };
          const rankA = statusRank[a.status] || 99;
          const rankB = statusRank[b.status] || 99;
          return multiplier * (rankA - rankB);
        }
        default:
          return 0;
      }
    });
  }, [filteredInvoices, sortConfig]);

  // Paginated items
  const totalPages = Math.max(1, Math.ceil(sortedInvoices.length / TAX_PAGE_SIZE));
  const paginatedInvoices = useMemo(() => {
    const start = (currentPage - 1) * TAX_PAGE_SIZE;
    return sortedInvoices.slice(start, start + TAX_PAGE_SIZE);
  }, [sortedInvoices, currentPage]);

  // Handlers for sorting & modal interactions
  const handleToggleSort = (field: TaxSortField) => {
    setSortConfig((prev) => {
      if (!prev || prev.field !== field) {
        return { field, order: "asc" };
      }
      if (prev.order === "asc") {
        return { field, order: "desc" };
      }
      return null;
    });
  };

  const handleOpenDetail = async (item: TaxInvoiceItem) => {
    setSelectedItem(item);
    setDetailModalOpen(true);
    try {
      const full = await getTaxInvoiceDetailApi(item.id);
      setSelectedItem(full);
      setInvoices((prev) => prev.map((inv) => (inv.id === full.id ? { ...inv, ...full } : inv)));
    } catch {
      // Tetap tampilkan ringkasan jika detail tidak tersedia
    }
  };

  const handleOpenEdit = (item: TaxInvoiceItem) => {
    setEditItem(item);
    setEditModalOpen(true);
  };

  const handleSaveEdit = async (updatedItem: TaxInvoiceItem) => {
    try {
      await updateTaxInvoiceApi(updatedItem.id, {
        releaseName: updatedItem.period || undefined,
        releasePeriod: updatedItem.periodMonth || undefined,
        taxInvoiceTotal: updatedItem.totalAmount,
        deadlinePayment: updatedItem.rawDeadline || undefined,
        maxCheckoutDate: updatedItem.rawMaxCheckoutDate || undefined,
        status: mapFrontendTaxStatusToBackend(updatedItem.status),
      });
      await refreshTaxData();
      if (selectedItem?.id === updatedItem.id) {
        setSelectedItem(updatedItem);
      }
      showToast(
        "success",
        `Tagihan invoice ${updatedItem.invoiceNumber || updatedItem.id} berhasil diperbarui di server!`,
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof Error
          ? err.message
          : "Gagal menyimpan perubahan tagihan tax ke server.",
      );
      throw err;
    }
  };

  const resolvePaymentIdForInvoice = async (target: TaxInvoiceItem): Promise<string | undefined> => {
    const metaTarget = target as BackendTaxInvoiceWithMeta;
    if (metaTarget.backendPaymentId) return metaTarget.backendPaymentId;
    try {
      const detail = await getTaxInvoiceDetailApi(target.id);
      if (detail.backendPaymentId) return detail.backendPaymentId;
    } catch {
      // Fallback ke daftar payments
    }
    try {
      const payments = await getTaxPaymentsApi();
      const pending = payments.find(
        (p) => p.taxInvoiceId === target.id && p.status === "PENDING",
      );
      return pending?.id || payments.find((p) => p.taxInvoiceId === target.id)?.id;
    } catch {
      return undefined;
    }
  };

  const handleApprove = async (target: TaxInvoiceItem) => {
    const paymentId = await resolvePaymentIdForInvoice(target);
    if (!paymentId) {
      showToast(
        "error",
        "ID pembayaran tax belum ditemukan di server untuk invoice ini.",
      );
      return;
    }

    try {
      await verifyTaxPaymentApi(paymentId, { status: "APPROVED" });
      await refreshTaxData();
      if (selectedItem?.id === target.id) {
        setSelectedItem((prev) =>
          prev
            ? {
                ...prev,
                status: "Approved",
                proofStatus: "verified_bca",
                bankName: prev.bankName || "BCA",
              }
            : null,
        );
      }
      showToast(
        "success",
        `Pembayaran invoice ${target.invoiceNumber || target.id} (${target.buyerName}) berhasil disetujui!`,
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof Error
          ? `Gagal menyetujui pembayaran tax: ${err.message}`
          : "Gagal menyetujui pembayaran tax di server.",
      );
    }
  };

  const handleOpenReject = (target: TaxInvoiceItem) => {
    setRejectItem(target);
    setRejectModalOpen(true);
  };

  const handleConfirmReject = async (reason: string) => {
    if (!rejectItem) return;
    const paymentId = await resolvePaymentIdForInvoice(rejectItem);
    if (!paymentId) {
      showToast(
        "error",
        "ID pembayaran tax belum ditemukan di server untuk ditolak.",
      );
      return;
    }

    try {
      await verifyTaxPaymentApi(paymentId, {
        status: "REJECTED",
        rejectReason: reason,
      });
      await refreshTaxData();
      if (selectedItem?.id === rejectItem.id) {
        setSelectedItem((prev) =>
          prev
            ? {
                ...prev,
                status: "Unpaid",
                hasProof: false,
                proofStatus: "none",
                notes: `Bukti ditolak: ${reason}`,
              }
            : null,
        );
      }
      showToast(
        "error",
        `Bukti transfer ${rejectItem.invoiceNumber || rejectItem.id} ditolak. Status dikembalikan ke Unpaid.`,
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof Error
          ? `Gagal menolak pembayaran tax: ${err.message}`
          : "Gagal menolak pembayaran tax di server.",
      );
    }
  };

  const handleOpenWaive = (target: TaxInvoiceItem) => {
    setWaiveItem(target);
    setWaiveModalOpen(true);
  };

  const handleConfirmWaive = async (reason: string) => {
    if (!waiveItem) return;

    try {
      await waiveTaxPenaltyApi(waiveItem.id, reason);
      await refreshTaxData();
      if (selectedItem?.id === waiveItem.id) {
        setSelectedItem((prev) =>
          prev
            ? {
                ...prev,
                penaltyWaived: true,
                penaltyWaiveReason: reason,
              }
            : null,
        );
      }
      showToast(
        "success",
        `Denda keterlambatan pada ${waiveItem.invoiceNumber || waiveItem.id} berhasil direset ke Rp 0 dan dicatat di Audit Log.`,
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof Error
          ? err.message
          : "Gagal melakukan waive denda tax di server.",
      );
    }
  };

  const handleSuccessRelease = async (payload: TaxReleaseRequestPayload) => {
    try {
      await releaseTaxApi({
        releaseName: payload.releaseName,
        releasePeriod: payload.releasePeriod,
        deadlinePayment: payload.deadlinePayment,
        maxCheckoutDate: payload.maxCheckoutDate,
        notes: payload.notes,
        itemWeights: payload.itemWeights,
      });
      await refreshTaxData();
      setCurrentPage(1);
      showToast(
        "success",
        `Berhasil merilis tagihan tax untuk ${payload.releaseName} (${payload.releasePeriod})!`,
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof Error
          ? err.message
          : "Gagal merilis tagihan tax ke server.",
      );
    }
  };

  return {
    invoices,
    stats,
    isLoading,
    loadError,
    availablePeriods,
    refreshTaxData,
    // Filter states & setters
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    periodFilter,
    setPeriodFilter,
    countryFilter,
    setCountryFilter,
    // Sorting
    sortConfig,
    handleToggleSort,
    // Pagination
    currentPage,
    setCurrentPage,
    totalPages,
    paginatedInvoices,
    sortedInvoicesCount: sortedInvoices.length,
    PAGE_SIZE: TAX_PAGE_SIZE,
    // Modals
    selectedItem,
    detailModalOpen,
    setDetailModalOpen,
    handleOpenDetail,
    editItem,
    editModalOpen,
    setEditModalOpen,
    handleOpenEdit,
    handleSaveEdit,
    rejectItem,
    rejectModalOpen,
    setRejectModalOpen,
    handleOpenReject,
    handleConfirmReject,
    waiveItem,
    waiveModalOpen,
    setWaiveModalOpen,
    handleOpenWaive,
    handleConfirmWaive,
    releaseWizardOpen,
    setReleaseWizardOpen,
    handleSuccessRelease,
    // Actions
    handleApprove,
    // Toast
    toastMessage,
  };
}
