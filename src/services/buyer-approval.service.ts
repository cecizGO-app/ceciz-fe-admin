import type {
  BuyerAccountRequest,
  BuyerApprovalFilter,
  BuyerApprovalStats,
  BuyerApprovalStatus,
  LineGroup,
} from "@/types/buyer-approval";

const BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) ||
  "https://ceciz-backend.vercel.app";

function normalizeBackendRequest(
  raw: Record<string, unknown>,
): BuyerAccountRequest {
  const statusRaw = String(
    raw.approvalStatus ??
      raw.approval_status ??
      raw.verificationStatus ??
      raw.status ??
      "PENDING",
  ).toUpperCase();
  const rawGroupVal = raw.lineGroup ?? raw.line_group ?? raw.group;
  const groupRaw = rawGroupVal
    ? String(rawGroupVal).toUpperCase().replace(/\s+/g, "_")
    : "";
  const resolvedLineGroup: LineGroup | null =
    groupRaw === "GO_1" ? "GO_1" : groupRaw === "GO_2" ? "GO_2" : null;
  const approverRaw = raw.approvedBy ?? raw.verifiedBy;
  const approvedByName =
    typeof approverRaw === "object" && approverRaw !== null
      ? String((approverRaw as { name?: unknown }).name ?? "") || null
      : approverRaw
        ? String(approverRaw)
        : null;

  return {
    id: String(raw.id ?? ""),
    name: String(raw.name ?? raw.dnLine ?? raw.dn_line ?? "-"),
    email: String(raw.email ?? "-"),
    dnLine: String(
      raw.dnLine ?? raw.dn_line ?? raw.displayName ?? raw.name ?? "-",
    ),
    idLine: String(raw.idLine ?? raw.id_line ?? raw.lineId ?? "-").replace(
      /^@/,
      "",
    ),
    lineGroup: resolvedLineGroup,
    approvalStatus: (["PENDING", "APPROVED", "REJECTED"].includes(statusRaw)
      ? statusRaw
      : "PENDING") as BuyerApprovalStatus,
    requestedAt: String(
      raw.approvalSubmittedAt ??
        raw.requestedAt ??
        raw.requested_at ??
        raw.submittedAt ??
        raw.createdAt ??
        new Date().toISOString(),
    ),
    approvedBy: approvedByName,
    approvedAt: raw.approvedAt
      ? String(raw.approvedAt)
      : raw.verifiedAt
        ? String(raw.verifiedAt)
        : null,
    rejectReason: raw.approvalRejectReason
      ? String(raw.approvalRejectReason)
      : raw.rejectReason
        ? String(raw.rejectReason)
        : raw.reject_reason
          ? String(raw.reject_reason)
          : null,
    avatarUrl: raw.image ? String(raw.image) : null,
  };
}

function readNumericStat(val: unknown): number | undefined {
  if (typeof val === "number" && !Number.isNaN(val)) return val;
  if (
    typeof val === "string" &&
    val.trim() !== "" &&
    !Number.isNaN(Number(val))
  ) {
    return Number(val);
  }
  if (typeof val === "object" && val !== null) {
    const obj = val as Record<string, unknown>;
    return readNumericStat(obj.count ?? obj.total ?? obj.value);
  }
  return undefined;
}

