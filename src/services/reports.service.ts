import {
  getBatchesApi,
  mapBackendBatchToFrontend,
  toggleBatchDoneLabaApi,
} from "@/services/batch.service";
import { getCashflowEntries } from "@/services/cashflow.service";
import type {
  FinancialKpiMetrics,
  BatchOptionForProfit,
  ProfitPeriodFormData,
  ProfitPeriodSummary,
  ProfitPeriodHistoryItem,
  MonthlyProfitTrend,
  AdminFeePeriodRecord,
  PaymentMethodSummary,
} from "@/types/reports";

const BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) ||
  "https://ceciz-backend.vercel.app";

const EMPTY_KPIS: FinancialKpiMetrics = {
  revenue: 0,
  cost: 0,
  grossProfit: 0,
  netProfit: 0,
};

function mapPaymentSummaryRows(raw: unknown): PaymentMethodSummary[] {
  const obj = raw as Record<string, unknown> | null;
  const sd = (obj?.data ?? obj) as Record<string, unknown> | unknown[] | null;
  const methods: Array<Record<string, unknown>> = Array.isArray(
    (sd as Record<string, unknown> | null)?.methods,
  )
    ? ((sd as Record<string, unknown>).methods as Array<Record<string, unknown>>)
    : Array.isArray(sd)
      ? (sd as Array<Record<string, unknown>>)
      : [];

  const grandTotal = methods.reduce(
    (sum, m) => sum + (Number(m.totalAmount ?? m.amount ?? 0) || 0),
    0,
  );

  return methods.map((m, idx) => {
    const rawMethod = String(m.method ?? m.paymentMethod ?? "LAINNYA");
    const amount = Number(m.totalAmount ?? m.amount ?? 0) || 0;
    const count =
      Number(m.paymentCount ?? m.count ?? m.transactionCount ?? 0) || 0;
    const computedShare =
      grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0;
    const rawLast = m.lastPaymentTime ?? m.lastPaymentAt ?? m.updatedAt;
    let formattedLast = "-";
    if (rawLast) {
      const parsed = new Date(String(rawLast));
      formattedLast = !Number.isNaN(parsed.getTime())
        ? parsed.toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })
        : String(rawLast);
    }
    return {
      id: String(m.id ?? `${rawMethod}-${idx}`),
      method: rawMethod,
      paymentCount: count,
      totalAmount: amount,
      sharePercent:
        Number(m.sharePercent ?? m.percentage ?? computedShare) || 0,
      lastPaymentTime: formattedLast,
    };
  });
}

class ReportsService {
  private kpis: FinancialKpiMetrics = { ...EMPTY_KPIS };
  private history: ProfitPeriodHistoryItem[] = [];
  private batches: BatchOptionForProfit[] = [];
  private monthlyTrends: MonthlyProfitTrend[] = [];
  private adminFeePeriods: AdminFeePeriodRecord[] = [];
  private paymentMethodSummaries: PaymentMethodSummary[] = [];

