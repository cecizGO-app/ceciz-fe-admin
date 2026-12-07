import type {
  CashflowEntry,
  CashflowFilterParams,
  CashflowStats,
  CreateCashflowInput,
  UpdateCashflowInput,
} from "@/types/cashflow";

const API_BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) ||
  "https://ceciz-backend.vercel.app";

function normalizeCashflowEntry(raw: Record<string, unknown>): CashflowEntry {
  const createdByObj = (raw.createdBy as Record<string, unknown> | undefined) || {};
  const rawDate = String(raw.entryDate ?? raw.date ?? raw.createdAt ?? new Date().toISOString());
  const entryDate = rawDate.includes("T") ? rawDate.split("T")[0] : rawDate;

  return {
    id: String(raw.id ?? ""),
    entryDate,
    description: String(raw.description ?? "-"),
    amount: Number(raw.amount ?? 0),
    type: String(raw.type ?? "EXPENSE").toUpperCase() === "INCOME" ? "INCOME" : "EXPENSE",
    category: String(raw.category ?? "OPERASIONAL_LAIN").toUpperCase(),
    paymentMethod: (String(raw.paymentMethod ?? "BCA").toUpperCase() as CashflowEntry["paymentMethod"]),
    notes: raw.notes != null && String(raw.notes).trim() ? String(raw.notes) : undefined,
    createdById: String(raw.createdById ?? createdByObj.id ?? ""),
    createdByName: String(createdByObj.name ?? raw.createdByName ?? "Owner"),
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
    updatedAt: String(raw.updatedAt ?? new Date().toISOString()),
  };
}

function resolvePeriodDates(params?: CashflowFilterParams): { startDate?: string; endDate?: string } {
  if (params?.startDate || params?.endDate) {
    return { startDate: params.startDate, endDate: params.endDate };
  }
  if (!params?.period || params.period === "ALL") return {};
  const now = new Date();
  const toYmd = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const endDate = toYmd(now);
  if (params.period === "THIS_MONTH") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { startDate: toYmd(start), endDate };
  }
  if (params.period === "LAST_30_DAYS") {
    const start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    return { startDate: toYmd(start), endDate };
  }
  if (params.period === "LAST_7_DAYS") {
    const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return { startDate: toYmd(start), endDate };
  }
  return {};
}

export function computeStatsFromEntries(entries: CashflowEntry[]): CashflowStats {
  let totalIncome = 0;
  let totalExpense = 0;
  for (const item of entries) {
    if (item.type === "INCOME") {
      totalIncome += item.amount;
    } else {
      totalExpense += item.amount;
    }
  }
  return {
    currentBalance: totalIncome - totalExpense,
    totalIncome,
    totalExpense,
    transactionCount: entries.length,
  };
}

/**
 * Mengambil seluruh daftar transaksi cashflow dari Backend REST API sesuai filter.
 * Otomatis menggabungkan halaman jika transaksi melebihi 100 catatan.
 */
