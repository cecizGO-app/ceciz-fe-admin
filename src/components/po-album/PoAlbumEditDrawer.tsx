import React, { useEffect, useState } from "react";
import { X, Check, Trash2, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PO_TRACKING_LABELS,
  type PoAlbumOrder,
  type PaymentMethodType,
  type PoTrackingStatus,
} from "@/types/po-album";

interface PoAlbumEditDrawerProps {
  order: PoAlbumOrder;
  onClose: () => void;
  onSave: (order: PoAlbumOrder) => Promise<void> | void;
  onDelete?: (id: string) => Promise<void> | void;
  methods: PaymentMethodType[];
  trackingStatusList: PoTrackingStatus[];
}

const rp = (n: number) => "Rp " + n.toLocaleString("id-ID");
const money = (v: string) => v.replace(/\D/g, "");
const fmtMoney = (v: string) => (v ? Number(v).toLocaleString("id-ID") : "");

const trackingTone: Record<PoTrackingStatus, string> = {
  PO: "bg-slate-100 text-slate-700 border-slate-200",
  ON_SELLER_HAND: "bg-amber-50 text-amber-700 border-amber-200",
  ARRIVED_WH_LUAR: "bg-sky-50 text-sky-700 border-sky-200",
  OTW_INA: "bg-indigo-50 text-indigo-700 border-indigo-200",
  ARRIVED_WH_INA: "bg-purple-50 text-purple-700 border-purple-200",
  BISA_DI_CO: "bg-pink-50 text-[#EC4899] border-[#FBCFE8]",
  DONE: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export const PoAlbumEditDrawer: React.FC<PoAlbumEditDrawerProps> = ({
  order,
  onClose,
  onSave,
  onDelete,
  methods,
  trackingStatusList,
}) => {
  const [d, setD] = useState(order);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const set = <K extends keyof PoAlbumOrder>(k: K, v: PoAlbumOrder[K]) =>
    setD((x) => ({ ...x, [k]: v }));

  const safeQty = Math.max(1, d.qty || 1);
  const computedTotal = d.harga > 0 ? d.harga * safeQty : d.dp + d.fp;
  const dpPlusFp = d.dp + d.fp;
  const hasTotalMismatch = d.fp > 0 && d.harga > 0 && dpPlusFp !== computedTotal;

  const handleSaveClick = async () => {
    if (isSaving || isDeleting) return;
    setIsSaving(true);
    try {
      await onSave({
        ...d,
        qty: safeQty,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteClick = async () => {
    if (!onDelete || isSaving || isDeleting) return;
    setIsDeleting(true);
    try {
      await onDelete(order.id);
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal
        className="absolute inset-y-0 right-0 flex w-full flex-col bg-surface shadow-2xl sm:max-w-md border-l border-border animate-in slide-in-from-right duration-200"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-divider px-6 py-5 bg-subpanel/50">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-ink tracking-tight">
              Detail Pesanan Album
            </h2>
            <p className="mt-1 text-xs text-ink-2">
              <span className="font-mono text-ink font-bold">
                {order.batch}
              </span>{" "}
              &middot; {order.buyer}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-control text-ink-2 hover:text-ink hover:bg-subpanel"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Body Content */}
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
          {/* Summary Card */}
          <section className="rounded-control bg-subpanel border border-border/80 p-5 space-y-3">
            <div>
              <p className="text-sm font-bold text-ink">{d.album}</p>
              <p className="text-xs text-ink-2 mt-0.5">
                Member: <strong className="text-ink">{d.member}</strong>{" "}
                &middot; {d.qty} pcs &middot; PO Album
              </p>
            </div>
            <div className="flex items-end justify-between gap-3 border-t border-border/60 pt-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-ink-2 font-bold">
                  Total Harga ({safeQty} pcs)
                </p>
                <p className="text-2xl font-extrabold text-ink tabular-nums mt-0.5">
                  {rp(computedTotal)}
                </p>
              </div>
              <span
                className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-semibold ${
                  trackingTone[d.trackingStatus] || trackingTone.PO
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {PO_TRACKING_LABELS[d.trackingStatus] || d.trackingStatus}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-border/60 pt-3">
              <div>
                <label className="text-[11px] font-bold text-ink-2 tracking-wider uppercase block mb-1.5">
                  Jumlah (Qty)
                </label>
                <Input
                  inputMode="numeric"
                  value={d.qty ? String(d.qty) : ""}
                  onChange={(e) =>
                    set("qty", Math.max(1, Number(money(e.target.value)) || 1))
                  }
                  className="h-9 rounded-control border-border bg-surface text-xs font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-ink-2 tracking-wider uppercase block mb-1.5">
                  Harga Satuan
                </label>
                <Input
                  inputMode="numeric"
                  value={fmtMoney(String(d.harga))}
                  onChange={(e) =>
                    set("harga", Number(money(e.target.value) || 0))
                  }
                  className="h-9 rounded-control border-border bg-surface text-xs font-semibold tabular-nums"
                />
              </div>
            </div>
            {hasTotalMismatch && (
              <div className="flex items-center justify-between gap-2 rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                <span>
                  DP + FP = <strong>{rp(dpPlusFp)}</strong> (berbeda dari Total Harga).
                </span>
                <button
                  type="button"
                  onClick={() => set("harga", Math.round(dpPlusFp / safeQty))}
                  className="font-bold text-[#EC4899] hover:underline shrink-0 cursor-pointer"
                >
                  Samakan
                </button>
              </div>
            )}
          </section>

          {/* Section Down Payment (DP) */}
          <section className="flex flex-col gap-3 rounded-control border border-border/70 p-4 bg-surface">
            <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
              Down Payment (DP)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-ink-2 tracking-wider uppercase block mb-1.5">
                  Nominal DP
                </label>
                <Input
                  inputMode="numeric"
                  value={fmtMoney(String(d.dp))}
                  onChange={(e) =>
                    set("dp", Number(money(e.target.value) || 0))
                  }
                  className="h-10 rounded-control border-border bg-surface text-xs font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-ink-2 tracking-wider uppercase block mb-1.5">
                  Metode Bayar DP
                </label>
                <Select
                  value={d.dpMethod}
                  onValueChange={(v) => set("dpMethod", v as PaymentMethodType)}
                >
                  <SelectTrigger className="h-10 rounded-control border-border bg-surface text-xs font-semibold text-ink">
                    <SelectValue placeholder="Metode DP" />
                  </SelectTrigger>
                  <SelectContent className="rounded-[16px] border-border shadow-card">
                    {methods.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Toggle Status DP Lunas */}
            <div className="flex items-center justify-between gap-3 rounded-control border border-border/60 bg-surface px-3.5 py-3 mt-1">
              <span className="text-xs font-semibold text-ink">
                Status DP Lunas
              </span>
              <Switch
                checked={d.dpDone}
                onCheckedChange={(checked) => set("dpDone", checked)}
              />
            </div>
          </section>

          {/* Section Final Payment (FP) */}
          <section className="flex flex-col gap-3 rounded-control border border-border/70 p-4 bg-surface">
            <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
              Final Payment (FP)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-ink-2 tracking-wider uppercase block mb-1.5">
                  Nominal FP
                </label>
                <Input
                  inputMode="numeric"
                  value={fmtMoney(String(d.fp))}
                  onChange={(e) =>
                    set("fp", Number(money(e.target.value) || 0))
                  }
                  className="h-10 rounded-control border-border bg-surface text-xs font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-ink-2 tracking-wider uppercase block mb-1.5">
                  Metode Bayar FP
                </label>
                <Select
                  value={d.fpMethod}
                  onValueChange={(v) => set("fpMethod", v as PaymentMethodType)}
                >
                  <SelectTrigger className="h-10 rounded-control border-border bg-surface text-xs font-semibold text-ink">
                    <SelectValue placeholder="Metode FP" />
                  </SelectTrigger>
                  <SelectContent className="rounded-[16px] border-border shadow-card">
                    {methods.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Toggle Status FP Lunas */}
            <div className="flex items-center justify-between gap-3 rounded-control border border-border/60 bg-surface px-3.5 py-3 mt-1">
              <span className="text-xs font-semibold text-ink">
                Status FP Lunas (Pelunasan Selesai)
              </span>
              <Switch
                checked={d.fpDone}
                onCheckedChange={(checked) => set("fpDone", checked)}
              />
            </div>

            {d.fpDone && !d.dpDone && (
              <p className="text-[11px] text-amber-800 bg-amber-50 p-2.5 rounded-[8px] border border-amber-200">
                FP ditandai lunas, tapi DP belum. Pastikan DP juga sudah dibayar.
              </p>
            )}
          </section>

          {/* Status Tracking 7 Tahap (PRD Admin §6.7) */}
          <div>
            <label className="text-[11px] font-bold text-ink-2 tracking-wider uppercase block mb-1.5">
              Status Tracking
            </label>
            <Select
              value={d.trackingStatus}
              onValueChange={(v) => set("trackingStatus", v as PoTrackingStatus)}
            >
              <SelectTrigger className="h-10 rounded-control border-border bg-surface text-xs font-semibold text-ink">
                <SelectValue placeholder="Pilih Status Tracking" />
              </SelectTrigger>
              <SelectContent className="rounded-[16px] border-border shadow-card">
                {trackingStatusList.map((s) => (
                  <SelectItem key={s} value={s}>
                    {PO_TRACKING_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Catatan Tambahan */}
          <div>
            <label className="text-[11px] font-bold text-ink-2 tracking-wider uppercase block mb-1.5">
              Catatan Tambahan
            </label>
            <Textarea
              rows={3}
              value={d.note}
              onChange={(e) => set("note", e.target.value)}
              placeholder="Contoh: titip sealed, denda 2k DP"
              className="resize-none rounded-control border-border bg-surface text-xs font-medium text-ink"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse gap-2 border-t border-divider px-6 py-4 sm:flex-row sm:items-center sm:justify-between bg-subpanel/40">
          {onDelete ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={isSaving || isDeleting}
              onClick={handleDeleteClick}
              className="h-10 px-3 rounded-control text-rose-600 hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold cursor-pointer"
            >
              {isDeleting ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-1" />
              )}
              {isDeleting ? "Menghapus..." : "Hapus"}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2 justify-end">
            <Button
              variant="ghost"
              size="sm"
              disabled={isSaving || isDeleting}
              onClick={onClose}
              className="h-10 px-4 rounded-control text-ink-2 hover:text-ink cursor-pointer"
            >
              Batal
            </Button>
            <Button
              variant="default"
              size="sm"
              disabled={isSaving || isDeleting}
              onClick={handleSaveClick}
              className="h-10 px-5 rounded-control text-white cursor-pointer gap-1.5"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Simpan Perubahan</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
};

