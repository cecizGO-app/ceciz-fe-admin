import React, { useState } from "react";
import { Save, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type TaxInvoiceItem,
  type TaxStatus,
  formatReadableDateTime,
} from "@/types/tax";

interface EditTaxInvoiceModalProps {
  item: TaxInvoiceItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (updated: TaxInvoiceItem) => Promise<void> | void;
}

interface EditFormProps {
  item: TaxInvoiceItem;
  onClose: () => void;
  onSave: (updated: TaxInvoiceItem) => Promise<void> | void;
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return "";
  }
}

function toDateValue(iso?: string): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  } catch {
    return "";
  }
}

const EditTaxInvoiceForm: React.FC<EditFormProps> = ({
  item,
  onClose,
  onSave,
}) => {
  const [releaseName, setReleaseName] = useState<string>(item.period || "");
  const [releasePeriod, setReleasePeriod] = useState<string>(
    item.periodMonth && item.periodMonth !== "-" ? item.periodMonth : "",
  );
  const [totalTax, setTotalTax] = useState<string>(String(item.totalAmount ?? 0));
  const [deadline, setDeadline] = useState<string>(() =>
    toDatetimeLocalValue(item.rawDeadline),
  );
  const [maxCheckout, setMaxCheckout] = useState<string>(() =>
    toDateValue(item.rawMaxCheckoutDate || item.rawDeadline),
  );
  const [status, setStatus] = useState<TaxStatus>(item.status || "Unpaid");
  const [isSaving, setIsSaving] = useState(false);

  const uniqueBatchCodes = Array.from(
    new Set(item.batches.map((b) => b.batchCode)),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const numericTotal = Math.max(0, Number(totalTax) || 0);
    const isoDeadline = deadline
      ? new Date(deadline).toISOString()
      : item.rawDeadline;
    const isoMaxCheckout = maxCheckout
      ? new Date(`${maxCheckout}T23:59:59`).toISOString()
      : item.rawMaxCheckoutDate;

    const updatedInvoice: TaxInvoiceItem = {
      ...item,
      period: releaseName.trim() || item.period,
      periodMonth: releasePeriod.trim() || item.periodMonth,
      deadline: formatReadableDateTime(isoDeadline),
      rawDeadline: isoDeadline,
      maxCheckoutDate: isoMaxCheckout
        ? formatReadableDateTime(isoMaxCheckout)
        : item.maxCheckoutDate,
      rawMaxCheckoutDate: isoMaxCheckout,
      status,
      totalAmount: numericTotal,
    };

    setIsSaving(true);
    try {
      await onSave(updatedInvoice);
      onClose();
    } catch {
      // Tetap buka modal jika server menolak pembaruan
    } finally {
      setIsSaving(false);
    }
  };

  const getProofStatusText = () => {
    if (item.status === "Approved") {
      return `Terverifikasi · ${item.bankName || "BCA"}`;
    }
    if (item.hasProof) {
      return "Bukti diunggah · menunggu verifikasi";
    }
    return "Belum ada bukti pembayaran";
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      {/* Info Ringkas Buyer & Batch (Read-only) */}
      <div className="rounded-[14px] bg-[#FFF5FA]/70 border border-[#FBCFE8] p-3.5 space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-[#18181B]">{item.buyerName}</span>
          <span className="text-[#EC4899] font-medium">{item.buyerHandle}</span>
        </div>
        {uniqueBatchCodes.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {uniqueBatchCodes.map((code) => (
              <span
                key={code}
                className="inline-flex items-center px-2 py-0.5 rounded-full bg-white border border-[#FBCFE8] text-[11px] font-bold text-[#EC4899]"
              >
                {code}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Nama Rilis & Periode */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="text-xs font-semibold text-[#18181B] block mb-1.5">
            Nama Rilis Tax
          </label>
          <input
            type="text"
            value={releaseName}
            onChange={(e) => setReleaseName(e.target.value)}
            placeholder="Contoh: TAGIHAN TAX DESEMBER 2026"
            required
            className="w-full h-10 px-3.5 rounded-[12px] border border-[#FBCFE8] bg-white text-xs font-semibold text-[#18181B] outline-none focus:border-[#EC4899] focus:ring-4 focus:ring-[#EC4899]/20"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-[#18181B] block mb-1.5">
            Periode Rilis
          </label>
          <input
            type="text"
            value={releasePeriod}
            onChange={(e) => setReleasePeriod(e.target.value)}
            placeholder="Contoh: Desember 2026"
            required
            className="w-full h-10 px-3.5 rounded-[12px] border border-[#FBCFE8] bg-white text-xs font-semibold text-[#18181B] outline-none focus:border-[#EC4899] focus:ring-4 focus:ring-[#EC4899]/20"
          />
        </div>
      </div>

      {/* Total Tax & Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="text-xs font-semibold text-[#18181B] block mb-1.5">
            Total Tagihan Tax (Rp)
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#71717A]">
              Rp
            </span>
            <input
              type="number"
              min={0}
              value={totalTax}
              onChange={(e) => setTotalTax(e.target.value)}
              required
              className="w-full h-10 pl-9 pr-3.5 rounded-[12px] border border-[#FBCFE8] bg-white text-xs font-bold text-[#18181B] outline-none focus:border-[#EC4899] focus:ring-4 focus:ring-[#EC4899]/20 tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#18181B] block mb-1.5">
            Status Tagihan
          </label>
          <Select
            value={status}
            onValueChange={(val) => setStatus(val as TaxStatus)}
          >
            <SelectTrigger className="w-full h-10 rounded-[12px] border-[#FBCFE8] bg-white text-xs text-[#18181B] focus:ring-[#EC4899]/20 focus:border-[#EC4899]">
              <SelectValue placeholder="Pilih status" />
            </SelectTrigger>
            <SelectContent className="rounded-[16px] border-[#FBCFE8] shadow-card">
              <SelectItem value="Unpaid">Unpaid (Dirilis)</SelectItem>
              <SelectItem value="Overdue">Overdue (Terlambat)</SelectItem>
              <SelectItem value="Approved">Approved (Lunas)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Deadline Pembayaran & Batas Max Checkout (Extend H+60) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="text-xs font-semibold text-[#18181B] block mb-1.5">
            Deadline Pembayaran
          </label>
          <input
            type="datetime-local"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            required
            className="w-full h-10 px-3.5 rounded-[12px] border border-[#FBCFE8] bg-white text-xs font-semibold text-[#18181B] outline-none focus:border-[#EC4899] focus:ring-4 focus:ring-[#EC4899]/20"
          />
          <p className="text-[11px] text-[#71717A] mt-1">
            Tampil: {deadline ? formatReadableDateTime(deadline) : "-"}
          </p>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#18181B] block mb-1.5">
            Batas Max Checkout (Extend)
          </label>
          <input
            type="date"
            value={maxCheckout}
            onChange={(e) => setMaxCheckout(e.target.value)}
            className="w-full h-10 px-3.5 rounded-[12px] border border-[#FBCFE8] bg-white text-xs font-semibold text-[#18181B] outline-none focus:border-[#EC4899] focus:ring-4 focus:ring-[#EC4899]/20"
          />
          <p className="text-[11px] text-[#71717A] mt-1">
            Tampil: {maxCheckout ? formatReadableDateTime(maxCheckout) : "-"}
          </p>
        </div>
      </div>

      {/* Status Bukti Pembayaran */}
      <div className="rounded-[12px] bg-[#FFF5FA]/70 border border-[#FBCFE8]/60 px-4 py-3 flex items-center justify-between text-xs">
        <span className="text-[#71717A] font-medium">Bukti pembayaran</span>
        <span className="text-[#18181B] font-semibold">
          {getProofStatusText()}
        </span>
      </div>

      {/* Footer Buttons */}
      <DialogFooter className="pt-2 flex flex-row items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={isSaving}
          className="px-4 py-2.5 rounded-[12px] border border-[#FBCFE8] bg-white hover:bg-[#FFF5FA] text-xs font-semibold text-[#71717A] hover:text-[#18181B] transition-all cursor-pointer"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] bg-[#EC4899] hover:bg-[#DB2777] disabled:opacity-60 text-white text-xs font-semibold shadow-xs hover:shadow-sm transition-all cursor-pointer"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Menyimpan...</span>
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Perubahan</span>
            </>
          )}
        </button>
      </DialogFooter>
    </form>
  );
};

export const EditTaxInvoiceModal: React.FC<EditTaxInvoiceModalProps> = ({
  item,
  open,
  onOpenChange,
  onSave,
}) => {
  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl rounded-[24px] p-6 sm:p-7 border border-[#FBCFE8] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-[#18181B] tracking-tight">
            Edit Tagihan Tax &middot; {item.invoiceNumber || item.id}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#71717A] mt-0.5">
            Ubah periode rilis, nominal total tax, deadline pembayaran, atau perpanjang batas max checkout.
          </DialogDescription>
        </DialogHeader>

        <EditTaxInvoiceForm
          key={item.id}
          item={item}
          onClose={() => onOpenChange(false)}
          onSave={onSave}
        />
      </DialogContent>
    </Dialog>
  );
};
