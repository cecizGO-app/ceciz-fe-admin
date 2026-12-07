import React, { useState } from "react";
import {
  X,
  Calendar,
  Check,
  ChevronDown,
  Download,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatRupiah } from "./formatters";
import type {
  BatchOptionForProfit,
  ProfitPeriodFormData,
} from "@/types/reports";

interface LabaGoFormCardProps {
  formData: ProfitPeriodFormData;
  onChange: (newData: Partial<ProfitPeriodFormData>) => void;
  availableBatches: BatchOptionForProfit[];
  onSyncPackingFromCashflow?: () => Promise<void> | void;
  isSyncingPacking?: boolean;
  onToggleDoneLaba?: (batchId: string, doneLaba: boolean) => Promise<void> | void;
}

export const LabaGoFormCard: React.FC<LabaGoFormCardProps> = ({
  formData,
  onChange,
  availableBatches,
  onSyncPackingFromCashflow,
  isSyncingPacking = false,
  onToggleDoneLaba,
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [showDoneLabaBatches, setShowDoneLabaBatches] = useState(false);

  const visibleBatches = showDoneLabaBatches
    ? availableBatches
    : availableBatches.filter((b) => !b.doneLaba);

  const doneLabaCount = availableBatches.filter((b) => b.doneLaba).length;

  const selectedBatches = availableBatches.filter((b) =>
    formData.selectedBatchIds.includes(b.id),
  );

  const totalSelectedLaba = selectedBatches.reduce(
    (sum, b) => sum + (b.labaAmount || 0),
    0,
  );

  const totalSplitPercent =
    (Number(formData.adminASplit) || 0) +
    (Number(formData.adminBSplit) || 0) +
    (Number(formData.savingsPercent) || 0);
  const isOverSplit = totalSplitPercent > 100;

  const handleToggleBatch = (batchId: string) => {
    const isSelected = formData.selectedBatchIds.includes(batchId);
    const updated = isSelected
      ? formData.selectedBatchIds.filter((id) => id !== batchId)
      : [...formData.selectedBatchIds, batchId];
    onChange({ selectedBatchIds: updated });
  };

  const handleRemoveBatch = (batchId: string) => {
    onChange({
      selectedBatchIds: formData.selectedBatchIds.filter(
        (id) => id !== batchId,
      ),
    });
  };

  return (
    <Card className="rounded-[20px] border border-[#FBCFE8]/60 shadow-xs bg-white">
      <CardHeader className="pb-3 border-b border-[#FBCFE8]/30">
        <CardTitle className="text-[17px] font-bold text-[#18181B] tracking-tight">
          Input Laba per Periode
        </CardTitle>
        <CardDescription className="text-xs text-[#71717A] leading-relaxed">
          Pilih batch yang belum ditandai DONE LABA untuk direkap laba bersih dan
          pembagian hasilnya.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {/* Row 1: Nama Periode & Tanggal */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
              Nama periode
            </Label>
            <Input
              type="text"
              value={formData.periodName}
              onChange={(e) => onChange({ periodName: e.target.value })}
              placeholder="Contoh: Periode April 2026"
              className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899]"
            />
          </div>

          <div>
            <Label className="text-xs font-semibold text-[#18181B] mb-1.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#EC4899]" />
              Dari tanggal
            </Label>
            <Input
              type="date"
              value={formData.startDate}
              onChange={(e) => onChange({ startDate: e.target.value })}
              className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899]"
            />
          </div>

          <div>
            <Label className="text-xs font-semibold text-[#18181B] mb-1.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#EC4899]" />
              Sampai tanggal
            </Label>
            <Input
              type="date"
              value={formData.endDate}
              onChange={(e) => onChange({ endDate: e.target.value })}
              className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899]"
            />
          </div>
        </div>

        {/* Row 2: Batch Selector with Multi-select & DONE LABA toggle */}
        <div>
          <div className="flex items-center justify-between mb-1.5 gap-2">
            <Label className="text-xs font-semibold text-[#18181B]">
              Batch Aktif Laba ({visibleBatches.length})
            </Label>
            {doneLabaCount > 0 && (
              <button
                type="button"
                onClick={() => setShowDoneLabaBatches((v) => !v)}
                className="text-[11px] font-medium text-[#71717A] hover:text-[#EC4899] cursor-pointer"
              >
                {showDoneLabaBatches
                  ? "Sembunyikan DONE LABA"
                  : `Tampilkan ${doneLabaCount} batch DONE LABA`}
              </button>
            )}
          </div>

          <DropdownMenu open={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="w-full flex items-center justify-between px-3.5 h-11 rounded-[12px] border-[#FBCFE8] bg-white text-xs hover:border-[#EC4899] transition-all shadow-2xs group font-normal cursor-pointer"
              >
                <span className="font-medium text-[#18181B] tabular-nums">
                  {selectedBatches.length > 0
                    ? `${selectedBatches.length} batch dipilih · ${formatRupiah(
                        totalSelectedLaba,
                      )}`
                    : "Pilih batch untuk rekap laba..."}
                </span>
                <ChevronDown className="w-4 h-4 text-[#71717A] group-hover:text-[#EC4899] transition-transform" />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="start"
              className="w-[calc(100vw-3rem)] sm:w-[460px] p-2 rounded-[14px] border-[#FBCFE8] shadow-lg max-h-64 overflow-y-auto"
            >
              <div className="px-2 py-1 text-[11px] font-semibold text-[#71717A] uppercase tracking-wider">
                Daftar Batch Siap Rekap Laba
              </div>
              {visibleBatches.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-[#71717A]">
                  Tidak ada batch aktif yang tersedia pada filter ini.
                </div>
              ) : (
                visibleBatches.map((batch) => {
                  const isSelected = formData.selectedBatchIds.includes(
                    batch.id,
                  );
                  return (
                    <DropdownMenuItem
                      key={batch.id}
                      onSelect={(e) => {
                        e.preventDefault();
                        handleToggleBatch(batch.id);
                      }}
                      className="flex items-center justify-between px-3 py-2 rounded-[10px] cursor-pointer hover:bg-[#FFF5FA]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? "bg-[#EC4899] border-[#EC4899] text-white"
                              : "border-[#FBCFE8] bg-white"
                          }`}
                        >
                          {isSelected && (
                            <Check className="w-3 h-3 stroke-[3]" />
                          )}
                        </div>
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0 h-4 font-bold border-zinc-200 shrink-0"
                        >
                          {batch.countryCode}
                        </Badge>
                        <span className="text-xs font-semibold text-[#18181B]">
                          {batch.batchNumber}
                        </span>
                        <span className="text-[11px] text-[#71717A] tabular-nums">
                          ({batch.totalPc} pcs)
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            batch.labaAmount >= 0
                              ? "text-emerald-600"
                              : "text-rose-600"
                          }`}
                        >
                          {formatRupiah(batch.labaAmount)}
                        </span>
                        {batch.doneLaba && (
                          <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-semibold">
                            DONE
                          </span>
                        )}
                      </div>
                    </DropdownMenuItem>
                  );
                })
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Selected Badges display under dropdown */}
          {selectedBatches.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap mt-2.5">
              {selectedBatches.map((batch) => (
                <div
                  key={batch.id}
                  className="inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-[10px] bg-[#FFF5FA] border border-[#FBCFE8] text-xs shadow-2xs"
                >
                  <span className="font-bold text-[10px] text-[#EC4899] uppercase">
                    {batch.countryCode}
                  </span>
                  <span className="font-semibold text-[#18181B]">
                    {batch.batchNumber}
                  </span>
                  <span className="text-[#71717A] text-[11px] tabular-nums">
                    · {formatRupiah(batch.labaAmount)}
                  </span>
                  {onToggleDoneLaba && !batch.doneLaba && (
                    <button
                      type="button"
                      onClick={() => onToggleDoneLaba(batch.id, true)}
                      className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 rounded cursor-pointer"
                      title="Centang DONE LABA agar batch diarsipkan dari daftar laba aktif"
                    >
                      DONE
                    </button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => handleRemoveBatch(batch.id)}
                    className="size-4 p-0 ml-0.5 rounded-full text-[#71717A] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title={`Hapus ${batch.batchNumber}`}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Row 3: Biaya Operasional (Bahan Packing & Pengeluaran Lain) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1.5 gap-2">
              <Label className="text-xs font-semibold text-[#18181B]">
                Total beli bahan packing (Rp)
              </Label>
              {onSyncPackingFromCashflow && (
                <button
                  type="button"
                  disabled={isSyncingPacking}
                  onClick={onSyncPackingFromCashflow}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#EC4899] hover:text-[#DB2777] cursor-pointer disabled:opacity-50"
                  title="Tarik otomatis total biaya packing dari Cashflow sesuai rentang tanggal"
                >
                  {isSyncingPacking ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Download className="w-3 h-3" />
                  )}
                  <span>Dari Cashflow</span>
                </button>
              )}
            </div>
            <Input
              type="number"
              min={0}
              value={formData.packingExpense || ""}
              onChange={(e) =>
                onChange({ packingExpense: Number(e.target.value) || 0 })
              }
              placeholder="0"
              className="h-10 text-xs tabular-nums rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899]"
            />
          </div>

          <div>
            <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
              Pengeluaran lain (Rp)
            </Label>
            <Input
              type="number"
              min={0}
              value={formData.otherExpense || ""}
              onChange={(e) =>
                onChange({ otherExpense: Number(e.target.value) || 0 })
              }
              placeholder="0"
              className="h-10 text-xs tabular-nums rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899]"
            />
          </div>
        </div>

        {/* Row 4: Keterangan Pengeluaran Lain */}
        <div>
          <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
            Keterangan pengeluaran lain
          </Label>
          <Input
            type="text"
            value={formData.otherExpenseNotes}
            onChange={(e) => onChange({ otherExpenseNotes: e.target.value })}
            placeholder="Contoh: desain logo commis, toploader extra"
            className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899]"
          />
        </div>

        {/* Row 5: Pembagian Gaji Admin A (%) & Admin B (%) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
              Pembagian Gaji Admin A (%)
            </Label>
            <Input
              type="number"
              min={0}
              max={100}
              value={formData.adminASplit}
              onChange={(e) =>
                onChange({ adminASplit: Number(e.target.value) || 0 })
              }
              placeholder="70"
              className="h-10 text-xs tabular-nums rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899]"
            />
          </div>

          <div>
            <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
              Pembagian Gaji Admin B (%)
            </Label>
            <Input
              type="number"
              min={0}
              max={100}
              value={formData.adminBSplit}
              onChange={(e) =>
                onChange({ adminBSplit: Number(e.target.value) || 0 })
              }
              placeholder="20"
              className="h-10 text-xs tabular-nums rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899]"
            />
          </div>
        </div>

        {/* Row 6: Sisihan Tabungan GO (%) & Keterangan Periode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label className="text-xs font-semibold text-[#18181B]">
                Sisihan Tabungan GO (%)
              </Label>
              <span
                className={`text-[10px] font-bold tabular-nums ${
                  isOverSplit ? "text-rose-600" : "text-[#71717A]"
                }`}
              >
                Total: {totalSplitPercent}%
              </span>
            </div>
            <Input
              type="number"
              min={0}
              max={100}
              value={formData.savingsPercent}
              onChange={(e) =>
                onChange({ savingsPercent: Number(e.target.value) || 0 })
              }
              placeholder="10"
              className="h-10 text-xs tabular-nums rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899]"
            />
          </div>

          <div>
            <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
              Keterangan Periode
            </Label>
            <Input
              type="text"
              value={formData.periodNotes}
              onChange={(e) => onChange({ periodNotes: e.target.value })}
              placeholder="Catatan penutupan periode (opsional)"
              className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899]"
            />
          </div>
        </div>

        {isOverSplit && (
          <div className="p-2.5 rounded-[10px] bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>
              Total persentase pembagian ({totalSplitPercent}%) melebihi 100%.
              Mohon sesuaikan sebelum menyimpan periode.
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
