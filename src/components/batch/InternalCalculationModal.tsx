import React, { useState, useMemo } from "react";
import { AlertCircle, FileSpreadsheet } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  calculateBatchProfit,
  type BatchProfitInput,
} from "@/lib/calculations/batch-profit";

export type InternalCalculationValues = BatchProfitInput;

export interface BatchFinancialDefaults {
  countryCode?: "CH" | "KR" | "TH" | "JP" | "INA";
  totalHargaJual?: number;
  hargaTFSeller?: number;
  pemasukanTax?: number;
  tagihanPC?: number;
  tagihanFreebies?: number;
  hargaCOShopee?: number;
  feeNyelem?: number;
  feeRekap?: number;
}

export interface InternalCalculationSavePayload {
  batchNumber: string;
  labaBersih: number;
  pemasukanTax: number;
  tagihanPC: number;
  tagihanFreebies: number;
  hargaCOShopee: number;
  hargaTagihanWH: number;
  selisihTax: number;
  labaKotor: number;
}

interface InternalCalculationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batchNumber: string;
  initialLaba?: number | null;
  batchFinancials?: BatchFinancialDefaults;
  isArrivedINA?: boolean;
  onSave?: (payload: InternalCalculationSavePayload) => void;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(amount);
}

function getInitialValues(
  initialLaba?: number | null,
  batchFinancials?: BatchFinancialDefaults,
): InternalCalculationValues {
  const hasRealFinancials =
    batchFinancials &&
    (batchFinancials.totalHargaJual !== undefined ||
      batchFinancials.hargaTFSeller !== undefined ||
      batchFinancials.feeNyelem !== undefined ||
      batchFinancials.feeRekap !== undefined);

  if (hasRealFinancials) {
    return {
      countryCode: batchFinancials.countryCode,
      totalHargaJual: Math.round(batchFinancials.totalHargaJual ?? 0),
      hargaTFSeller: Math.round(batchFinancials.hargaTFSeller ?? 0),
      pemasukanTax: Math.round(batchFinancials.pemasukanTax ?? 0),
      tagihanPC: Math.round(batchFinancials.tagihanPC ?? 0),
      tagihanFreebies: Math.round(batchFinancials.tagihanFreebies ?? 0),
      hargaCOShopee: Math.round(batchFinancials.hargaCOShopee ?? 0),
      feeNyelem: Math.round(batchFinancials.feeNyelem ?? 0),
      feeRekap: Math.round(batchFinancials.feeRekap ?? 0),
    };
  }

  return {
    countryCode: batchFinancials?.countryCode,
    totalHargaJual: initialLaba && initialLaba > 0 ? Math.round(initialLaba) : 0,
    hargaTFSeller: 0,
    pemasukanTax: 0,
    tagihanPC: 0,
    tagihanFreebies: 0,
    hargaCOShopee: 0,
    feeNyelem: 0,
    feeRekap: 0,
  };
}

export const InternalCalculationModal: React.FC<
  InternalCalculationModalProps
