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
    category: (String(raw.category ?? "LAIN_LAIN").toUpperCase() as CashflowEntry["category"]),
    paymentMethod: (String(raw.paymentMethod ?? "BCA").toUpperCase() as CashflowEntry["paymentMethod"]),
    notes: raw.notes ? String(raw.notes) : undefined,
    createdById: String(raw.createdById ?? createdByObj.id ?? ""),
    createdByName: String(
      createdByObj.name ?? raw.createdByName ?? "Owner",
    ),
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

const LOCAL_STORAGE_KEY = "ceciz_cashflow_entries_v1";

// Mock data awal yang realistis untuk operasional Ceciz GO
const INITIAL_MOCK_ENTRIES: CashflowEntry[] = [
  {
    id: "cf-001",
    entryDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 6).toISOString().split("T")[0],
    description: "Injeksi Modal Kas Ceciz GO (Awal Bulan)",
    amount: 15000000,
    type: "INCOME",
    category: "MODAL_AWAL",
    paymentMethod: "BCA",
    notes: "Setoran kas awal oleh Owner Aurel",
    createdById: "owner-1",
    createdByName: "Aurel (Owner)",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 6).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 6).toISOString(),
  },
  {
    id: "cf-002",
    entryDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString().split("T")[0],
    description: "Beli Bubble Wrap 50m & Toploader Ultra Pro 10 Pack",
    amount: 475000,
    type: "EXPENSE",
    category: "BAHAN_PACKING",
    paymentMethod: "SPAY",
    notes: "Pembelian via Tokopedia Toko Plastik Jaya",
    createdById: "owner-1",
    createdByName: "Aurel (Owner)",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
  },
  {
    id: "cf-003",
    entryDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString().split("T")[0],
    description: "Transfer Tagihan Seller China Batch CH-039 via Proxy",
    amount: 5850000,
    type: "EXPENSE",
    category: "TRANSFER_SELLER",
    paymentMethod: "BCA",
    notes: "Proxy jasa Alipay Kak Cindy (Kurs 2.250)",
    createdById: "owner-1",
    createdByName: "Aurel (Owner)",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString(),
  },
  {
    id: "cf-004",
    entryDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString().split("T")[0],
    description: "Penerimaan DP Buyer PO Album Aespa Whiplash (10 pcs)",
    amount: 1500000,
    type: "INCOME",
    category: "PEMBAYARAN_BUYER",
    paymentMethod: "QRIS",
    notes: "Rekap manual transfer QRIS grup Line",
    createdById: "owner-1",
    createdByName: "Aurel (Owner)",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
  },
  {
    id: "cf-005",
    entryDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString().split("T")[0],
    description: "Pembayaran Billing Pajak Bea Cukai Paket Box Korea KR-088",
    amount: 1240000,
    type: "EXPENSE",
    category: "PAJAK_BEACUKAI",
    paymentMethod: "BCA",
    notes: "No Billing DJBC: 02938172901 - Pos Pasar Baru",
    createdById: "owner-1",
    createdByName: "Aurel (Owner)",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
  },
  {
    id: "cf-006",
    entryDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 1).toISOString().split("T")[0],
    description: "Pelunasan Tagihan Tax Buyer Periode Oktober 2026",
    amount: 3420000,
    type: "INCOME",
    category: "PELUNASAN_TAX",
    paymentMethod: "SEABANK",
    notes: "Transfer pelunasan gabungan 8 buyer",
    createdById: "owner-1",
    createdByName: "Aurel (Owner)",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 1).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 1).toISOString(),
  },
  {
    id: "cf-007",
    entryDate: new Date().toISOString().split("T")[0],
    description: "Fee Admin Nyelem Batch JP-015 (Admin Rara)",
    amount: 280000,
    type: "EXPENSE",
    category: "FEE_ADMIN",
    paymentMethod: "SEABANK",
    notes: "Fee nyelem 140 photocard x 2.000",
    createdById: "owner-1",
    createdByName: "Aurel (Owner)",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

function getStoredEntries(): CashflowEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(INITIAL_MOCK_ENTRIES));
      return INITIAL_MOCK_ENTRIES;
    }
    return JSON.parse(raw) as CashflowEntry[];
  } catch (e) {
    console.warn("Gagal membaca cashflow dari local storage, menggunakan fallback mock", e);
    return INITIAL_MOCK_ENTRIES;
  }
}