export async function getCashflowEntries(
  params?: CashflowFilterParams,
): Promise<CashflowEntry[]> {
  const buildQuery = (pageNum: number) => {
    const query = new URLSearchParams();
    query.append("limit", "100");
    query.append("page", String(pageNum));
    if (params?.type && params.type !== "ALL") query.append("type", params.type);
    if (params?.category) query.append("category", params.category);
    if (params?.paymentMethod && params.paymentMethod !== "ALL") {
      query.append("paymentMethod", params.paymentMethod);
    }
    if (params?.search?.trim()) query.append("search", params.search.trim());
    const { startDate, endDate } = resolvePeriodDates(params);
    if (startDate) query.append("startDate", startDate);
    if (endDate) query.append("endDate", endDate);
    return query.toString();
  };

  const fetchPage = async (pageNum: number) => {
    const res = await fetch(`${API_BASE_URL}/api/v1/admin/cashflow?${buildQuery(pageNum)}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
    });

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        json?.error?.message ||
          json?.message ||
          `Gagal memuat data cashflow dari server (HTTP ${res.status})`,
      );
    }

    const rawList: Array<Record<string, unknown>> = Array.isArray(json)
      ? json
      : Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.data?.items)
          ? json.data.items
          : [];

    const totalPages = Number(json?.meta?.totalPages ?? json?.pagination?.totalPages ?? 1);
    return {
      items: rawList.map(normalizeCashflowEntry),
      totalPages: Math.max(1, totalPages),
    };
  };

  const first = await fetchPage(1);
  if (first.totalPages <= 1) return first.items;

  const maxPages = Math.min(first.totalPages, 10);
  const extraPages = await Promise.all(
    Array.from({ length: maxPages - 1 }, (_, i) => fetchPage(i + 2)),
  );

  return [first.items, ...extraPages.map((p) => p.items)].flat();
}

/**
 * Mengambil KPI Statistik Ringkasan Cashflow dari Backend (periode/global).
 */
export async function getCashflowStats(
  params?: CashflowFilterParams,
): Promise<CashflowStats> {
  const query = new URLSearchParams();
  const { startDate, endDate } = resolvePeriodDates(params);
  if (startDate) query.append("startDate", startDate);
  if (endDate) query.append("endDate", endDate);
  const qs = query.toString();

  const res = await fetch(
    `${API_BASE_URL}/api/v1/admin/cashflow/stats${qs ? `?${qs}` : ""}`,
    {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
    },
  );

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        `Gagal memuat ringkasan cashflow (HTTP ${res.status})`,
    );
  }

  const d = json?.data || json || {};
  return {
    currentBalance: Number(d.netBalance ?? d.currentBalance ?? 0),
    totalIncome: Number(d.totalIncome ?? 0),
    totalExpense: Number(d.totalExpense ?? 0),
    transactionCount: Number(d.transactionCount ?? d.totalCount ?? 0),
  };
}

/**
 * Membuat entri transaksi cashflow baru
 */
export async function createCashflowEntry(
  input: CreateCashflowInput,
): Promise<CashflowEntry> {
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/cashflow`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    credentials: "include",
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        `Gagal menambah transaksi cashflow (HTTP ${res.status})`,
    );
  }
  return normalizeCashflowEntry((json?.data || json) as Record<string, unknown>);
}

/**
 * Memperbarui transaksi cashflow
 */
export async function updateCashflowEntry(
  input: UpdateCashflowInput,
): Promise<CashflowEntry> {
  const { id, ...body } = input;
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/cashflow/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "include",
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        `Gagal memperbarui transaksi cashflow (HTTP ${res.status})`,
    );
  }
  return normalizeCashflowEntry((json?.data || json) as Record<string, unknown>);
}

/**
 * Menghapus transaksi cashflow
 */
export async function deleteCashflowEntry(id: string): Promise<boolean> {
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/cashflow/${id}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        `Gagal menghapus transaksi cashflow (HTTP ${res.status})`,
    );
  }
  return true;
}

/**
 * Export data cashflow ke CSV (dapat dibuka langsung di Excel / Google Sheets)
 */
export function exportCashflowToCsv(entries: CashflowEntry[]): void {
  const headers = [
    "ID",
    "Tanggal",
    "Tipe",
    "Kategori",
    "Deskripsi",
    "Nominal (IDR)",
    "Metode Pembayaran",
    "Catatan",
    "Dibuat Oleh",
  ];

  const rows = entries.map((e) => [
    e.id,
    e.entryDate,
    e.type === "INCOME" ? "Pemasukan" : "Pengeluaran",
    `"${(e.category || "").replace(/"/g, '""')}"`,
    `"${(e.description || "").replace(/"/g, '""')}"`,
    e.amount,
    e.paymentMethod,
    `"${(e.notes || "").replace(/"/g, '""')}"`,
    `"${(e.createdByName || "").replace(/"/g, '""')}"`,
  ]);

  const csvContent =
    "data:text/csv;charset=utf-8," +
    [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute(
    "download",
    `ceciz-cashflow-${new Date().toISOString().split("T")[0]}.csv`,
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
