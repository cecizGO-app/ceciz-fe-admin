import { useState, useMemo, useEffect, useCallback } from "react";
import type {
  PaymentItem,
  StatusTab,
  VerificationStats,
} from "@/types/verification";
import {
  getAllPaymentsApi,
  getPaymentStatsApi,
  verifyPaymentApi,
  bulkVerifyPaymentsApi,
  mapBackendPaymentToFrontend,
  mapBackendStatsToFrontend,
  type BackendPayment,
} from "@/services/payment.service";
import {
  getAdminUsersApi,
  type BackendUserOption,
} from "@/services/batch.service";
import { useNotificationStore } from "@/stores/useNotificationStore";

export const PAGE_SIZE = 10;

const CURRENT_MONTH_NAME = new Date().toLocaleDateString("id-ID", {
  month: "long",
  year: "numeric",
});

export function usePaymentVerification() {
  const [items, setItems] = useState<PaymentItem[]>([]);
  const [activeTab, setActiveTab] = useState<StatusTab>("PENDING");
  const [searchQuery, setSearchQuery] = useState("");
  const [methodFilter, setMethodFilter] = useState("ALL");
  const [batchFilter, setBatchFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);

  // Status sinkronisasi backend
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [serverStats, setServerStats] = useState<VerificationStats | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  /**
   * Fetch data pembayaran dan statistik dari Backend API (Rigi)
   */
  const loadPaymentData = useCallback(async (isInitial = false) => {
    try {
      if (isInitial) setIsLoading(true);
      else setIsSyncing(true);
      setFetchError(null);

      // 1. Fetch statistik metrik
      const statsPromise = getPaymentStatsApi()
        .then((s) => {
          setServerStats(mapBackendStatsToFrontend(s));
        })
        .catch((err) => {
          console.warn("Backend stats API unavailable, using fallback:", err);
        });

      // 2. Fetch daftar buyer (untuk melengkapi idLine jika /admin/payments belum menyertakannya)
      const buyersPromise = getAdminUsersApi({ role: "BUYER" }).catch((err) => {
        console.warn("Backend buyers list API unavailable for idLine enrichment:", err);
        return [] as BackendUserOption[];
      });

      // 3. Fetch seluruh list pembayaran lintas halaman
      const paymentsPromise = Promise.all([
        getAllPaymentsApi(),
        buyersPromise,
      ])
        .then(([rawPayments, buyers]) => {
          if (Array.isArray(rawPayments)) {
            const buyerById = new Map<string, BackendUserOption>();
            const buyerByEmail = new Map<string, BackendUserOption>();
            for (const b of buyers) {
              if (b.id) buyerById.set(b.id, b);
              if (b.email) buyerByEmail.set(b.email.toLowerCase(), b);
            }

            const enrichedPayments: BackendPayment[] = rawPayments.map((p) => {
              const matchedBuyer =
                (p.buyerId ? buyerById.get(p.buyerId) : undefined) ||
                (p.buyer?.id ? buyerById.get(p.buyer.id) : undefined) ||
                (p.buyer?.email
                  ? buyerByEmail.get(p.buyer.email.toLowerCase())
                  : undefined);

              if (!matchedBuyer) return p;

              return {
                ...p,
                buyer: {
                  ...p.buyer,
                  id: p.buyer?.id || matchedBuyer.id,
                  name: p.buyer?.name || matchedBuyer.name,
                  dnLine: p.buyer?.dnLine ?? matchedBuyer.dnLine,
                  email: p.buyer?.email ?? matchedBuyer.email,
                  contact: p.buyer?.contact ?? matchedBuyer.contact,
                  idLine: p.buyer?.idLine || matchedBuyer.idLine,
                  image: p.buyer?.image,
                },
              };
            });

            const mapped = enrichedPayments.map(mapBackendPaymentToFrontend);
            setItems(mapped);
          }
        })
        .catch((err) => {
          console.error("Gagal memuat daftar pembayaran dari backend:", err);
          setFetchError(
            err instanceof Error
              ? err.message
              : "Gagal memuat daftar pembayaran dari server. Silakan coba lagi.",
          );
        });

      await Promise.allSettled([statsPromise, paymentsPromise]);
    } catch (err: unknown) {
      console.error("Gagal memuat data pembayaran:", err);
    } finally {
      setIsLoading(false);
      setIsSyncing(false);
    }
  }, []);

  // Muat data saat hook pertama kali dipasang
  useEffect(() => {
    loadPaymentData(true);
  }, [loadPaymentData]);

  const availableBatches = useMemo(
    () => Array.from(new Set(items.map((i) => i.batchCode).filter((b) => b && b !== "-"))),
    [items],
  );

  const pendingCount = useMemo(
    () => items.filter((i) => i.status === "PENDING").length,
    [items],
  );

  useEffect(() => {
    if (!isLoading) {
      useNotificationStore.getState().setBadge("verifikasi", pendingCount);
    }
  }, [pendingCount, isLoading]);
  const approvedCount = useMemo(
    () => items.filter((i) => i.status === "APPROVED").length,
    [items],
  );
  const rejectedCount = useMemo(
    () => items.filter((i) => i.status === "REJECTED").length,
    [items],
  );

  // Statistik server atau fallback kalkulasi murni dari data live (tanpa angka dummy)
  const stats: VerificationStats = useMemo(() => {
    if (serverStats) {
      return {
        ...serverStats,
        waitingCount: pendingCount,
      };
    }

    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const isToday = (iso?: string) => {
      if (!iso) return false;
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return false;
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` === todayKey;
    };

    const waitingToday = items.filter(
      (i) => i.status === "PENDING" && isToday(i.createdAtIso),
    ).length;
    const approvedItems = items.filter((i) => i.status === "APPROVED");
    const approvedToday = approvedItems.filter((i) => isToday(i.createdAtIso));
    const rejectedToday = items.filter(
      (i) => i.status === "REJECTED" && isToday(i.createdAtIso),
    ).length;

    return {
      waitingCount: pendingCount,
      waitingTodayCount: waitingToday,
      approvedTodayCount: approvedToday.length,
      approvedTodayAmount: approvedToday.reduce((sum, i) => sum + i.nominal, 0),
      rejectedTodayCount: rejectedToday,
      totalMonthlyVerifiedAmount: approvedItems.reduce(
        (sum, i) => sum + i.nominal,
        0,
      ),
      monthName: CURRENT_MONTH_NAME,
    };
  }, [serverStats, items, pendingCount]);

  const filteredItems = useMemo(() => {
    const now = new Date();
    const toLocalYmd = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const todayYmd = toLocalYmd(now);
    const yesterdayDate = new Date(now);
    yesterdayDate.setDate(now.getDate() - 1);
    const yesterdayYmd = toLocalYmd(yesterdayDate);
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 7);

    const list = items.filter((item) => {
      if (activeTab !== "ALL" && item.status !== activeTab) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          item.buyerName.toLowerCase().includes(q) ||
          item.buyerUsername.toLowerCase().includes(q) ||
          item.batchCode.toLowerCase().includes(q) ||
          item.nominal.toString().includes(q) ||
          (item.keterangan && item.keterangan.toLowerCase().includes(q));
        if (!match) return false;
      }
      if (methodFilter !== "ALL" && item.paymentMethod !== methodFilter)
        return false;
      if (batchFilter !== "ALL" && item.batchCode !== batchFilter) return false;

      if (dateFilter !== "ALL") {
        const itemDate = item.createdAtIso
          ? new Date(item.createdAtIso)
          : new Date(item.uploadDate);
        if (!isNaN(itemDate.getTime())) {
          const itemYmd = toLocalYmd(itemDate);
          if (dateFilter === "TODAY" && itemYmd !== todayYmd) return false;
          if (dateFilter === "YESTERDAY" && itemYmd !== yesterdayYmd) return false;
          if (dateFilter === "LAST_7_DAYS" && itemDate < sevenDaysAgo) return false;
        }
      }
      return true;
    });

    // Sesuai PRD Admin §6.2: antrean Pending diurutkan FIFO (terlama di atas), riwayat lain terbaru di atas
    return [...list].sort((a, b) => {
      const timeA = a.createdAtIso ? new Date(a.createdAtIso).getTime() : 0;
      const timeB = b.createdAtIso ? new Date(b.createdAtIso).getTime() : 0;
      if (activeTab === "PENDING") {
        return timeA - timeB;
      }
      return timeB - timeA;
    });
  }, [items, activeTab, searchQuery, methodFilter, batchFilter, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, currentPage]);

  const handleTabChange = (tab: StatusTab) => {
    setActiveTab(tab);
    setCurrentPage(1);
    setSelectedIds([]);
  };

  const handleToggleSelectRow = (id: string) => {
    const target = items.find((i) => i.id === id);
    if (!target || target.status !== "PENDING") return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  const handleToggleSelectAll = () => {
    const pageIds = paginatedItems
      .filter((i) => i.status === "PENDING")
      .map((i) => i.id);
    if (pageIds.length === 0) return;
    const allSelected = pageIds.every((id) => selectedIds.includes(id));
    setSelectedIds((prev) =>
      allSelected
        ? prev.filter((id) => !pageIds.includes(id))
        : Array.from(new Set([...prev, ...pageIds])),
    );
  };

  /**
   * Setujui 1 pembayaran (Optimistik + Kirim ke PATCH /api/v1/admin/payments/:id/verify)
   */
  const handleApproveSingle = async (item: PaymentItem) => {
    const snapshot = items;
    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? {
              ...i,
              status: "APPROVED",
              verifiedAt: "Hari ini",
              verifiedBy: "Admin",
            }
          : i,
      ),
    );
    setSelectedIds((prev) => prev.filter((id) => id !== item.id));

    try {
      await verifyPaymentApi(item.id, { status: "APPROVED" });
      showToast(`Pembayaran ${item.buyerName} disetujui!`, "success");
      getPaymentStatsApi()
        .then((s) => setServerStats(mapBackendStatsToFrontend(s)))
        .catch(() => {});
    } catch (err: unknown) {
      setItems(snapshot);
      showToast(
        err instanceof Error
          ? `Gagal menyetujui pembayaran: ${err.message}`
          : "Gagal menyetujui pembayaran di backend.",
        "error",
      );
    }
  };

  /**
   * Setujui massal semua yang dipilih (Optimistik dengan rollback + POST /api/v1/admin/payments/bulk-verify)
   */
  const handleBulkApprove = async () => {
    const pendingSelected = items.filter(
      (i) => selectedIds.includes(i.id) && i.status === "PENDING",
    );
    if (pendingSelected.length === 0) return;
    const ids = pendingSelected.map((i) => i.id);
    const snapshot = items;

    setItems((prev) =>
      prev.map((i) =>
        ids.includes(i.id)
          ? {
              ...i,
              status: "APPROVED",
              verifiedAt: "Hari ini",
              verifiedBy: "Admin",
            }
          : i,
      ),
    );
    setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));

    try {
      await bulkVerifyPaymentsApi({ paymentIds: ids, status: "APPROVED" });
      showToast(
        `${pendingSelected.length} pembayaran disetujui sekaligus!`,
        "success",
      );
      getPaymentStatsApi()
        .then((s) => setServerStats(mapBackendStatsToFrontend(s)))
        .catch(() => {});
    } catch (err: unknown) {
      setItems(snapshot);
      showToast(
        err instanceof Error
          ? `Gagal verifikasi massal: ${err.message}`
          : "Gagal verifikasi massal di backend.",
        "error",
      );
    }
  };

  /**
   * Tolak pembayaran dengan alasan (Optimistik dengan rollback + Kirim ke API)
   */
  const handleConfirmReject = async (
    reason: string,
    singleItem: PaymentItem | null,
    bulkItems: PaymentItem[],
  ) => {
    const snapshot = items;
    if (singleItem) {
      setItems((prev) =>
        prev.map((i) =>
          i.id === singleItem.id
            ? { ...i, status: "REJECTED", rejectReason: reason }
            : i,
        ),
      );
      setSelectedIds((prev) => prev.filter((id) => id !== singleItem.id));

      try {
        await verifyPaymentApi(singleItem.id, {
          status: "REJECTED",
          rejectReason: reason,
        });
        showToast(`Pembayaran ${singleItem.buyerName} ditolak.`, "error");
        getPaymentStatsApi()
          .then((s) => setServerStats(mapBackendStatsToFrontend(s)))
          .catch(() => {});
      } catch (err: unknown) {
        setItems(snapshot);
        showToast(
          err instanceof Error
            ? `Gagal menolak pembayaran: ${err.message}`
            : "Gagal menolak pembayaran di backend.",
          "error",
        );
      }
    } else if (bulkItems.length > 0) {
      const rejectIds = bulkItems.map((i) => i.id);
      setItems((prev) =>
        prev.map((i) =>
          rejectIds.includes(i.id)
            ? { ...i, status: "REJECTED", rejectReason: reason }
            : i,
        ),
      );
      setSelectedIds((prev) => prev.filter((id) => !rejectIds.includes(id)));

      try {
        await bulkVerifyPaymentsApi({
          paymentIds: rejectIds,
          status: "REJECTED",
          rejectReason: reason,
        });
        showToast(`${bulkItems.length} pembayaran ditolak serentak.`, "error");
        getPaymentStatsApi()
          .then((s) => setServerStats(mapBackendStatsToFrontend(s)))
          .catch(() => {});
      } catch (err: unknown) {
        setItems(snapshot);
        showToast(
          err instanceof Error
            ? `Gagal menolak massal: ${err.message}`
            : "Gagal menolak massal di backend.",
          "error",
        );
      }
    }
  };

  /**
   * Tambah pembayaran manual lalu sinkronkan ulang data & statistik dari server
   */
  const handleAddManualPayment = async (newPayment: PaymentItem) => {
    setItems((prev) => [newPayment, ...prev]);
    showToast(
      `Pembayaran manual ${newPayment.buyerName} (Rp ${newPayment.nominal.toLocaleString("id-ID")}) berhasil ditambahkan!`,
      "success",
    );

    await loadPaymentData(false);
  };

  return {
    items,
    activeTab,
    pendingCount,
    approvedCount,
    rejectedCount,
    stats,
    searchQuery,
    setSearchQuery,
    methodFilter,
    setMethodFilter,
    batchFilter,
    setBatchFilter,
    dateFilter,
    setDateFilter,
    availableBatches,
    selectedIds,
    currentPage,
    setCurrentPage,
    totalPages,
    paginatedItems,
    filteredItems,
    toastMessage,
    isLoading,
    isSyncing,
    fetchError,
    refetch: () => loadPaymentData(false),
    handleTabChange,
    handleToggleSelectRow,
    handleToggleSelectAll,
    handleClearSelection: () => setSelectedIds([]),
    handleApproveSingle,
    handleBulkApprove,
    handleConfirmReject,
    handleAddManualPayment,
  };
}
