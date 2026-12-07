import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Plus, CheckCircle2, AlertCircle, RefreshCw, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  PoAlbumStatsCards,
  PoAlbumFilterBar,
  PoAlbumTable,
  PoAlbumInputPanel,
  PoAlbumEditDrawer,
} from "@/components/po-album";
import {
  PO_TRACKING_STATUS_LIST,
  type PoAlbumOrder,
  type PaymentMethodType,
} from "@/types/po-album";
import {
  fetchPoAlbumOrders,
  savePoAlbumBatch,
  updatePoAlbumOrder,
  deletePoAlbumOrder,
} from "@/services/po-album.service";

const METHODS: PaymentMethodType[] = ["BCA", "QRIS", "SeaBank", "ShopeePay"];

const PAGE_SIZE = 10;
const payStatus = (r: PoAlbumOrder) =>
  r.dpDone && r.fpDone ? "Paid (Lunas)" : r.dpDone ? "DP Paid" : "Pending";
const countryOf = (b: string) => b.split("-")[0]?.toUpperCase() || "";

interface PoAlbumPageProps {
  readOnly?: boolean;
}

export const PoAlbumPage: React.FC<PoAlbumPageProps> = ({ readOnly = false }) => {
  const [rows, setRows] = useState<PoAlbumOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [pay, setPay] = useState("ALL");
  const [trackingFilter, setTrackingFilter] = useState("ALL");
  const [country, setCountry] = useState("ALL");
  const [page, setPage] = useState(1);
  const [inputOpen, setInputOpen] = useState(false);
  const [editItem, setEditItem] = useState<PoAlbumOrder | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const notify = (text: string, type: "success" | "error" = "success") => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await fetchPoAlbumOrders();
      setRows(data);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Gagal memuat data PO Album dari server.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (pay !== "ALL" && payStatus(r) !== pay) return false;
      if (trackingFilter !== "ALL" && r.trackingStatus !== trackingFilter) return false;
      if (country !== "ALL" && countryOf(r.batch) !== country) return false;
      if (
        s &&
        ![r.batch, r.buyer, r.buyerName || "", r.album, r.member].some((x) =>
          x.toLowerCase().includes(s),
        )
      ) {
        return false;
      }
      return true;
    });
  }, [rows, q, pay, trackingFilter, country]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedOrders = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const resetPage = () => setPage(1);

  const stats = useMemo(() => {
    let waitingFp = 0;
    let readyToCo = 0;
    let totalCollected = 0;

    for (const r of rows) {
      if (r.dpDone && !r.fpDone) waitingFp++;
      if (r.trackingStatus === "BISA_DI_CO" || r.trackingStatus === "ARRIVED_WH_INA") {
        readyToCo++;
      }
      if (r.dpDone) totalCollected += r.dp;
      if (r.fpDone) totalCollected += r.fp;
    }

    return {
      totalOrders: rows.length,
      waitingFp,
      readyToCo,
      totalCollected,
    };
  }, [rows]);

  const activeBatchCount = useMemo(
    () => new Set(rows.map((r) => r.batch)).size,
    [rows],
  );

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Alert Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-control text-xs font-semibold shadow-lg flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-3 duration-200 border ${
            toast.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-surface text-emerald-900 shadow-emerald-500/10"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header Section (Unified PO Album sesuai konfirmasi Owner + PRD §6.7) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <nav className="flex items-center gap-1.5 text-xs text-[#71717A] mb-1">
            <span className="text-[#71717A]">Operasional</span>
            <span>&gt;</span>
            <span className="text-[#EC4899] font-medium">PO Album</span>
          </nav>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[24px] sm:text-[30px] font-bold text-ink tracking-tight">
              PO Album
            </h1>
            {readOnly && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF5FA] border border-[#FBCFE8] text-[#EC4899]">
                <Lock className="w-3 h-3" />
                Mode Lihat
              </span>
            )}
          </div>
          <p className="text-xs sm:text-[14px] text-ink-2 mt-1 leading-relaxed">
            Kelola pesanan PO Album dengan skema DP &amp; FP, pelacakan 7 tahap (PO s/d Done), dan rekapitulasi buyer.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={loadData}
            disabled={isLoading}
            className="h-10 sm:h-11 px-3.5 rounded-control border-[#FBCFE8] bg-white hover:bg-[#FFF5FA] text-xs font-semibold text-[#71717A] hover:text-[#EC4899] gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#EC4899] ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
          {!readOnly && !inputOpen && (
            <Button
              type="button"
              onClick={() => setInputOpen(true)}
              className="h-10 sm:h-11 px-4 sm:px-5 rounded-control bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm font-semibold shadow-xs hover:shadow-hover transition-all shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Input PO Album Baru</span>
            </Button>
          )}
        </div>
      </div>

      {loadError && (
        <div className="p-3.5 rounded-[12px] bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-2">
          <span>{loadError}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadData}
            className="h-7 text-xs border-rose-300 text-rose-700 hover:bg-rose-100 cursor-pointer"
          >
            Coba Lagi
          </Button>
        </div>
      )}

      {/* 4 Stats Cards */}
      <PoAlbumStatsCards stats={stats} activeBatchCount={activeBatchCount} />

      {/* Spreadsheet Input Panel (Conditional — Owner Only) */}
      {!readOnly && inputOpen && (
        <PoAlbumInputPanel
          onClose={() => setInputOpen(false)}
          onSave={async (added) => {
            try {
              const saved = await savePoAlbumBatch(added);
              setRows((rs) => [...saved, ...rs]);
              setInputOpen(false);
              resetPage();
              notify(`${saved.length || added.length} pesanan PO Album berhasil disimpan ke database!`);
            } catch (err) {
              notify(
                err instanceof Error ? err.message : "Gagal menyimpan PO Album ke server.",
                "error",
              );
            }
          }}
        />
      )}

      {/* Unified Main Content Card: Filter Bar + Table + Pagination */}
      <Card className="p-5 sm:p-6 rounded-[24px] border border-[#FBCFE8]/50 bg-white shadow-2xs space-y-5">
        <PoAlbumFilterBar
          searchQuery={q}
          onSearchChange={(val) => {
            setQ(val);
            resetPage();
          }}
          payStatusFilter={pay}
          onPayStatusFilterChange={(val) => {
            setPay(val);
            resetPage();
          }}
          trackingFilter={trackingFilter}
          onTrackingFilterChange={(val) => {
            setTrackingFilter(val);
            resetPage();
          }}
          countryFilter={country}
          onCountryFilterChange={(val) => {
            setCountry(val);
            resetPage();
          }}
          trackingStatusList={PO_TRACKING_STATUS_LIST}
        />

        {isLoading ? (
          <div className="py-12 text-center text-xs text-[#71717A]">
            Memuat data PO Album dari database...
          </div>
        ) : rows.length === 0 ? (
          <div className="py-12 text-center space-y-1.5 rounded-[14px] border border-dashed border-[#FBCFE8] bg-[#FFF5FA]/30">
            <p className="text-sm font-semibold text-[#18181B]">
              Belum ada pesanan PO Album tersimpan
            </p>
            <p className="text-xs text-[#71717A]">
              Klik tombol &ldquo;Input PO Album Baru&rdquo; untuk mencatat pesanan album dengan skema DP &amp; FP.
            </p>
          </div>
        ) : (
          <PoAlbumTable
            orders={paginatedOrders}
            readOnly={readOnly}
            onEdit={(item) => {
              if (!readOnly) setEditItem(item);
            }}
            currentPage={currentPage}
            totalPages={totalPages}
            totalFiltered={filtered.length}
            pageSize={PAGE_SIZE}
            onPageChange={(p) => setPage(p)}
          />
        )}
      </Card>

      {/* Edit & Pelunasan Drawer (Slide-out — Owner Only) */}
      {!readOnly && editItem && (
        <PoAlbumEditDrawer
          order={editItem}
          onClose={() => setEditItem(null)}
          onSave={async (updated) => {
            try {
              const saved = await updatePoAlbumOrder(updated.id, updated);
              setRows((rs) =>
                rs.map((r) => (r.id === updated.id ? saved || updated : r)),
              );
              setEditItem(null);
              notify(`Pesanan ${updated.batch} · ${updated.buyer} diperbarui di server.`);
            } catch (err) {
              notify(
                err instanceof Error ? err.message : "Gagal memperbarui PO Album.",
                "error",
              );
            }
          }}
          onDelete={async (id) => {
            if (!window.confirm("Hapus pesanan PO Album ini dari database?")) return;
            try {
              await deletePoAlbumOrder(id);
              setRows((rs) => rs.filter((r) => r.id !== id));
              setEditItem(null);
              notify("Pesanan PO Album berhasil dihapus.");
            } catch (err) {
              notify(
                err instanceof Error ? err.message : "Gagal menghapus PO Album.",
                "error",
              );
            }
          }}
          methods={METHODS}
          trackingStatusList={PO_TRACKING_STATUS_LIST}
        />
      )}
    </div>
  );
};

export default PoAlbumPage;