function normalizeBackendStats(
  sd: Record<string, unknown>,
  fallback: BuyerApprovalStats,
): BuyerApprovalStats {
  const tabCounts = (sd.tabCounts as Record<string, unknown> | undefined) ?? {};
  const groupCounts =
    (sd.groupCounts as Record<string, unknown> | undefined) ?? {};
  const memberAktif =
    typeof sd.totalMemberAktif === "object" && sd.totalMemberAktif !== null
      ? (sd.totalMemberAktif as Record<string, unknown>)
      : typeof sd.memberAktif === "object" && sd.memberAktif !== null
        ? (sd.memberAktif as Record<string, unknown>)
        : undefined;

  const pendingCount =
    readNumericStat(sd.pendingCount) ??
    readNumericStat(tabCounts.pending) ??
    readNumericStat(sd.menungguPersetujuan) ??
    readNumericStat(sd.pending) ??
    fallback.pendingCount;

  const approvedCount =
    readNumericStat(sd.approvedCount) ??
    readNumericStat(tabCounts.approved) ??
    readNumericStat(sd.akunDisetujui) ??
    readNumericStat(sd.disetujui) ??
    readNumericStat(sd.approved) ??
    fallback.approvedCount;

  const rejectedCount =
    readNumericStat(sd.rejectedCount) ??
    readNumericStat(tabCounts.rejected) ??
    readNumericStat(sd.pengajuanDitolak) ??
    readNumericStat(sd.ditolak) ??
    readNumericStat(sd.rejected) ??
    fallback.rejectedCount;

  const go1Count =
    readNumericStat(sd.go1Count) ??
    readNumericStat(memberAktif?.go1) ??
    readNumericStat(memberAktif?.GO_1) ??
    readNumericStat(groupCounts.GO_1) ??
    readNumericStat(groupCounts.go1) ??
    readNumericStat(sd.go1) ??
    fallback.go1Count;

  const go2Count =
    readNumericStat(sd.go2Count) ??
    readNumericStat(memberAktif?.go2) ??
    readNumericStat(memberAktif?.GO_2) ??
    readNumericStat(groupCounts.GO_2) ??
    readNumericStat(groupCounts.go2) ??
    readNumericStat(sd.go2) ??
    fallback.go2Count;

  const totalActiveMembers =
    readNumericStat(sd.totalActiveMembers) ??
    readNumericStat(sd.totalMemberAktif) ??
    readNumericStat(sd.memberAktif) ??
    (go1Count + go2Count > 0 ? go1Count + go2Count : approvedCount);

  return {
    pendingCount,
    approvedCount,
    rejectedCount,
    go1Count,
    go2Count,
    totalActiveMembers,
  };
}

export function computeBuyerApprovalStats(
  items: BuyerAccountRequest[],
): BuyerApprovalStats {
  return {
    pendingCount: items.filter((i) => i.approvalStatus === "PENDING").length,
    approvedCount: items.filter((i) => i.approvalStatus === "APPROVED").length,
    rejectedCount: items.filter((i) => i.approvalStatus === "REJECTED").length,
    go1Count: items.filter(
      (i) => i.lineGroup === "GO_1" && i.approvalStatus === "APPROVED",
    ).length,
    go2Count: items.filter(
      (i) => i.lineGroup === "GO_2" && i.approvalStatus === "APPROVED",
    ).length,
  };
}

export interface BuyerRequestsResponse {
  items: BuyerAccountRequest[];
  stats: BuyerApprovalStats;
  source: "api";
}

function extractRawList(json: unknown): Array<Record<string, unknown>> {
  const obj = json as Record<string, unknown> | null;
  if (!obj) return [];
  if (Array.isArray(obj.data)) return obj.data as Array<Record<string, unknown>>;
  if (
    obj.data &&
    typeof obj.data === "object" &&
    Array.isArray((obj.data as Record<string, unknown>).items)
  ) {
    return (obj.data as Record<string, unknown>).items as Array<
      Record<string, unknown>
    >;
  }
  if (Array.isArray(obj.items)) return obj.items as Array<Record<string, unknown>>;
  if (Array.isArray(json)) return json as Array<Record<string, unknown>>;
  return [];
}

/**
 * GET /api/v1/admin/buyer-approvals/stats
 */
export async function getBuyerApprovalStatsApi(): Promise<BuyerApprovalStats> {
  const res = await fetch(`${BASE_URL}/api/v1/admin/buyer-approvals/stats`, {
    method: "GET",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        `Gagal memuat statistik persetujuan akun buyer (HTTP ${res.status})`,
    );
  }
  const sd = (json?.data || json || {}) as Record<string, unknown>;
  return normalizeBackendStats(sd, {
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    go1Count: 0,
    go2Count: 0,
    totalActiveMembers: 0,
  });
}