> = ({
  open,
  onOpenChange,
  batchNumber,
  initialLaba,
  batchFinancials,
  isArrivedINA = false,
  onSave,
}) => {
  const [values, setValues] = useState<InternalCalculationValues>(() =>
    getInitialValues(initialLaba, batchFinancials),
  );

  const handleChange = (
    field: keyof InternalCalculationValues,
    val: number,
  ) => {
    setValues((prev) => ({
      ...prev,
      [field]: val,
    }));
  };

  const { selisihHarga, hargaTagihanWH, selisihTax, labaKotor, labaBersih } =
    useMemo(() => calculateBatchProfit(values), [values]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave?.({
      batchNumber,
      labaBersih,
      pemasukanTax: values.pemasukanTax,
      tagihanPC: values.tagihanPC,
      tagihanFreebies: values.tagihanFreebies,
      hargaCOShopee: values.hargaCOShopee,
      hargaTagihanWH,
      selisihTax,
      labaKotor,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl p-6 sm:p-7 gap-5 rounded-[24px] border-[#FBCFE8]/60 max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle className="text-xl font-bold text-[#18181B] tracking-tight">
              Internal Calculation &middot;{" "}
              <span className="text-[#EC4899]">{batchNumber}</span>
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-[#71717A] mt-0.5">
            Input biaya Warehouse &amp; Tax untuk menghitung laba bersih akhir batch (khusus Owner).
          </DialogDescription>
        </DialogHeader>

        {!isArrivedINA && (
          <div className="p-3.5 rounded-[14px] bg-amber-50/90 border border-amber-200/80 text-amber-900 text-xs flex items-start gap-2.5 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p>
              Status tracking batch ini belum mencapai{" "}
              <strong className="font-semibold text-amber-950">
                Arrived WH INA
              </strong>
              . Input Tagihan WH &amp; Tax sebaiknya difinalisasi setelah barang tiba di Indonesia.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-xs font-semibold text-[#18181B] mb-1.5 flex items-center justify-between">
                <span>Total Harga Jual (Pemasukan Buyer)</span>
                <span className="text-[10px] font-medium text-[#71717A] bg-zinc-100 px-1.5 py-0.5 rounded">
                  Dari Batch
                </span>
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#71717A]">
                  Rp
                </span>
                <Input
                  type="number"
                  value={values.totalHargaJual || 0}
                  readOnly
                  className="pl-9 h-10 rounded-[12px] border-[#FBCFE8]/70 bg-zinc-50 text-[#18181B] text-xs font-semibold tabular-nums cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#18181B] mb-1.5 flex items-center justify-between">
                <span>Harga TF Seller (Modal Barang)</span>
                <span className="text-[10px] font-medium text-[#71717A] bg-zinc-100 px-1.5 py-0.5 rounded">
                  Dari Batch
                </span>
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#71717A]">
                  Rp
                </span>
                <Input
                  type="number"
                  value={values.hargaTFSeller || 0}
                  readOnly
                  className="pl-9 h-10 rounded-[12px] border-[#FBCFE8]/70 bg-zinc-50 text-[#18181B] text-xs font-semibold tabular-nums cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
                Pemasukan Tax dari Buyer
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#71717A]">
                  Rp
                </span>
                <Input
                  type="number"
                  value={values.pemasukanTax || ""}
                  onChange={(e) =>
                    handleChange("pemasukanTax", Number(e.target.value))
                  }
                  className="pl-9 h-10 rounded-[12px] border-[#FBCFE8] focus-visible:ring-[#EC4899] text-xs font-medium"
                  placeholder="Misal: 3 pc × 7.000 = 21.000"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#18181B] mb-1.5 flex items-center justify-between">
                <span>Tagihan PC dari WH</span>
                <span className="text-[10px] font-medium text-[#EC4899] bg-[#FFF5FA] border border-[#FBCFE8] px-1.5 py-0.5 rounded">
                  Otomatis
                </span>
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#71717A]">
                  Rp
                </span>
                <Input
                  type="number"
                  value={values.tagihanPC || 0}
                  readOnly
                  className="pl-9 h-10 rounded-[12px] border-[#FBCFE8]/70 bg-zinc-50 text-[#18181B] text-xs font-semibold cursor-not-allowed"
                />
              </div>
              <p className="text-[10px] text-[#71717A] mt-1">
                Diambil otomatis dari distribusi menu Tagihan PC (WH).
              </p>
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
                Tagihan Freebies dari WH
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#71717A]">
                  Rp
                </span>
                <Input
                  type="number"
                  value={values.tagihanFreebies || ""}
                  onChange={(e) =>
                    handleChange("tagihanFreebies", Number(e.target.value))
                  }
                  className="pl-9 h-10 rounded-[12px] border-[#FBCFE8] focus-visible:ring-[#EC4899] text-xs font-medium"
                  placeholder="0"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
                Harga CO Shopee (Biaya Tambahan WH)
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#71717A]">
                  Rp
                </span>
                <Input
                  type="number"
                  value={values.hargaCOShopee || ""}
                  onChange={(e) =>
                    handleChange("hargaCOShopee", Number(e.target.value))
                  }
                  className="pl-9 h-10 rounded-[12px] border-[#FBCFE8] focus-visible:ring-[#EC4899] text-xs font-medium"
                  placeholder="0"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#18181B] mb-1.5 flex items-center justify-between">
                <span>Fee Admin Nyelem</span>
                <span className="text-[10px] font-medium text-[#71717A] bg-zinc-100 px-1.5 py-0.5 rounded">
                  Dari Batch
                </span>
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#71717A]">
                  Rp
                </span>
                <Input
                  type="number"
                  value={values.feeNyelem || 0}
                  readOnly
                  className="pl-9 h-10 rounded-[12px] border-[#FBCFE8]/70 bg-zinc-50 text-[#18181B] text-xs font-semibold tabular-nums cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#18181B] mb-1.5 flex items-center justify-between">
                <span>Fee Rekap Admin</span>
                <span className="text-[10px] font-medium text-[#71717A] bg-zinc-100 px-1.5 py-0.5 rounded">
                  Dari Batch
                </span>
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#71717A]">
                  Rp
                </span>
                <Input
                  type="number"
                  value={values.feeRekap || 0}
                  readOnly
                  className="pl-9 h-10 rounded-[12px] border-[#FBCFE8]/70 bg-zinc-50 text-[#18181B] text-xs font-semibold tabular-nums cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#FCE7F3]/70 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#18181B] uppercase tracking-wider">
                Ringkasan Kalkulasi
              </span>
              <span className="text-[11px] text-[#71717A] tabular-nums">
                {values.countryCode === "CH"
                  ? "Harga Tagihan ke WH (PC + Freebies): "
                  : "Harga Tagihan ke WH (PC + Freebies + CO Shopee): "}
                <strong className="text-[#18181B]">
                  Rp {formatRupiah(hargaTagihanWH)}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-[14px] bg-white border border-[#FCE7F3] space-y-1.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#71717A]">
                    Selisih harga
                  </span>
                  <Badge
                    variant="secondary"
                    className="text-[10px] px-1.5 py-0 h-4 bg-[#FFF5FA] text-[#EC4899]"
                  >
                    auto
                  </Badge>
                </div>
                <div className="text-base font-bold text-[#18181B] tabular-nums">
                  Rp {formatRupiah(selisihHarga)}
                </div>
                <div className="text-[11px] text-[#71717A] leading-tight">
                  Harga Jual &minus; TF Seller
                </div>
              </div>

              <div className="p-3.5 rounded-[14px] bg-white border border-[#FCE7F3] space-y-1.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#71717A]">
                    Selisih tax
                  </span>
                  <Badge
                    variant="secondary"
                    className="text-[10px] px-1.5 py-0 h-4 bg-[#FFF5FA] text-[#EC4899]"
                  >
                    auto
                  </Badge>
                </div>
                <div className="text-base font-bold text-[#18181B] tabular-nums">
                  Rp {formatRupiah(selisihTax)}
                </div>
                <div className="text-[11px] text-[#71717A] leading-tight">
                  {values.countryCode === "CH"
                    ? "Tax − (WH + CO Shopee)"
                    : "Tax Buyer − Biaya WH"}
                </div>
              </div>

              <div className="p-3.5 rounded-[14px] bg-white border border-[#FCE7F3] space-y-1.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#71717A]">
                    Laba kotor
                  </span>
                  <Badge
                    variant="secondary"
                    className="text-[10px] px-1.5 py-0 h-4 bg-[#FFF5FA] text-[#EC4899]"
                  >
                    auto
                  </Badge>
                </div>
                <div className="text-base font-bold text-[#18181B] tabular-nums">
                  Rp {formatRupiah(labaKotor)}
                </div>
                <div className="text-[11px] text-[#71717A] leading-tight">
                  Selisih Harga + Tax
                </div>
              </div>

              <div
                className={`p-3.5 rounded-[14px] border space-y-1.5 shadow-2xs transition-all ${
                  labaBersih >= 0
                    ? "bg-emerald-50/70 border-emerald-200"
                    : "bg-rose-50/70 border-rose-200"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold ${
                      labaBersih >= 0 ? "text-emerald-800" : "text-rose-800"
                    }`}
                  >
                    Laba bersih
                  </span>
                  <Badge
                    variant="secondary"
                    className={`text-[10px] px-1.5 py-0 h-4 ${
                      labaBersih >= 0
                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                        : "bg-rose-100 text-rose-800 border-rose-300"
                    }`}
                  >
                    final
                  </Badge>
                </div>
                <div
                  className={`text-[18px] font-black tabular-nums ${
                    labaBersih >= 0 ? "text-[#16A34A]" : "text-[#DC2626]"
                  }`}
                >
                  {labaBersih >= 0 ? "+ " : ""}Rp {formatRupiah(labaBersih)}
                </div>
                <div className="text-[11px] text-[#71717A] leading-tight">
                  Kotor &minus; Rekap &minus; Nyelem &minus; Freebies
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-10 px-4 rounded-[12px] border-[#FBCFE8] hover:bg-[#FFF5FA] text-xs font-semibold text-[#71717A]"
            >
              Batal
            </Button>
            <Button
              type="submit"
              className="h-10 px-5 rounded-[12px] bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-semibold shadow-sm gap-2 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Simpan Kalkulasi Internal</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default InternalCalculationModal;