/**
 * Mengambil daftar transaksi cashflow dengan filter terapan
 */
export async function getCashflowEntries(
  params?: CashflowFilterParams
): Promise<CashflowEntry[]> {
  // Coba hubungkan ke Backend REST API terlebih dahulu
  try {
    const query = new URLSearchParams();
    query.append("limit", "100");
    if (params?.type && params.type !== "ALL") query.append("type", params.type);
    if (params?.category) query.append("category", params.category);
    if (params?.paymentMethod && params.paymentMethod !== "ALL") query.append("paymentMethod", params.paymentMethod);
    if (params?.search) query.append("search", params.search);
    const { startDate, endDate } = resolvePeriodDates(params);
    if (startDate) query.append("startDate", startDate);
    if (endDate) query.append("endDate", endDate);

    const res = await fetch(`${API_BASE_URL}/api/v1/admin/cashflow?${query.toString()}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
    });

    if (res.ok) {
      const data = await res.json();
      const rawList = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data?.data?.items)
            ? data.data.items
            : null;
      if (rawList) {
        return rawList.map((item: Record<string, unknown>) =>
          normalizeCashflowEntry(item),
        );
      }
    }
  } catch {
    // Backend offline -> fallback ke local storage
  }

  // Fallback Client-side Filter
  let list = getStoredEntries();

  if (params?.type && params.type !== "ALL") {
    list = list.filter((item) => item.type === params.type);
  }

  if (params?.category) {
    list = list.filter((item) => item.category === params.category);
  }

  if (params?.paymentMethod && params.paymentMethod !== "ALL") {
    list = list.filter((item) => item.paymentMethod === params.paymentMethod);
  }

  if (params?.search) {
    const q = params.search.trim().toLowerCase();
    list = list.filter(
      (item) =>
        item.description.toLowerCase().includes(q) ||
        (item.notes && item.notes.toLowerCase().includes(q))
    );
  }

  if (params?.period) {
    const now = new Date();
    if (params.period === "THIS_MONTH") {
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();
      list = list.filter((item) => {
        const d = new Date(item.entryDate);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      });
    } else if (params.period === "LAST_30_DAYS") {
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      list = list.filter((item) => new Date(item.entryDate) >= thirtyDaysAgo);
    } else if (params.period === "LAST_7_DAYS") {
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      list = list.filter((item) => new Date(item.entryDate) >= sevenDaysAgo);
    }
  }

  // Urutkan transaksi terbaru di atas
  return list.sort(
    (a, b) => new Date(b.entryDate).getTime() - new Date(a.entryDate).getTime()
  );
}

/**
 * Menghitung KPI Statistik Ringkasan Cashflow
 */
export async function getCashflowStats(
  params?: CashflowFilterParams
): Promise<CashflowStats> {
  // Coba request ke Backend
  try {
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

    if (res.ok) {
      const json = await res.json();
      const d = json?.data || json;
      if (d && (typeof d.netBalance === "number" || typeof d.currentBalance === "number")) {
        return {
          currentBalance: Number(d.netBalance ?? d.currentBalance ?? 0),
          totalIncome: Number(d.totalIncome ?? 0),
          totalExpense: Number(d.totalExpense ?? 0),
          transactionCount: Number(d.transactionCount ?? d.totalCount ?? 0),
        };
      }
    }
  } catch {
    // Fallback hitung di client
  }

  const entries = await getCashflowEntries(params);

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
 * Membuat entri transaksi cashflow baru
 */
export async function createCashflowEntry(
  input: CreateCashflowInput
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
  input: UpdateCashflowInput
): Promise<CashflowEntry> {
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/cashflow/${input.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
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
    `ceciz-cashflow-${new Date().toISOString().split("T")[0]}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

