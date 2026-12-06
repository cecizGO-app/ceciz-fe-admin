import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Layers,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Calculator,
  Save,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

  // Preview distribusi proporsional (PRD Admin §6.3):
  // allocation_ratio = pcs_batch / total_pcs_semua_batch
  // allocated_amount = wh_invoice_total * allocation_ratio
  const previewAllocations = useMemo(() => {
    const numericTotal = Number(totalAmount) || 0;
    const picked = batches.filter((b) => selectedBatchIds.includes(b.id));
    const totalPcs = picked.reduce((sum, b) => sum + Math.max(1, b.totalPc), 0);

    return picked.map((b) => {
      const pcs = Math.max(1, b.totalPc);
      const ratio = totalPcs > 0 ? pcs / totalPcs : 0;
      return {
        batchId: b.id,
        batchCode: b.batchNumber,
        countryCode: b.countryCode,
        pcs,
        ratio,
        allocatedAmount: Math.round(numericTotal * ratio),
      };
    });
  }, [batches, selectedBatchIds, totalAmount]);

  const totalSelectedPcs = previewAllocations.reduce((s, a) => s + a.pcs, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericTotal = Number(totalAmount) || 0;
    if (numericTotal <= 0) {
      showToast("Masukkan total tagihan WH yang valid (> Rp 0).", "error");
      return;
    }
    if (selectedBatchIds.length === 0) {
      showToast("Pilih minimal 1 batch untuk menerima alokasi tagihan PC.", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const saved = await createWhInvoiceApi({
        whInvoiceTotal: numericTotal,
        invoiceDate,
        coveredBatchIds: selectedBatchIds,
        notes: notes.trim() || undefined,
      });
      setHistory((prev) => [saved, ...prev]);
      setTotalAmount("");
      setSelectedBatchIds([]);
      setNotes("");
      showToast(
        `Tagihan WH ${rp(numericTotal)} berhasil didistribusikan proporsional ke ${previewAllocations.length} batch!`,
      );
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

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-[#18181B]">
                  Pilih Batch Tercakup ({selectedBatchIds.length} dipilih) *
                </Label>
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

              <div className="max-h-56 overflow-y-auto rounded-[14px] border border-[#FCE7F3] divide-y divide-[#FCE7F3]/70">
                {batches.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#71717A]">
                    Belum ada batch tersedia.
                  </div>
                ) : (
                  batches.map((b) => {
                    const checked = selectedBatchIds.includes(b.id);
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
                            <span className="font-bold text-[#18181B]">
                              {b.batchNumber}
                            </span>
                            <span className="ml-2 text-[#71717A]">
                              {b.warehouseProxy} · {b.date}
                            </span>
                          </div>
                        </div>
                        <span className="font-semibold text-[#EC4899] shrink-0">
                          {Math.max(1, b.totalPc)} PC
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
              <div className="grid grid-cols-2 gap-3 p-3 rounded-[12px] bg-[#FFF5FA] border border-[#FBCFE8] text-xs">
                <div>
                  <span className="text-[11px] text-[#71717A] block">Total Tagihan WH</span>
                  <span className="font-extrabold text-[#18181B] text-sm">
                    {rp(Number(totalAmount) || 0)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#71717A] block">Total PC Tercakup</span>
                  <span className="font-extrabold text-[#EC4899] text-sm">
                    {totalSelectedPcs} PC ({previewAllocations.length} batch)
                  </span>
                </div>
              </div>

              <div className="rounded-[12px] border border-[#FCE7F3] overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#FFF5FA]/60">
                      <TableHead className="text-[11px] font-bold">Batch</TableHead>
                      <TableHead className="text-[11px] font-bold text-right">PC</TableHead>
                      <TableHead className="text-[11px] font-bold text-right">Proporsi</TableHead>
                      <TableHead className="text-[11px] font-bold text-right">Alokasi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewAllocations.map((a) => (
                      <TableRow key={a.batchId} className="text-xs">
                        <TableCell className="font-bold text-[#18181B]">{a.batchCode}</TableCell>
                        <TableCell className="text-right text-[#71717A]">{a.pcs}</TableCell>
                        <TableCell className="text-right text-[#71717A]">
                          {(a.ratio * 100).toFixed(1)}%
                        </TableCell>
                        <TableCell className="text-right font-bold text-[#EC4899]">
                          {rp(a.allocatedAmount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Riwayat Tagihan WH */}
      <Card className="p-5 sm:p-6 rounded-[24px] border border-[#FBCFE8]/60 bg-white shadow-2xs space-y-4">
        <h2 className="text-base font-bold text-[#18181B]">
          Riwayat Tagihan PC Multi-Batch
        </h2>
        {history.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#71717A] border border-dashed border-[#FBCFE8] rounded-[14px] bg-[#FFF5FA]/20">
            Belum ada riwayat tagihan WH multi-batch yang tersimpan.
          </div>
        ) : (
          <div className="rounded-[14px] border border-[#FCE7F3] overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#FFF5FA]">
                  <TableHead className="text-[11px] font-bold uppercase">Tanggal</TableHead>
                  <TableHead className="text-[11px] font-bold uppercase">Total Tagihan WH</TableHead>
                  <TableHead className="text-[11px] font-bold uppercase">Distribusi Batch</TableHead>
                  <TableHead className="text-[11px] font-bold uppercase">Catatan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((rec) => (
                  <TableRow key={rec.id} className="text-xs">
                    <TableCell className="font-medium text-[#71717A] whitespace-nowrap">
                      {rec.invoiceDate}
                    </TableCell>
                    <TableCell className="font-bold text-[#18181B] whitespace-nowrap">
                      {rp(rec.whInvoiceTotal)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        {rec.allocations.map((a, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF5FA] border border-[#FBCFE8] text-[11px] font-semibold text-[#18181B]"
                          >
                            <span className="text-[#EC4899]">
                              {batchCodeById.get(a.batchId) || a.batchCode}
                            </span>
                            <span>{rp(a.allocatedAmount)}</span>
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-[#71717A]">{rec.notes || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
};

export default WhInvoicesPage;