async function fetchBuyerRequestsPage(
  filter: BuyerApprovalFilter | undefined,
  page: number,
  limit: number,
): Promise<{
  list: Array<Record<string, unknown>>;
  totalPages: number;
}> {
  const url = new URL(`${BASE_URL}/api/v1/admin/buyer-approvals`);
  if (filter?.status && filter.status !== "ALL") {
    url.searchParams.set("status", filter.status);
  }
  if (filter?.lineGroup && filter.lineGroup !== "ALL") {
    url.searchParams.set("lineGroup", filter.lineGroup);
  }
  if (filter?.search?.trim()) {
    url.searchParams.set("search", filter.search.trim());
  }
  url.searchParams.set("page", String(page));
  url.searchParams.set("limit", String(limit));

  const res = await fetch(url.toString(), {
    method: "GET",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        (res.status === 401
          ? "Sesi login berakhir (401). Silakan login ulang."
          : res.status === 403
            ? "Akses ditolak: Anda tidak memiliki izin melihat persetujuan akun buyer (403)."
            : `Gagal memuat daftar pengajuan akun buyer (HTTP ${res.status})`),
    );
  }

  const totalPages = Number(json?.meta?.totalPages ?? 1);
  return {
    list: extractRawList(json),
    totalPages: Number.isFinite(totalPages) && totalPages > 0 ? totalPages : 1,
  };
}

/**
 * GET /api/v1/admin/buyer-approvals & GET /api/v1/admin/buyer-approvals/stats
 * Mengambil seluruh halaman secara otomatis agar data > 100 buyer tidak terpotong
 */
export async function getBuyerRequestsApi(
  filter?: BuyerApprovalFilter,
): Promise<BuyerRequestsResponse> {
  const PAGE_LIMIT = 100;

  const [firstPage, statsRes] = await Promise.all([
    fetchBuyerRequestsPage(filter, 1, PAGE_LIMIT),
    getBuyerApprovalStatsApi().catch(() => null),
  ]);

  const rawList: Array<Record<string, unknown>> = [...firstPage.list];
  const maxPages = Math.min(firstPage.totalPages, 20);
  if (maxPages > 1) {
    const restPages = await Promise.all(
      Array.from({ length: maxPages - 1 }, (_, idx) =>
        fetchBuyerRequestsPage(filter, idx + 2, PAGE_LIMIT),
      ),
    );
    for (const p of restPages) {
      rawList.push(...p.list);
    }
  }

  const items = rawList
    .map(normalizeBackendRequest)
    .sort((a, b) => {
      const timeA = new Date(a.requestedAt).getTime();
      const timeB = new Date(b.requestedAt).getTime();
      return filter?.status === "PENDING" ? timeA - timeB : timeB - timeA;
    });

  const stats = statsRes ?? computeBuyerApprovalStats(items);
  return { items, stats, source: "api" };
}

/**
 * PATCH /api/v1/admin/buyer-approvals/:id/verify
 */
export async function verifyBuyerAccountApi(params: {
  id: string;
  action: "APPROVE" | "REJECT";
  rejectReason?: string;
  adminName?: string;
}): Promise<{ source: "api" }> {
  const res = await fetch(
    `${BASE_URL}/api/v1/admin/buyer-approvals/${params.id}/verify`,
    {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: params.action === "APPROVE" ? "APPROVED" : "REJECTED",
        ...(params.rejectReason ? { rejectReason: params.rejectReason } : {}),
      }),
    },
  );
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        `Gagal memverifikasi akun buyer (HTTP ${res.status})`,
    );
  }
  return { source: "api" };
}

/**
 * POST /api/v1/admin/buyer-approvals/bulk-verify
 */
export async function bulkVerifyBuyerAccountsApi(params: {
  ids: string[];
  action: "APPROVE" | "REJECT";
  rejectReason?: string;
  adminName?: string;
}): Promise<{ source: "api" }> {
  const res = await fetch(
    `${BASE_URL}/api/v1/admin/buyer-approvals/bulk-verify`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        buyerIds: params.ids,
        status: params.action === "APPROVE" ? "APPROVED" : "REJECTED",
        ...(params.rejectReason ? { rejectReason: params.rejectReason } : {}),
      }),
    },
  );
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        `Gagal memverifikasi akun buyer secara massal (HTTP ${res.status})`,
    );
  }
  return { source: "api" };
}
