import { useState, useMemo, useEffect, useCallback } from "react";
import type { Pkg, TrackingTab } from "@/types/tracking";
import {
  getAllTrackingApi,
  getTrackingStatsApi,
  getTrackingByBatchIdApi,
  updateTrackingApi,
  mapBackendTrackingToPkg,
  mapFrontendStageToBackend,
  type BackendTrackingStats,
} from "@/services/tracking.service";

export const TRACKING_PAGE_SIZE = 10;
export type { TrackingTab };

const BASE_WAREHOUSES = [
  "Guangzhou A",
  "Seoul WH",
  "Osaka Hub",
  "Bangkok 2",
  "Jakarta Admin",
];

export function useTracking() {
  const [rows, setRows] = useState<Pkg[]>([]);
  const [tab, setTab] = useState<TrackingTab>("active");
  const [searchQuery, setSearchQuery] = useState("");
  const [country, setCountry] = useState("Semua Negara");
  const [warehouse, setWarehouse] = useState("Semua Warehouse");
  const [stage, setStage] = useState("Semua Status");
  const [page, setPage] = useState(1);
  const [editingPkg, setEditingPkg] = useState<Pkg | null>(null);
  const [warehouses, setWarehouses] = useState<string[]>(BASE_WAREHOUSES);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Status sinkronisasi backend
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [serverStats, setServerStats] = useState<BackendTrackingStats | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const notify = useCallback(
    (text: string, type: "success" | "error" = "success") => {
      setToast({ type, text });
      setTimeout(() => setToast(null), 3500);
    },
    [],
  );

  /**
   * Fetch seluruh data tracking dari API backend (tanpa fallback data mock palsu)
   */
  const loadTrackingData = useCallback(async (isInitial = false) => {
    try {
      if (isInitial) setIsLoading(true);
      else setIsSyncing(true);
      setFetchError(null);

      const [statsRes, listRes] = await Promise.allSettled([
        getTrackingStatsApi(),
        getAllTrackingApi(),
      ]);

      if (statsRes.status === "fulfilled") {
        setServerStats(statsRes.value);
      }

      if (listRes.status === "fulfilled") {
        const mapped = listRes.value.map((t, idx) =>
          mapBackendTrackingToPkg(t, idx),
        );
        setRows(mapped);

        const uniqueWhs = Array.from(
          new Set(
            [...BASE_WAREHOUSES, ...mapped.map((p) => p.warehouse)].filter(
              Boolean,
            ),
          ),
        );
        setWarehouses(uniqueWhs);
      } else {
        setFetchError(
          listRes.reason instanceof Error
            ? listRes.reason.message
            : "Gagal memuat data tracking logistik dari server.",
        );
      }
    } finally {
      setIsLoading(false);
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    void loadTrackingData(true);
  }, [loadTrackingData]);

  const copyResi = async (resi: string) => {
    try {
      await navigator.clipboard.writeText(resi);
      notify(`Resi ${resi} berhasil disalin ke clipboard`);
    } catch {
      notify(`Resi ${resi} disalin`);
    }
  };

  const activeCount = useMemo(
    () => rows.filter((r) => r.stage !== "Done").length,
    [rows],
  );
  const doneCount = useMemo(() => rows.length - activeCount, [rows, activeCount]);

  const filteredRows = useMemo(() => {
    const s = searchQuery.trim().toLowerCase();
    const code = country.split(" ").pop();
    return rows.filter(
      (r) =>
        (tab === "all" ||
          (tab === "done" ? r.stage === "Done" : r.stage !== "Done")) &&
        (country === "Semua Negara" || r.country === code) &&
        (warehouse === "Semua Warehouse" || r.warehouse === warehouse) &&
        (stage === "Semua Status" || r.stage === stage) &&
        (!s ||
          [r.batch, r.buyer, r.handle, r.item, ...r.resi].some((x) =>
            x.toLowerCase().includes(s),
          )),
    );
  }, [rows, tab, searchQuery, country, warehouse, stage]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / TRACKING_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    return filteredRows.slice(
      (currentPage - 1) * TRACKING_PAGE_SIZE,
      currentPage * TRACKING_PAGE_SIZE,
    );
  }, [filteredRows, currentPage]);

  const resetPage = () => setPage(1);

  /**
   * Simpan pembaruan status tracking ke server terlebih dahulu sebelum mengubah state UI
   */
  const handleSavePkg = async (updated: Pkg) => {
    if (!updated.batchId) {
      notify("Batch ID tidak ditemukan untuk data tracking ini.", "error");
      throw new Error("Batch ID tidak ditemukan.");
    }

    try {
      const saved = await updateTrackingApi(updated.batchId, {
        trackingStatus: mapFrontendStageToBackend(updated.stage),
        resiNumber: updated.resi,
        whName: updated.warehouse.trim() || null,
        boxNo: updated.box.trim() || null,
        checkedOut: updated.co,
        uploadedToAlbum: updated.album,
        notes: updated.note.trim() || null,
        isArchived: updated.stage === "Done",
      });

      const mappedSaved = saved ? mapBackendTrackingToPkg(saved) : updated;
      setRows((prev) =>
        prev.map((r) =>
          r.id === updated.id || r.batchId === updated.batchId
            ? {
                ...updated,
                ...mappedSaved,
                buyersList:
                  mappedSaved.buyersList && mappedSaved.buyersList.length > 0
                    ? mappedSaved.buyersList
                    : updated.buyersList,
                totalBuyers:
                  mappedSaved.totalBuyers && mappedSaved.totalBuyers > 0
                    ? mappedSaved.totalBuyers
                    : updated.totalBuyers,
              }
            : r,
        ),
      );
      setEditingPkg(null);
      notify(
        updated.stage === "Done"
          ? `Paket ${updated.batch} · ${updated.buyer} otomatis diarsipkan (Done)`
          : `Tracking ${updated.batch} · ${updated.buyer} berhasil diperbarui`,
      );

      getTrackingStatsApi()
        .then((s) => setServerStats(s))
        .catch(() => {});
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal memperbarui status tracking di server.";
      notify(msg, "error");
      throw err;
    }
  };

  /**
   * Buka drawer edit dan sinkronkan data detail dari backend jika tersedia
   */
  const handleEditPkg = async (pkg: Pkg | null) => {
    setEditingPkg(pkg);
    if (pkg && pkg.batchId) {
      try {
        const detail = await getTrackingByBatchIdApi(pkg.batchId);
        if (detail) {
          const mapped = mapBackendTrackingToPkg(detail);
          setEditingPkg((current) =>
            current && current.id === pkg.id ? { ...current, ...mapped } : current,
          );
        }
      } catch {
        // Tetap gunakan data dari list jika detail gagal dimuat
      }
    }
  };

  const handleAddWarehouse = (newWh: string) => {
    setWarehouses((prev) => (prev.includes(newWh) ? prev : [...prev, newWh]));
  };

  const stats = useMemo(
    () => [
      {
        label: "Total Paket Berjalan",
        value: String(serverStats?.totalPaketBerjalan ?? activeCount),
        unit: "barang",
        note: "Sedang dalam proses pengiriman",
        dot: "bg-sky-500",
      },
      {
        label: "Tiba di Warehouse ID",
        value: String(
          serverStats?.tibaDiWarehouseId ??
            rows.filter((r) => r.stage === "Arrived WH INA").length,
        ),
        unit: "barang",
        note: "Siap disortir admin",
        dot: "bg-emerald-500",
      },
      {
        label: "Siap di-CO Shopee",
        value: String(
          serverStats?.siapDiCoShopee ??
            rows.filter((r) => r.stage === "Bisa di CO").length,
        ),
        unit: "barang",
        note: "Status 'Bisa di CO'",
        dot: "bg-amber-500",
      },
      {
        label: "Paket Selesai (Arsip)",
        value: String(serverStats?.paketSelesai ?? doneCount),
        unit: "barang",
        note: "Status 'Done' otomatis arsip",
        dot: "bg-slate-500",
      },
    ],
    [rows, activeCount, doneCount, serverStats],
  );

  return {
    rows,
    tab,
    setTab,
    searchQuery,
    setSearchQuery,
    country,
    setCountry,
    warehouse,
    setWarehouse,
    stage,
    setStage,
    currentPage,
    setPage,
    totalPages,
    filteredRows,
    paginatedRows,
    editingPkg,
    setEditingPkg: handleEditPkg,
    closeDrawer: () => setEditingPkg(null),
    warehouses,
    toast,
    toastMessage: toast?.text ?? null,
    activeCount,
    doneCount,
    stats,
    isLoading,
    isSyncing,
    fetchError,
    refetch: () => loadTrackingData(false),
    resetPage,
    copyResi,
    handleSavePkg,
    handleAddWarehouse,
  };
}
