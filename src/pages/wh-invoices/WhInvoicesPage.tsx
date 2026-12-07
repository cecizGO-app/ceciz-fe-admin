import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Layers,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Calculator,
  Save,
  Search,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TablePagination } from "@/components/verification/TablePagination";
import {
  getBatchesApi,
  mapBackendBatchToFrontend,
} from "@/services/batch.service";
import {
  getWhInvoicesApi,
  createWhInvoiceApi,
  type WhInvoiceRecord,
} from "@/services/wh-invoice.service";
import type { BatchItem } from "@/types/batch";

const rp = (n: number) =>
  "Rp " + new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.round(n));

const HISTORY_PAGE_SIZE = 10;

export const WhInvoicesPage: React.FC = () => {
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [history, setHistory] = useState<WhInvoiceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [backendNotice, setBackendNotice] = useState<string | null>(null);

  // Form state
  const [totalAmount, setTotalAmount] = useState<string>("");
  const [invoiceDate, setInvoiceDate] = useState<string>(
    () => new Date().toISOString().split("T")[0],
  );
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");

  // Batch selector filters
  const [batchSearch, setBatchSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [hideDoneLaba, setHideDoneLaba] = useState(true);

  const [historyPage, setHistoryPage] = useState(1);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setBackendNotice(null);
    try {
      const [batchesRes, whRes] = await Promise.allSettled([
        getBatchesApi(),
        getWhInvoicesApi(),
      ]);

      if (batchesRes.status === "fulfilled") {
        setBatches(batchesRes.value.map(mapBackendBatchToFrontend));
      }

      if (whRes.status === "fulfilled") {
        setHistory(whRes.value);
      } else {
        setBackendNotice(
          whRes.reason instanceof Error
            ? whRes.reason.message
            : "Riwayat Tagihan PC belum tersedia di backend.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleBatchSelection = (batchId: string) => {
    setSelectedBatchIds((prev) =>
      prev.includes(batchId)
        ? prev.filter((id) => id !== batchId)
        : [...prev, batchId],
    );
  };

  const filteredBatches = useMemo(() => {
    const q = batchSearch.trim().toLowerCase();
    return batches.filter((b) => {
      if (hideDoneLaba && b.doneLaba && !selectedBatchIds.includes(b.id)) {
        return false;
      }
      if (countryFilter !== "ALL" && b.countryCode !== countryFilter) {
        return false;
      }
      if (
        q &&
        !b.batchNumber.toLowerCase().includes(q) &&
        !b.warehouseProxy.toLowerCase().includes(q) &&
        !b.date.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [batches, batchSearch, countryFilter, hideDoneLaba, selectedBatchIds]);

  // Preview distribusi proporsional (100% identik dengan Backend wh-invoices.service.ts):
  // - Memakai b.totalPc aktual (tidak memaksa 0 PC menjadi 1 PC)
  // - Batch terakhir memakai sisa (whInvoiceTotal - allocatedSoFar) agar total alokasi selalu tepat 100%
  const previewAllocations = useMemo(() => {
    const numericTotal = Math.round(Number(totalAmount) || 0);
    const picked = batches.filter((b) => selectedBatchIds.includes(b.id));
    if (picked.length === 0) return [];

    const grandTotalPcs = picked.reduce((sum, b) => sum + Math.max(0, b.totalPc), 0);
    let allocatedSoFar = 0;

    return picked.map((b, idx) => {
      const pcs = Math.max(0, b.totalPc);
      const isLast = idx === picked.length - 1;
      const ratio =
        grandTotalPcs > 0 ? pcs / grandTotalPcs : 1 / picked.length;

      let allocatedAmount: number;
      if (numericTotal <= 0) {
        allocatedAmount = 0;
      } else if (isLast) {
        allocatedAmount = Math.round(numericTotal - allocatedSoFar);
      } else if (grandTotalPcs > 0) {
        allocatedAmount = Math.round((numericTotal * pcs) / grandTotalPcs);
        allocatedSoFar += allocatedAmount;
      } else {
        allocatedAmount = Math.round(numericTotal / picked.length);
        allocatedSoFar += allocatedAmount;
      }

      return {
        batchId: b.id,
        batchCode: b.batchNumber,
        countryCode: b.countryCode,
        pcs,
        ratio,
        allocatedAmount,
        existingTagihanPc: b.tagihanPc ?? 0,
      };
    });
  }, [batches, selectedBatchIds, totalAmount]);

  const totalSelectedPcs = previewAllocations.reduce((s, a) => s + a.pcs, 0);
  const totalPreviewAllocated = previewAllocations.reduce(
    (s, a) => s + a.allocatedAmount,
    0,
  );
  const batchesToOverwrite = previewAllocations.filter(
    (a) => a.existingTagihanPc > 0,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericTotal = Math.round(Number(totalAmount) || 0);
    if (numericTotal <= 0) {
      showToast("Masukkan total tagihan WH yang valid (> Rp 0).", "error");
      return;
    }
    if (selectedBatchIds.length === 0) {
      showToast("Pilih minimal 1 batch untuk menerima alokasi tagihan PC.", "error");
      return;
    }

    const summaryLines = previewAllocations
      .map((a) => `• ${a.batchCode} (${a.pcs} PC): ${rp(a.allocatedAmount)}`)
      .join("\n");
    const overwriteWarning =
      batchesToOverwrite.length > 0
        ? `\n\nPERHATIAN: ${batchesToOverwrite.length} batch sudah memiliki Tagihan PC sebelumnya (${batchesToOverwrite
            .map((a) => `${a.batchCode}: ${rp(a.existingTagihanPc)}`)
            .join(", ")}) dan nilainya akan ditimpa.`
        : "";

    const confirmed = window.confirm(
      `Konfirmasi simpan & distribusikan Tagihan WH sebesar ${rp(numericTotal)} ke ${previewAllocations.length} batch?\n\n${summaryLines}${overwriteWarning}`,
    );
    if (!confirmed) return;

    setIsSubmitting(true);
    try {
      await createWhInvoiceApi({
        whInvoiceTotal: numericTotal,
        invoiceDate,
        coveredBatchIds: selectedBatchIds,
        notes: notes.trim() || undefined,
      });
      setTotalAmount("");
      setSelectedBatchIds([]);
      setNotes("");
      setHistoryPage(1);
      showToast(
        `Tagihan WH ${rp(numericTotal)} berhasil didistribusikan proporsional ke ${previewAllocations.length} batch!`,
      );
      await loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan Tagihan PC Multi-Batch.",
        "error",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const batchCodeById = useMemo(() => {
    const map = new Map<string, string>();
    batches.forEach((b) => map.set(b.id, b.batchNumber));
    return map;
  }, [batches]);

  return (
    <div className="space-y-6 pb-12">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-[12px] shadow-lg text-xs font-semibold animate-in fade-in slide-in-from-bottom-2 duration-150 ${
            toast.type === "error"
              ? "bg-rose-600 text-white"
              : "bg-[#18181B] text-white"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle className="w-4 h-4 text-rose-100 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <nav className="flex items-center gap-1.5 text-xs text-[#71717A] mb-1">
            <span>Operasional</span>
            <span>&gt;</span>
            <span className="text-[#EC4899] font-medium">Tagihan PC Multi-Batch</span>
          </nav>
          <h1 className="text-[24px] sm:text-[30px] font-bold text-[#18181B] tracking-tight">
            Tagihan PC Multi-Batch (WH)
          </h1>
          <p className="text-xs sm:text-[14px] text-[#71717A] mt-1 leading-relaxed">
            Input tagihan Warehouse untuk beberapa batch sekaligus dan bagi biaya secara proporsional.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={loadData}
          disabled={isLoading}
          className="h-10 sm:h-11 px-3.5 rounded-[12px] border-[#FBCFE8] bg-white hover:bg-[#FFF5FA] text-xs font-semibold text-[#71717A] hover:text-[#EC4899] gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#EC4899] ${isLoading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {backendNotice && (
        <div className="p-3.5 rounded-[14px] bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>Info:</strong> {backendNotice} Preview pembagian biaya tetap bisa dihitung di bawah dan siap disimpan setelah tersedia di server.
          </div>
        </div>
      )}

      {/* 2-Column Layout: Form Input & Live Proportional Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Input Form (7 cols) */}
        <Card className="lg:col-span-7 p-5 sm:p-6 rounded-[24px] border border-[#FBCFE8]/60 bg-white shadow-2xs space-y-5">
          <div className="flex items-center gap-2.5 border-b border-[#FCE7F3] pb-3">
            <div className="w-9 h-9 rounded-[12px] bg-[#FFF5FA] border border-[#FBCFE8] flex items-center justify-center text-[#EC4899]">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#18181B]">
                Input Tagihan Warehouse
              </h2>
              <p className="text-[11px] text-[#71717A]">
                Pilih batch-batch yang dicakup tagihan WH untuk menghitung proporsi otomatis
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#18181B]">
                  Total Tagihan PC dari WH (Rp) *
                </Label>
                <Input
                  type="number"
                  min={0}
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  placeholder="Contoh: 1250000"
                  className="h-10 rounded-[10px] border-[#FBCFE8] text-xs font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#18181B]">
                  Tanggal Tagihan WH *
                </Label>
                <Input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="h-10 rounded-[10px] border-[#FBCFE8] text-xs"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <Label className="text-xs font-semibold text-[#18181B]">
                  Pilih Batch Tercakup ({selectedBatchIds.length} dipilih) *
                </Label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[#71717A] cursor-pointer">
                    <Checkbox
                      checked={hideDoneLaba}
                      onCheckedChange={(v) => setHideDoneLaba(Boolean(v))}
                    />
                    <span>Hanya batch aktif</span>
                  </label>
                  {selectedBatchIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedBatchIds([])}
                      className="text-[11px] font-semibold text-[#EC4899] hover:underline cursor-pointer"
                    >
                      Reset pilihan
                    </button>
                  )}
                </div>
              </div>

              {/* Search & Country filter for batch selector */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    type="text"
                    value={batchSearch}
                    onChange={(e) => setBatchSearch(e.target.value)}
                    placeholder="Cari kode batch atau nama WH..."
                    className="h-9 pl-8 rounded-[10px] border-[#FCE7F3] text-xs"
                  />
                </div>
                <Select value={countryFilter} onValueChange={setCountryFilter}>
                  <SelectTrigger className="h-9 w-full sm:w-[140px] rounded-[10px] border-[#FCE7F3] text-xs bg-white">
                    <SelectValue placeholder="Semua Negara" />
                  </SelectTrigger>
                  <SelectContent className="rounded-[12px] border-[#FBCFE8]">
                    <SelectItem value="ALL" className="text-xs">Semua Negara</SelectItem>
                    <SelectItem value="CH" className="text-xs">China (CH)</SelectItem>
                    <SelectItem value="KR" className="text-xs">Korea (KR)</SelectItem>
                    <SelectItem value="TH" className="text-xs">Thailand (TH)</SelectItem>
                    <SelectItem value="JP" className="text-xs">Jepang (JP)</SelectItem>
                    <SelectItem value="INA" className="text-xs">Indonesia (INA)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="max-h-56 overflow-y-auto rounded-[14px] border border-[#FCE7F3] divide-y divide-[#FCE7F3]/70">
                {filteredBatches.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#71717A]">
                    Tidak ada batch yang cocok dengan filter.
                  </div>
                ) : (
                  filteredBatches.map((b) => {
                    const checked = selectedBatchIds.includes(b.id);
                    const hasExistingWh = (b.tagihanPc ?? 0) > 0;
                    return (
                      <label
                        key={b.id}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs cursor-pointer transition-colors ${
                          checked ? "bg-[#FFF5FA]" : "hover:bg-[#FFF5FA]/40"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => toggleBatchSelection(b.id)}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-[#18181B]">
                                {b.batchNumber}
                              </span>
                              {hasExistingWh && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-800 tabular-nums">
                                  WH: {rp(b.tagihanPc ?? 0)}
                                </span>
                              )}
                              {b.doneLaba && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-600">
                                  Done Laba
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-[#71717A] block truncate">
                              {b.warehouseProxy} · {b.date}
                            </span>
                          </div>
                        </div>
                        <span className="font-semibold text-[#EC4899] shrink-0 tabular-nums">
                          {Math.max(0, b.totalPc)} PC
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#18181B]">
                Catatan (Opsional)
              </Label>
              <Textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Tagihan cargo laut WH Guangzhou box #14 + #15"
                className="rounded-[10px] border-[#FBCFE8] text-xs resize-none"
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                disabled={isSubmitting || selectedBatchIds.length === 0 || !(Number(totalAmount) > 0)}
                className="h-10 px-5 rounded-[12px] bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-semibold gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>
                  {isSubmitting ? "Menyimpan..." : "Simpan & Distribusikan ke Batch"}
                </span>
              </Button>
            </div>
          </form>
        </Card>

        {/* Right: Live Proportional Distribution Preview (5 cols) */}
        <Card className="lg:col-span-5 p-5 sm:p-6 rounded-[24px] border border-[#FBCFE8]/60 bg-white shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-[#FCE7F3] pb-3">
            <div className="w-9 h-9 rounded-[12px] bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#18181B]">
                Preview Distribusi Proporsional
              </h2>
              <p className="text-[11px] text-[#71717A]">
                Alokasi = Total Tagihan × (PC Batch ÷ Total PC)
              </p>
            </div>
          </div>

          {previewAllocations.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#71717A] rounded-[14px] border border-dashed border-[#FBCFE8] bg-[#FFF5FA]/30 px-4">
              Pilih minimal 1 batch dan masukkan total tagihan WH untuk melihat simulasi pembagian biaya per batch.
            </div>
          ) : (
            <div className="space-y-3">
              {batchesToOverwrite.length > 0 && (
                <div className="p-3 rounded-[12px] bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>{batchesToOverwrite.length} batch sudah punya Tagihan PC WH</strong> (
                    {batchesToOverwrite.map((a) => a.batchCode).join(", ")}). Menyimpan tagihan baru akan <strong>menimpa</strong> nilai lama pada batch tersebut.
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 p-3 rounded-[12px] bg-[#FFF5FA] border border-[#FBCFE8] text-xs">
                <div>
                  <span className="text-[11px] text-[#71717A] block">Total Tagihan WH</span>
                  <span className="font-extrabold text-[#18181B] text-sm tabular-nums">
                    {rp(Number(totalAmount) || 0)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#71717A] block">Total PC Tercakup</span>
                  <span className="font-extrabold text-[#EC4899] text-sm tabular-nums">
                    {totalSelectedPcs} PC ({previewAllocations.length} batch)
                  </span>
                </div>
              </div>

              <div className="rounded-[14px] border border-[#FCE7F3] overflow-hidden bg-white">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#FFF5FA]/60 border-b border-[#FCE7F3] hover:bg-[#FFF5FA]/60">
                      <TableHead className="py-3 pl-4 pr-3 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                        Batch
                      </TableHead>
                      <TableHead className="py-3 px-3 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-right">
                        PC
                      </TableHead>
                      <TableHead className="py-3 px-3 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-right">
                        Proporsi
                      </TableHead>
                      <TableHead className="py-3 pl-3 pr-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-right">
                        Alokasi
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewAllocations.map((a) => (
                      <TableRow
                        key={a.batchId}
                        className="border-b border-[#FCE7F3]/80 hover:bg-[#FFF5FA]/40 transition-colors"
                      >
                        <TableCell className="py-3 pl-4 pr-3 text-xs font-bold text-[#18181B]">
                          {a.batchCode}
                        </TableCell>
                        <TableCell className="py-3 px-3 text-xs text-right text-[#52525B] tabular-nums">
                          {a.pcs}
                        </TableCell>
                        <TableCell className="py-3 px-3 text-xs text-right text-[#52525B] tabular-nums">
                          {(a.ratio * 100).toFixed(1)}%
                        </TableCell>
                        <TableCell className="py-3 pl-3 pr-4 text-xs text-right font-bold text-[#EC4899] tabular-nums">
                          {rp(a.allocatedAmount)}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="bg-[#FFF5FA]/40 hover:bg-[#FFF5FA]/40 border-t border-[#FCE7F3]">
                      <TableCell className="py-2.5 pl-4 pr-3 text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
                        Total
                      </TableCell>
                      <TableCell className="py-2.5 px-3 text-xs text-right font-bold text-[#18181B] tabular-nums">
                        {totalSelectedPcs}
                      </TableCell>
                      <TableCell className="py-2.5 px-3 text-xs text-right font-bold text-[#18181B] tabular-nums">
                        100.0%
                      </TableCell>
                      <TableCell className="py-2.5 pl-3 pr-4 text-xs text-right font-extrabold text-[#18181B] tabular-nums">
                        {rp(totalPreviewAllocated)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Riwayat Tagihan WH */}
      <Card className="p-5 sm:p-6 rounded-[24px] border border-[#FBCFE8]/50 bg-white shadow-2xs space-y-4">
        <h2 className="text-base font-bold text-[#18181B]">
          Riwayat Tagihan PC Multi-Batch
        </h2>
        {history.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#71717A] border border-dashed border-[#FBCFE8] rounded-[14px] bg-[#FFF5FA]/20">
            Belum ada riwayat tagihan WH multi-batch yang tersimpan.
          </div>
        ) : (
          (() => {
            const totalHistoryPages = Math.max(
              1,
              Math.ceil(history.length / HISTORY_PAGE_SIZE),
            );
            const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
            const historyStart = (safeHistoryPage - 1) * HISTORY_PAGE_SIZE + 1;
            const historyEnd = Math.min(
              safeHistoryPage * HISTORY_PAGE_SIZE,
              history.length,
            );
            const paginatedHistory = history.slice(
              (safeHistoryPage - 1) * HISTORY_PAGE_SIZE,
              safeHistoryPage * HISTORY_PAGE_SIZE,
            );

            return (
              <div className="rounded-[14px] border border-[#FCE7F3] overflow-hidden bg-white">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#FFF5FA]/60 border-b border-[#FCE7F3] hover:bg-[#FFF5FA]/60">
                      <TableHead className="py-3.5 pl-5 pr-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                        Tanggal
                      </TableHead>
                      <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                        Total Tagihan WH
                      </TableHead>
                      <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                        Distribusi Batch
                      </TableHead>
                      <TableHead className="py-3.5 pl-4 pr-5 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                        Catatan
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedHistory.map((rec) => (
                      <TableRow
                        key={rec.id}
                        className="border-b border-[#FCE7F3]/80 last:border-b-0 hover:bg-[#FFF5FA]/40 transition-colors"
                      >
                        <TableCell className="py-3.5 pl-5 pr-4 text-[13px] font-medium text-[#52525B] whitespace-nowrap">
                          {rec.invoiceDate}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-[13px] font-bold text-[#18181B] whitespace-nowrap tabular-nums">
                          {rp(rec.whInvoiceTotal)}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 whitespace-normal">
                          <div className="flex flex-wrap gap-1.5">
                            {rec.allocations.map((a, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFF5FA] border border-[#FBCFE8] text-xs font-semibold text-[#18181B]"
                              >
                                <span className="text-[#EC4899]">
                                  {batchCodeById.get(a.batchId) || a.batchCode}
                                </span>
                                <span>{rp(a.allocatedAmount)}</span>
                              </span>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="py-3.5 pl-4 pr-5 text-[13px] text-[#3F3F46] whitespace-normal">
                          {rec.notes || "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <TablePagination
                  currentPage={safeHistoryPage}
                  totalPages={totalHistoryPages}
                  startIndex={historyStart}
                  endIndex={historyEnd}
                  totalCount={history.length}
                  itemLabel="tagihan WH"
                  onPageChange={setHistoryPage}
                />
              </div>
            );
          })()
        )}
      </Card>
    </div>
  );
};

export default WhInvoicesPage;
