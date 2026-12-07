const BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) ||
  "https://ceciz-backend.vercel.app";

export type AuditActionType =
  | "APPROVE_BUYER"
  | "REJECT_BUYER"
  | "APPROVE_PAYMENT"
  | "REJECT_PAYMENT"
  | "WAIVE_PENALTY"
  | "OPER_SLOT"
  | "DELETE_CASHFLOW"
  | string;

export interface AuditLogEntry {
  id: string;
  userId: string;
  actorName: string;
  actorEmail?: string;
  actorRole?: string;
  action: AuditActionType;
  entityType?: string;
  targetId: string;
  reason?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

function normalizeAuditLog(raw: Record<string, unknown>): AuditLogEntry {
  const userObj = (raw.user as Record<string, unknown> | undefined) || {};
  const meta =
    raw.metadata && typeof raw.metadata === "object"
      ? (raw.metadata as Record<string, unknown>)
      : null;
  const resolvedReason =
    raw.reason ??
    meta?.reason ??
    meta?.rejectReason ??
    meta?.waiveReason ??
    null;

  return {
    id: String(raw.id ?? ""),
    userId: String(raw.actorId ?? raw.userId ?? userObj.id ?? ""),
    actorName: String(raw.actorName ?? userObj.name ?? "Admin"),
    actorEmail: userObj.email ? String(userObj.email) : undefined,
    actorRole: raw.actorRole ? String(raw.actorRole) : undefined,
    action: String(raw.action ?? "UNKNOWN").toUpperCase(),
    entityType: raw.entityType ? String(raw.entityType) : undefined,
    targetId: String(raw.entityId ?? raw.targetId ?? "-"),
    reason: resolvedReason ? String(resolvedReason) : null,
    metadata: meta,
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
  };
}

/**
 * GET /api/v1/admin/audit-logs (PRD Admin §6.11 - Append-only Audit Trail)
 */
export async function getAuditLogsApi(params?: {
  action?: string;
  search?: string;
  limit?: number;
}): Promise<AuditLogEntry[]> {
  const url = new URL(`${BASE_URL}/api/v1/admin/audit-logs`);
  if (params?.action && params.action !== "ALL") {
    url.searchParams.set("action", params.action);
  }
  if (params?.search?.trim()) {
    url.searchParams.set("search", params.search.trim());
  }
  url.searchParams.set("limit", String(params?.limit ?? 100));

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
        (res.status === 404
          ? "Fitur Audit Log belum aktif di server."
          : `Gagal memuat Audit Log (HTTP ${res.status})`),
    );
  }
  const rawList: Array<Record<string, unknown>> = Array.isArray(json?.data)
    ? json.data
    : Array.isArray(json?.data?.items)
      ? json.data.items
      : Array.isArray(json)
        ? json
        : [];
  return rawList.map(normalizeAuditLog);
}