  async hydrateFromBackend(): Promise<{
    kpis: FinancialKpiMetrics;
    batches: BatchOptionForProfit[];
    history: ProfitPeriodHistoryItem[];
    monthlyTrends: MonthlyProfitTrend[];
    adminFeePeriods: AdminFeePeriodRecord[];
    paymentMethodSummaries: PaymentMethodSummary[];
  }> {
    const [profitRes, feesRes, paySummaryRes, liveBatchesRes] =
      await Promise.allSettled([
        fetch(`${BASE_URL}/api/v1/admin/reports/profit`, {
          method: "GET",
          credentials: "include",
        }).then((r) =>
          r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)),
        ),
        fetch(`${BASE_URL}/api/v1/admin/reports/admin-fees`, {
          method: "GET",
          credentials: "include",
        }).then((r) =>
          r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)),
        ),
        fetch(`${BASE_URL}/api/v1/admin/reports/payment-summary`, {
          method: "GET",
          credentials: "include",
        }).then((r) =>
          r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)),
        ),
        getBatchesApi(),
      ]);

    const anySucceeded = [
      profitRes,
      feesRes,
      paySummaryRes,
      liveBatchesRes,
    ].some((r) => r.status === "fulfilled");

    if (!anySucceeded) {
      const firstReason =
        profitRes.status === "rejected"
          ? profitRes.reason
          : feesRes.status === "rejected"
            ? feesRes.reason
            : new Error("Gagal terhubung ke server laporan keuangan.");
      throw firstReason instanceof Error
        ? firstReason
        : new Error("Gagal memuat data laporan keuangan dari server.");
    }

    const liveBatchMap = new Map<
      string,
      ReturnType<typeof mapBackendBatchToFrontend>
    >();
    if (
      liveBatchesRes.status === "fulfilled" &&
      Array.isArray(liveBatchesRes.value)
    ) {
      for (const rawBatch of liveBatchesRes.value) {
        const mapped = mapBackendBatchToFrontend(rawBatch);
        liveBatchMap.set(mapped.id, mapped);
      }
    }

    if (profitRes.status === "fulfilled") {
      const pd = profitRes.value?.data || profitRes.value || {};
      if (pd.summary) {
        this.kpis = {
          revenue: Number(pd.summary.revenue ?? 0),
          cost: Number(pd.summary.cost ?? 0),
          grossProfit: Number(pd.summary.grossProfit ?? 0),
          netProfit: Number(pd.summary.netProfit ?? 0),
        };
      } else if (pd.kpis) {
        this.kpis = {
          revenue: Number(pd.kpis.revenue ?? 0),
          cost: Number(pd.kpis.cost ?? 0),
          grossProfit: Number(pd.kpis.grossProfit ?? 0),
          netProfit: Number(pd.kpis.netProfit ?? 0),
        };
      } else {
        this.kpis = { ...EMPTY_KPIS };
      }

      if (Array.isArray(pd.availableBatches)) {
        this.batches = pd.availableBatches.map((b: Record<string, unknown>) => {
          const id = String(b.id);
          const live = liveBatchMap.get(id);
          return {
            id,
            batchNumber:
              live?.batchNumber ||
              String(b.code ?? b.batchCode ?? b.batchNumber ?? id),
            countryCode: (live?.countryCode ||
              String(
                b.countryCode ?? String(b.code ?? "CH").split("-")[0] ?? "CH",
              )) as BatchOptionForProfit["countryCode"],
            labaAmount: Number(
              b.labaBersih ?? b.labaAmount ?? live?.labaAmount ?? 0,
            ),
            totalPc: live
              ? live.totalPc
              : Number(b.totalPc ?? b.totalPcs ?? 0),
            date: live?.date || String(b.date ?? b.batchDate ?? "-"),
            status: live?.status || String(b.status ?? "Open"),
            feeNyelem: live?.feeNyelem ?? 0,
            feeRekap: live?.feeRekap ?? 0,
            doneLaba: Boolean(live?.doneLaba ?? b.doneLaba),
            trackingStatus: live?.trackingStatus,
          };
        });
      } else if (liveBatchMap.size > 0) {
        this.batches = Array.from(liveBatchMap.values()).map((live) => ({
          id: live.id,
          batchNumber: live.batchNumber,
          countryCode: live.countryCode,
          labaAmount: live.labaAmount ?? 0,
          totalPc: live.totalPc,
          date: live.date,
          status: live.status,
          feeNyelem: live.feeNyelem ?? 0,
          feeRekap: live.feeRekap ?? 0,
          doneLaba: Boolean(live.doneLaba),
          trackingStatus: live.trackingStatus,
        }));
      } else {
        this.batches = [];
      }

      this.history = Array.isArray(pd.periods)
        ? pd.periods.map((p: Record<string, unknown>) => ({
            id: String(p.id),
            periodName: String(p.periodName ?? "Periode"),
            startDate: String(p.startDate ?? "").split("T")[0],
            endDate: String(p.endDate ?? "").split("T")[0],
            dateRange: `${String(p.startDate ?? "").split("T")[0]} s/d ${String(p.endDate ?? "").split("T")[0]}`,
            batches: Array.isArray(p.batchCodes)
              ? (p.batchCodes as string[])
              : Array.isArray(p.batchIds)
                ? (p.batchIds as string[])
                : [],
            pemasukan: Number(p.totalRevenue ?? p.pemasukan ?? 0),
            modal: Number(p.totalCost ?? p.modal ?? 0),
            labaBersih: Number(p.netProfit ?? p.labaBersih ?? 0),
            notes: String(p.notes ?? "-"),
            createdAt: String(p.createdAt ?? new Date().toISOString()),
          }))
        : [];

      const rawTrend = Array.isArray(pd.monthlyTrend)
        ? (pd.monthlyTrend as Array<Record<string, unknown>>)
        : Array.isArray(pd.monthlyTrends)
          ? (pd.monthlyTrends as Array<Record<string, unknown>>)
          : [];
      this.monthlyTrends = rawTrend.map((t, idx) => ({
        month: String(t.month ?? t.label ?? `Bln ${idx + 1}`),
        revenue: Number(t.revenue ?? t.totalRevenue ?? 0) || 0,
        profit: Number(t.netProfit ?? t.profit ?? 0) || 0,
        marginPercent:
          t.marginPercent != null ? Number(t.marginPercent) : undefined,
      }));
    } else if (liveBatchMap.size > 0) {
      this.batches = Array.from(liveBatchMap.values()).map((live) => ({
        id: live.id,
        batchNumber: live.batchNumber,
        countryCode: live.countryCode,
        labaAmount: live.labaAmount ?? 0,
        totalPc: live.totalPc,
        date: live.date,
        status: live.status,
        feeNyelem: live.feeNyelem ?? 0,
        feeRekap: live.feeRekap ?? 0,
        doneLaba: Boolean(live.doneLaba),
        trackingStatus: live.trackingStatus,
      }));
    }

    if (feesRes.status === "fulfilled") {
      const fd = feesRes.value?.data || feesRes.value;
      const list = Array.isArray(fd?.items)
        ? fd.items
        : Array.isArray(fd?.records)
          ? fd.records
          : Array.isArray(fd)
            ? fd
            : [];
      this.adminFeePeriods = list.map((f: Record<string, unknown>) => ({
        id: String(f.id ?? ""),
        periodName: String(f.periodName ?? "-"),
        adminName: String(f.adminName ?? "-"),
        startDate: String(f.startDate ?? f.createdAt ?? "").split("T")[0],
        endDate: String(f.endDate ?? f.createdAt ?? "").split("T")[0],
        batchCount: Number(f.batchCount ?? 0),
        batchIds: Array.isArray(f.batchIds) ? (f.batchIds as string[]) : [],
        feeNyelem: Number(f.feeNyelem ?? 0),
        feeRekap: Number(f.feeRekap ?? 0),
        totalFee: Number(
          f.totalFee ?? Number(f.feeNyelem ?? 0) + Number(f.feeRekap ?? 0),
        ),
        notes: String(f.notes ?? ""),
      }));
    }

    if (paySummaryRes.status === "fulfilled") {
      this.paymentMethodSummaries = mapPaymentSummaryRows(paySummaryRes.value);
    }

    return {
      kpis: this.kpis,
      batches: this.batches,
      history: this.history,
      monthlyTrends: this.monthlyTrends,
      adminFeePeriods: this.adminFeePeriods,
      paymentMethodSummaries: this.paymentMethodSummaries,
    };
  }

  /**
   * Fetch Rekap Pembayaran per bulan (period = "YYYY-MM", atau undefined untuk semua periode)
   */
  async fetchPaymentSummaryByPeriod(
    period?: string,
  ): Promise<PaymentMethodSummary[]> {
    const url = new URL(`${BASE_URL}/api/v1/admin/reports/payment-summary`);
    if (period && period !== "ALL") {
      url.searchParams.set("period", period);
    }
    const res = await fetch(url.toString(), {
      method: "GET",
      credentials: "include",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        json?.error?.message ||
          json?.message ||
          `Gagal memuat rekap pembayaran (HTTP ${res.status})`,
      );
    }
    this.paymentMethodSummaries = mapPaymentSummaryRows(json);
    return this.paymentMethodSummaries;
  }

  /**
   * Tarik total pengeluaran kategori Packing dari Cashflow pada rentang tanggal periode
   */
  async getCashflowPackingTotal(
    startDate?: string,
    endDate?: string,
  ): Promise<{ total: number; count: number }> {
    const entries = await getCashflowEntries({
      type: "EXPENSE",
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });
    const packingEntries = entries.filter((item) =>
      String(item.category || "")
        .toLowerCase()
        .includes("packing"),
    );
    const total = packingEntries.reduce(
      (sum, item) => sum + (Number(item.amount) || 0),
      0,
    );
    return { total, count: packingEntries.length };
  }

  /**
   * Toggle status DONE LABA pada batch tertentu (PRD §6.6)
   */
  async toggleBatchDoneLaba(batchId: string, doneLaba: boolean): Promise<void> {
    await toggleBatchDoneLabaApi(batchId, doneLaba);
    this.batches = this.batches.map((b) =>
      b.id === batchId ? { ...b, doneLaba } : b,
    );
  }

  getKpis(): FinancialKpiMetrics {
    return this.kpis;
  }

  getAvailableBatches(): BatchOptionForProfit[] {
    return this.batches;
  }

  getProfitHistory(): ProfitPeriodHistoryItem[] {
    return this.history;
  }

  getMonthlyProfitTrends(): MonthlyProfitTrend[] {
    return this.monthlyTrends;
  }

  getAdminFeePeriods(): AdminFeePeriodRecord[] {
    return this.adminFeePeriods;
  }

  getPaymentMethodSummaries(): PaymentMethodSummary[] {
    return this.paymentMethodSummaries;
  }

  async addAdminFeePeriodAsync(
    data: Omit<AdminFeePeriodRecord, "id">,
  ): Promise<AdminFeePeriodRecord> {
    const res = await fetch(`${BASE_URL}/api/v1/admin/reports/admin-fees`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        periodName: data.periodName,
        adminName: data.adminName,
        batchCount: data.batchCount,
        batchIds: data.batchIds ?? [],
        feeNyelem: data.feeNyelem,
        feeRekap: data.feeRekap,
        notes: data.notes || undefined,
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        json?.error?.message ||
          json?.message ||
          `Gagal menyimpan fee admin (HTTP ${res.status})`,
      );
    }
    const created = json?.data || {};
    const newItem: AdminFeePeriodRecord = {
      ...data,
      id: String(created.id ?? `fee-${Date.now()}`),
    };
    this.adminFeePeriods = [newItem, ...this.adminFeePeriods];
    return newItem;
  }

  async updateAdminFeePeriodAsync(
    id: string,
    patch: Partial<AdminFeePeriodRecord>,
  ): Promise<AdminFeePeriodRecord | undefined> {
    const res = await fetch(
      `${BASE_URL}/api/v1/admin/reports/admin-fees/${id}`,
      {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(patch.periodName !== undefined && {
            periodName: patch.periodName,
          }),
          ...(patch.adminName !== undefined && { adminName: patch.adminName }),
          ...(patch.batchCount !== undefined && {
            batchCount: patch.batchCount,
          }),
          ...(patch.batchIds !== undefined && { batchIds: patch.batchIds }),
          ...(patch.feeNyelem !== undefined && { feeNyelem: patch.feeNyelem }),
          ...(patch.feeRekap !== undefined && { feeRekap: patch.feeRekap }),
          ...(patch.notes !== undefined && { notes: patch.notes }),
        }),
      },
    );
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        json?.error?.message ||
          json?.message ||
          `Gagal memperbarui fee admin (HTTP ${res.status})`,
      );
    }
    this.adminFeePeriods = this.adminFeePeriods.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    );
    return this.adminFeePeriods.find((item) => item.id === id);
  }

  async deleteAdminFeePeriodAsync(id: string): Promise<void> {
    const res = await fetch(
      `${BASE_URL}/api/v1/admin/reports/admin-fees/${id}`,
      {
        method: "DELETE",
        credentials: "include",
      },
    );
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        json?.error?.message ||
          json?.message ||
          `Gagal menghapus fee admin (HTTP ${res.status})`,
      );
    }
    this.adminFeePeriods = this.adminFeePeriods.filter(
      (item) => item.id !== id,
    );
  }

  calculateSummary(
    formData: ProfitPeriodFormData,
    batches: BatchOptionForProfit[] = this.batches,
  ): ProfitPeriodSummary {
    const selectedBatches = batches.filter((b) =>
      formData.selectedBatchIds.includes(b.id),
    );

    const totalLabaBatch = selectedBatches.reduce(
      (sum, b) => sum + (b.labaAmount || 0),
      0,
    );

    const totalPackingExpense = Number(formData.packingExpense) || 0;
    const totalOtherExpense = Number(formData.otherExpense) || 0;
    const totalModal = totalPackingExpense + totalOtherExpense;

    const labaBersih = totalLabaBatch - totalModal;

    const savingsPct = Math.max(
      0,
      Math.min(100, Number(formData.savingsPercent) || 0),
    );
    const adminAPct = Math.max(
      0,
      Math.min(100, Number(formData.adminASplit) || 0),
    );
    const adminBPct = Math.max(
      0,
      Math.min(100, Number(formData.adminBSplit) || 0),
    );

    const positiveBase = Math.max(0, labaBersih);
    const tabunganGO = Math.round((positiveBase * savingsPct) / 100);
    const gajiAdminA = Math.round((positiveBase * adminAPct) / 100);
    const gajiAdminB = Math.round((positiveBase * adminBPct) / 100);

    return {
      totalPackingExpense,
      totalOtherExpense,
      totalModal,
      totalLabaBatch,
      labaBersih,
      gajiAdminA,
      gajiAdminB,
      tabunganGO,
    };
  }

  async saveProfitPeriodAsync(
    formData: ProfitPeriodFormData,
    summary: ProfitPeriodSummary,
  ): Promise<ProfitPeriodHistoryItem> {
    const res = await fetch(`${BASE_URL}/api/v1/admin/reports/profit/periods`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        periodName: formData.periodName,
        startDate: formData.startDate,
        endDate: formData.endDate,
        batchIds: formData.selectedBatchIds,
        packingCost: formData.packingExpense,
        otherCost: formData.otherExpense,
        otherCostNote: formData.otherExpenseNotes || null,
        adminAPercent: formData.adminASplit,
        adminBPercent: formData.adminBSplit,
        goSavingsPercent: formData.savingsPercent,
        notes: formData.periodNotes || null,
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        json?.error?.message ||
          json?.message ||
          `Gagal menyimpan periode laba (HTTP ${res.status})`,
      );
    }
    const saved = json?.data || {};
    const selectedBatches = this.batches.filter((b) =>
      formData.selectedBatchIds.includes(b.id),
    );
    const batchLabels = selectedBatches.map((b) => b.batchNumber);

    const newItem: ProfitPeriodHistoryItem = {
      id: String(saved.id ?? `hist-${Date.now()}`),
      periodName: formData.periodName || "Periode Baru",
      startDate: formData.startDate,
      endDate: formData.endDate,
      dateRange: `${formData.startDate} s/d ${formData.endDate}`,
      batches: batchLabels.length > 0 ? batchLabels : ["Custom"],
      pemasukan: summary.totalLabaBatch,
      modal: summary.totalModal,
      labaBersih: summary.labaBersih,
      notes: formData.periodNotes || formData.otherExpenseNotes || "-",
      createdAt: String(saved.createdAt ?? new Date().toISOString()),
    };

    this.history = [newItem, ...this.history];
    return newItem;
  }

  async deleteHistoryItemAsync(id: string): Promise<void> {
    const res = await fetch(
      `${BASE_URL}/api/v1/admin/reports/profit/periods/${id}`,
      {
        method: "DELETE",
        credentials: "include",
      },
    );
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        json?.error?.message ||
          json?.message ||
          `Gagal menghapus riwayat periode (HTTP ${res.status})`,
      );
    }
    this.history = this.history.filter((item) => item.id !== id);
  }
}

export const reportsService = new ReportsService();
export default reportsService;
