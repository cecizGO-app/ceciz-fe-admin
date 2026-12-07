const BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) ||
  "https://ceciz-backend.vercel.app";

export interface WhInvoiceAllocation {
  batchId: string;
  batchCode: string;
  pcs: number;
  ratio: number; // 0..1
  allocatedAmount: number;
}

export interface WhInvoiceRecord {
  id: string;
  whInvoiceTotal: number;
  invoiceDate: string;
  coveredBatchIds: string[];
  allocations: WhInvoiceAllocation[];
  notes?: string;
  createdAt: string;
}

export interface CreateWhInvoiceInput {
  whInvoiceTotal: number;
  invoiceDate: string;
  coveredBatchIds: string[];
  notes?: string;
}

function normalizeWhInvoice(raw: Record<string, unknown>): WhInvoiceRecord {
  const coveredBatchIds = Array.isArray(raw.coveredBatchIds)
    ? (raw.coveredBatchIds as string[])
    : [];
  const ratioObj =
    raw.allocationRatio && typeof raw.allocationRatio === "object"
      ? (raw.allocationRatio as Record<string, number>)
      : {};
  const amountObj =
    raw.allocatedAmount && typeof raw.allocatedAmount === "object"
      ? (raw.allocatedAmount as Record<string, number>)
      : {};

  const rawAllocList = Array.isArray(raw.allocations)
    ? (raw.allocations as Array<Record<string, unknown>>)
    : Array.isArray(raw.allocationDetail)
      ? (raw.allocationDetail as Array<Record<string, unknown>>)
      : null;

  const grandTotalPcs = rawAllocList
    ? rawAllocList.reduce(
        (sum, a) => sum + Number(a.pcs ?? a.totalPcs ?? 0),
        0,
      )
    : 0;

  const allocations: WhInvoiceAllocation[] = rawAllocList
    ? rawAllocList.map((a) => {
        const pcs = Number(a.pcs ?? a.totalPcs ?? 0);
        const explicitRatio = Number(a.ratio ?? 0);
        const computedRatio =
          explicitRatio > 0
            ? explicitRatio
            : grandTotalPcs > 0
              ? pcs / grandTotalPcs
              : rawAllocList.length > 0
                ? 1 / rawAllocList.length
                : 0;
        return {
          batchId: String(a.batchId ?? ""),
          batchCode: String(a.batchCode ?? a.batchId ?? "-"),
          pcs,
          ratio: computedRatio,
          allocatedAmount: Number(a.allocatedAmount ?? 0),
        };
      })
    : coveredBatchIds.map((bId) => ({
        batchId: bId,
        batchCode: bId,
        pcs: 0,
        ratio: Number(ratioObj[bId] ?? 0),
        allocatedAmount: Number(amountObj[bId] ?? 0),
      }));

  return {
    id: String(raw.id ?? ""),
    whInvoiceTotal: Number(raw.whInvoiceTotal ?? raw.totalAmount ?? 0),
    invoiceDate: String(raw.invoiceDate ?? raw.createdAt ?? new Date().toISOString()).split("T")[0],
    coveredBatchIds,
    allocations,
    notes: raw.notes ? String(raw.notes) : undefined,
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
  };
}

/**
 * GET /api/v1/admin/wh-invoices (PRD Admin §6.3)
 */
export async function getWhInvoicesApi(): Promise<WhInvoiceRecord[]> {
  const res = await fetch(`${BASE_URL}/api/v1/admin/wh-invoices?limit=100`, {
    method: "GET",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        (res.status === 404
          ? "Fitur Tagihan PC Multi-Batch belum aktif di server."
          : `Gagal memuat riwayat Tagihan PC Multi-Batch (HTTP ${res.status})`),
    );
  }
  const rawList: Array<Record<string, unknown>> = Array.isArray(json?.data)
    ? json.data
    : Array.isArray(json?.data?.items)
      ? json.data.items
      : Array.isArray(json)
        ? json
        : [];
  return rawList.map(normalizeWhInvoice);
}

/**
 * POST /api/v1/admin/wh-invoices (PRD Admin §6.3)
 * Distribusi proporsional ke kolom tagihan_pc masing-masing batch
 */
export async function createWhInvoiceApi(
  payload: CreateWhInvoiceInput,
): Promise<WhInvoiceRecord> {
  const res = await fetch(`${BASE_URL}/api/v1/admin/wh-invoices`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        (res.status === 404
          ? "Fitur Tagihan PC Multi-Batch belum aktif di server."
          : `Gagal menyimpan Tagihan PC Multi-Batch (HTTP ${res.status})`),
    );
  }
  return normalizeWhInvoice((json?.data || json || {}) as Record<string, unknown>);
}
