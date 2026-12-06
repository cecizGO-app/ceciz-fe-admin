import React, { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router";
import { FileSpreadsheet, FileText, Check, AlertCircle } from "lucide-react";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  FinancialKpiCards,
  FinancialFilterBar,
  LabaGoFormCard,
  LabaGoSummaryCard,
  LabaGoHistoryTable,
  ProfitOverviewChart,
  AdminSalaryTab,
  PaymentSummaryTab,
} from "@/components/reports";
import { reportsService } from "@/services/reports.service";
import type {
  FinancialTab,
  ProfitPeriodFormData,
  AdminFeePeriodRecord,
} from "@/types/reports";

export const FinancialReportsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // URL state sync for tab (defaults to 'laba-go')
  const activeTab = (searchParams.get("tab") as FinancialTab) || "laba-go";

  // Filter state for Laba GO
  const [searchQuery, setSearchQuery] = useState("");
  const [periodFilter, setPeriodFilter] = useState("ALL");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [batchFilter, setBatchFilter] = useState("ALL");

  // Toast feedback
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToast({ type, text });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  // Default form dates mengikuti bulan berjalan (tanpa data mock hardcoded)
  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const monthEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
  ).padStart(2, "0")}`;

  const [formData, setFormData] = useState<ProfitPeriodFormData>({
    periodName: "",
    startDate: monthStart,
    endDate: monthEnd,
    selectedBatchIds: [],
    packingExpense: 0,
    otherExpense: 0,
    otherExpenseNotes: "",
    adminASplit: 70,
    adminBSplit: 20,
    savingsPercent: 10,
    periodNotes: "",
  });

  // History & master data state hydrated from Backend API
  const [history, setHistory] = useState(() =>
    reportsService.getProfitHistory(),
  );
  const [adminFeePeriods, setAdminFeePeriods] = useState(() =>
    reportsService.getAdminFeePeriods(),
  );
  const [availableBatches, setAvailableBatches] = useState(() =>
    reportsService.getAvailableBatches(),
  );
  const [kpis, setKpis] = useState(() => reportsService.getKpis());
  const [monthlyTrends, setMonthlyTrends] = useState(() =>
    reportsService.getMonthlyProfitTrends(),
  );
  const [paymentMethodsSummary, setPaymentMethodsSummary] = useState(() =>
    reportsService.getPaymentMethodSummaries(),
  );

  useEffect(() => {
    let active = true;
    reportsService.hydrateFromBackend().then((data) => {
      if (!active) return;
      setKpis(data.kpis);
      setAvailableBatches(data.batches);
      setHistory(data.history);
      setMonthlyTrends(data.monthlyTrends);
      setAdminFeePeriods(data.adminFeePeriods);
      setPaymentMethodsSummary(data.paymentMethodSummaries);
    });
    return () => {
      active = false;
    };
  }, []);

  // Filter aktif untuk Batch & Riwayat Laba GO
  const filteredAvailableBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return availableBatches.filter((b) => {
      if (countryFilter !== "ALL" && b.countryCode !== countryFilter) return false;
      if (batchFilter !== "ALL" && b.batchNumber !== batchFilter && b.id !== batchFilter) return false;
      if (q && !b.batchNumber.toLowerCase().includes(q) && !b.countryCode.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [availableBatches, countryFilter, batchFilter, searchQuery]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((h) => {
      if (periodFilter !== "ALL" && !h.periodName.toLowerCase().includes(periodFilter.toLowerCase()) && !h.dateRange.includes(periodFilter)) {
        return false;
      }
      if (countryFilter !== "ALL" && !h.batches.some((b) => b.toUpperCase().startsWith(countryFilter))) {
        return false;
      }
      if (batchFilter !== "ALL" && !h.batches.some((b) => b.toUpperCase().includes(batchFilter.toUpperCase()))) {
        return false;
      }
      if (
        q &&
        !h.periodName.toLowerCase().includes(q) &&
        !h.notes.toLowerCase().includes(q) &&
        !h.batches.some((b) => b.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [history, searchQuery, periodFilter, countryFilter, batchFilter]);

  // Live calculation preview for Laba GO
  const summary = useMemo(() => {
    return reportsService.calculateSummary(formData, availableBatches);
  }, [formData, availableBatches]);

  const handleTabChange = (value: string) => {
    setSearchParams({ tab: value });
  };

  const handleFormChange = (patch: Partial<ProfitPeriodFormData>) => {
    setFormData((prev) => ({ ...prev, ...patch }));
  };

  const handleSavePeriod = async () => {
    if (!formData.periodName.trim()) {
      showToast("Mohon masukkan nama periode terlebih dahulu", "error");
      return;
    }
    if (formData.selectedBatchIds.length === 0) {
      showToast("Pilih minimal satu batch untuk dihitung labanya", "error");
      return;
    }

    setIsSaving(true);
    try {
      const savedItem = await reportsService.saveProfitPeriodAsync(formData, summary);
      setHistory(reportsService.getProfitHistory());
      showToast(`Periode "${savedItem.periodName}" berhasil disimpan ke database!`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan periode laba ke server.",
        "error",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      await reportsService.deleteHistoryItemAsync(id);
      setHistory(reportsService.getProfitHistory());
      showToast("Riwayat periode dihapus dari database.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menghapus riwayat periode.",
        "error",
      );
    }
  };

  const handleAddAdminPeriod = async (data: Omit<AdminFeePeriodRecord, "id">) => {
    try {
      const newItem = await reportsService.addAdminFeePeriodAsync(data);
      setAdminFeePeriods(reportsService.getAdminFeePeriods());
      showToast(`Periode fee untuk "${newItem.adminName}" berhasil disimpan!`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menambah periode fee admin.",
        "error",
      );
    }
  };

  const handleUpdateAdminPeriod = async (
    id: string,
    data: Partial<AdminFeePeriodRecord>,
  ) => {
    try {
      await reportsService.updateAdminFeePeriodAsync(id, data);
      setAdminFeePeriods(reportsService.getAdminFeePeriods());
      showToast(`Periode fee "${data.periodName || id}" berhasil diperbarui!`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal memperbarui periode fee admin.",
        "error",
      );
    }
  };

  const handleDeleteAdminPeriod = async (id: string) => {
    try {
      await reportsService.deleteAdminFeePeriodAsync(id);
      setAdminFeePeriods(reportsService.getAdminFeePeriods());
      showToast("Periode fee admin dihapus.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menghapus periode fee admin.",
        "error",
      );
    }
  };

  const handleExportXLSX = () => {
    const wb = XLSX.utils.book_new();
    const today = new Date().toISOString().split("T")[0];

    if (activeTab === "gaji-admin") {
      const sheetData = adminFeePeriods.map((r) => ({
        Periode: r.periodName,
        Admin: r.adminName,
        "Jumlah Batch": r.batchCount,
        "Fee Nyelem (Rp)": r.feeNyelem,
        "Fee Rekap (Rp)": r.feeRekap,
        "Total Fee (Rp)": r.totalFee,
        Catatan: r.notes || "-",
      }));
      const ws = XLSX.utils.json_to_sheet(sheetData);
      XLSX.utils.book_append_sheet(wb, ws, "Gaji Admin");
    } else if (activeTab === "rekap-pembayaran") {
      const sheetData = paymentMethodsSummary.map((m) => ({
        "Metode Pembayaran": m.method,
        "Jumlah Transaksi": m.paymentCount,
        "Total Nominal (Rp)": m.totalAmount,
        "Porsi (%)": m.sharePercent,
        "Pembayaran Terakhir": m.lastPaymentTime,
      }));
      const ws = XLSX.utils.json_to_sheet(sheetData);
      XLSX.utils.book_append_sheet(wb, ws, "Rekap Pembayaran");
    } else {
      const sheetData = filteredHistory.map((h) => ({
        Periode: h.periodName,
        "Rentang Tanggal": h.dateRange,
        Batch: h.batches.join(", "),
        "Pemasukan (Rp)": h.pemasukan,
        "Modal / Pengeluaran (Rp)": h.modal,
        "Laba Bersih (Rp)": h.labaBersih,
        Catatan: h.notes || "-",
      }));
      const ws = XLSX.utils.json_to_sheet(sheetData);
      XLSX.utils.book_append_sheet(wb, ws, "Laba GO");
    }

    XLSX.writeFile(wb, `ceciz-laporan-${activeTab}-${today}.xlsx`);
    showToast(`File Excel (.xlsx) laporan ${activeTab} berhasil diunduh!`);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF({ orientation: "landscape" });
    const today = new Date().toISOString().split("T")[0];
    const titleMap: Record<FinancialTab, string> = {
      "laba-go": "Laporan Laba Bersih GO",
      "gaji-admin": "Laporan Gaji & Fee Admin",
      "rekap-pembayaran": "Rekap Pembayaran per Metode",
    };

    doc.setFontSize(15);
    doc.text(`Ceciz GO - ${titleMap[activeTab]}`, 14, 16);
    doc.setFontSize(9);
    doc.text(`Dicetak pada: ${new Date().toLocaleString("id-ID")}`, 14, 22);

    const idr = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

    if (activeTab === "gaji-admin") {
      autoTable(doc, {
        startY: 28,
        head: [["Periode", "Admin", "Batch", "Fee Nyelem", "Fee Rekap", "Total Fee", "Catatan"]],
        body: adminFeePeriods.map((r) => [
          r.periodName,
          r.adminName,
          String(r.batchCount),
          idr(r.feeNyelem),
          idr(r.feeRekap),
          idr(r.totalFee),
          r.notes || "-",
        ]),
      });
    } else if (activeTab === "rekap-pembayaran") {
      autoTable(doc, {
        startY: 28,
        head: [["Metode Pembayaran", "Jumlah Transaksi", "Total Nominal", "Share (%)", "Terakhir"]],
        body: paymentMethodsSummary.map((m) => [
          m.method,
          String(m.paymentCount),
          idr(m.totalAmount),
          `${m.sharePercent}%`,
          m.lastPaymentTime,
        ]),
      });
    } else {
      autoTable(doc, {
        startY: 28,
        head: [["Periode", "Rentang Tanggal", "Batch", "Pemasukan", "Pengeluaran", "Laba Bersih", "Catatan"]],
        body: filteredHistory.map((h) => [
          h.periodName,
          h.dateRange,
          h.batches.join(", "),
          idr(h.pemasukan),
          idr(h.modal),
          idr(h.labaBersih),
          h.notes || "-",
        ]),
      });
    }

    doc.save(`ceciz-laporan-${activeTab}-${today}.pdf`);
    showToast(`File PDF laporan ${activeTab} berhasil diunduh!`);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setPeriodFilter("ALL");
    setCountryFilter("ALL");
    setBatchFilter("ALL");
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notifikasi Ringkas */}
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
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header Halaman Sesuai Screenshot */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <nav className="flex items-center gap-1.5 text-xs text-[#71717A] mb-1">
            <span className="text-[#71717A]">Laporan</span>
            <span>&gt;</span>
            <span className="text-[#EC4899] font-medium">Laporan Keuangan</span>
          </nav>
          <h1 className="text-[24px] sm:text-[30px] font-bold text-[#18181B] tracking-tight">
            Laporan Keuangan
          </h1>
          <p className="text-xs sm:text-[14px] text-[#71717A] mt-1 leading-relaxed">
            Pantau laba bersih GO, kompensasi gaji admin, dan rekap pembayaran dalam satu tempat.
          </p>
        </div>

        {/* Action Buttons Top Right: XLSX & PDF */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportXLSX}
            className="h-10 sm:h-11 px-3.5 rounded-[12px] text-xs font-semibold border-[#FBCFE8] bg-white hover:bg-[#FFF5FA] hover:text-[#EC4899] shadow-2xs cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
            XLSX
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportPDF}
            className="h-10 sm:h-11 px-3.5 rounded-[12px] text-xs font-semibold border-[#FBCFE8] bg-white hover:bg-[#FFF5FA] hover:text-[#EC4899] shadow-2xs cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 mr-1.5 text-rose-600" />
            PDF
          </Button>
        </div>
      </div>

      {/* Tabs Level 2 Sesuai Opsi 1 */}
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="space-y-4"
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <TabsList className="bg-[#FFF5FA]/60 p-1 rounded-[14px] border border-[#FBCFE8]/80 shadow-2xs h-auto">
            <TabsTrigger
              value="laba-go"
              className="px-4 py-2 rounded-[10px] text-xs font-medium transition-all data-[state=active]:bg-white data-[state=active]:text-[#EC4899] data-[state=active]:shadow-xs data-[state=active]:font-bold data-[state=active]:border data-[state=active]:border-[#FBCFE8]/50 cursor-pointer"
            >
              Laba GO
            </TabsTrigger>
            <TabsTrigger
              value="gaji-admin"
              className="px-4 py-2 rounded-[10px] text-xs font-medium transition-all data-[state=active]:bg-white data-[state=active]:text-[#EC4899] data-[state=active]:shadow-xs data-[state=active]:font-bold data-[state=active]:border data-[state=active]:border-[#FBCFE8]/50 cursor-pointer"
            >
              Gaji Admin
            </TabsTrigger>
            <TabsTrigger
              value="rekap-pembayaran"
              className="px-4 py-2 rounded-[10px] text-xs font-medium transition-all data-[state=active]:bg-white data-[state=active]:text-[#EC4899] data-[state=active]:shadow-xs data-[state=active]:font-bold data-[state=active]:border data-[state=active]:border-[#FBCFE8]/50 cursor-pointer"
            >
              Rekap Pembayaran
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Laba GO */}
        <TabsContent value="laba-go" className="space-y-4 outline-none">
          {/* Laba GO Filter Bar */}
          <FinancialFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            periodFilter={periodFilter}
            onPeriodChange={setPeriodFilter}
            countryFilter={countryFilter}
            onCountryChange={setCountryFilter}
            batchFilter={batchFilter}
            onBatchChange={setBatchFilter}
            onReset={handleResetFilters}
          />

          {/* KPI Summary Cards (Compact, No Blank Space) */}
          <FinancialKpiCards stats={kpis} />

          {/* 2-Column Split: Form Input (Left) & Live Preview Calculation (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4.5">
            <LabaGoFormCard
              formData={formData}
              onChange={handleFormChange}
              availableBatches={filteredAvailableBatches}
            />

            <LabaGoSummaryCard
              formData={formData}
              summary={summary}
              onSave={handleSavePeriod}
              isSaving={isSaving}
            />
          </div>

          {/* Riwayat Laba per Periode (Tabel) */}
          <LabaGoHistoryTable
            history={filteredHistory}
            onDelete={handleDeleteHistory}
          />

          {/* Profit Overview (Grafik Trend Bulanan) */}
          <ProfitOverviewChart trends={monthlyTrends} />
        </TabsContent>

        {/* Tab 2: Gaji Admin (Matching Images 1 & 2) */}
        <TabsContent value="gaji-admin" className="outline-none">
          <AdminSalaryTab
            periods={adminFeePeriods}
            onAddPeriod={handleAddAdminPeriod}
            onUpdatePeriod={handleUpdateAdminPeriod}
            onDeletePeriod={handleDeleteAdminPeriod}
          />
        </TabsContent>

        {/* Tab 3: Rekap Pembayaran (Matching Image 3) */}
        <TabsContent value="rekap-pembayaran" className="outline-none">
          <PaymentSummaryTab methodSummaries={paymentMethodsSummary} />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default FinancialReportsPage;
