import type {
  PoAlbumOrder,
  PaymentMethodType,
  PoTrackingStatus,
} from "@/types/po-album";
import { PO_TRACKING_STATUS_LIST } from "@/types/po-album";

const BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) ||
  "https://ceciz-backend.vercel.app";

function mapBackendMethod(method?: unknown): PaymentMethodType {
  const m = String(method ?? "BCA").toUpperCase();
  if (m === "QRIS") return "QRIS";
  if (m === "SEABANK") return "SeaBank";
  if (m === "SPAY" || m === "SHOPEEPAY") return "ShopeePay";
  return "BCA";
}

function mapFrontendMethodToBackend(method?: PaymentMethodType): "BCA" | "QRIS" | "SEABANK" | "SPAY" {
  switch (method) {
    case "QRIS":
      return "QRIS";
    case "SeaBank":
      return "SEABANK";
    case "ShopeePay":
      return "SPAY";
    default:
      return "BCA";
  }
}

function mapBackendTrackingStatus(raw?: unknown): PoTrackingStatus {
  const s = String(raw ?? "PO").toUpperCase().replace(/\s+/g, "_");
  if ((PO_TRACKING_STATUS_LIST as string[]).includes(s)) {
    return s as PoTrackingStatus;
  }
  return "PO";
}

function normalizeBackendPoAlbum(raw: Record<string, unknown>): PoAlbumOrder {
  const buyerObj = (raw.buyer as Record<string, unknown> | undefined) || {};
  const idLine = buyerObj.idLine ? String(buyerObj.idLine).trim() : "";
  const buyerName = String(buyerObj.dnLine ?? buyerObj.name ?? raw.buyerName ?? "Buyer");
  const buyerHandle = idLine
    ? `@${idLine.replace(/^@/, "")}`
    : buyerObj.email
      ? String(buyerObj.email)
      : buyerName;

  const dp = Number(raw.dpAmount ?? raw.dp ?? 0) || 0;
  const fp = Number(raw.fpAmount ?? raw.fp ?? 0) || 0;
  const qty = Number(raw.qty ?? 1) || 1;
  const harga = Number(raw.harga ?? Math.round((dp + fp) / Math.max(1, qty))) || 0;

  return {
    id: String(raw.id ?? ""),
    batch: String(raw.batchNumber ?? raw.batch ?? "-"),
    buyerId: String(buyerObj.id ?? raw.buyerId ?? ""),
    buyer: buyerHandle,
    buyerName,
    album: String(raw.itemName ?? raw.album ?? "-"),
    member: String(raw.memberName ?? raw.member ?? "All Member"),
    qty,
    harga,
    dp,
    dpDone: Boolean(raw.dpPaid ?? raw.dpDone),
    dpMethod: mapBackendMethod(raw.dpMethod),
    fp,
    fpDone: Boolean(raw.fpPaid ?? raw.fpDone),
    fpMethod: mapBackendMethod(raw.fpMethod),
    trackingStatus: mapBackendTrackingStatus(raw.trackingStatus),
    note: raw.notes != null ? String(raw.notes) : raw.note ? String(raw.note) : "",
    createdAt: raw.createdAt ? String(raw.createdAt) : undefined,
  };
}

export async function fetchPoAlbumOrders(): Promise<PoAlbumOrder[]> {
  const res = await fetch(`${BASE_URL}/api/v1/admin/po-albums?limit=100`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        `Gagal memuat daftar PO Album (HTTP ${res.status})`,
    );
  }

  const rawList: Array<Record<string, unknown>> = Array.isArray(json?.data)
    ? json.data
    : Array.isArray(json?.data?.items)
      ? json.data.items
      : Array.isArray(json)
        ? json
        : [];

  return rawList.map(normalizeBackendPoAlbum);
}

export async function savePoAlbumBatch(
  newOrders: Omit<PoAlbumOrder, "id">[],
): Promise<PoAlbumOrder[]> {
  if (newOrders.length === 0) return [];

  const first = newOrders[0];
  const payload = {
    batchNumber: first.batch,
    itemName: first.album,
    orderType: "PO_ALBUM",
    trackingStatus: first.trackingStatus || "PO",
    items: newOrders.map((o) => ({
      buyerId: o.buyerId || o.buyer,
      buyerName: o.buyerName || o.buyer,
      memberName: o.member || undefined,
      qty: o.qty || 1,
      harga: o.harga > 0 ? o.harga : o.dp + o.fp,
      dpAmount: o.dp,
      dpMethod: mapFrontendMethodToBackend(o.dpMethod),
      dpPaid: o.dpDone,
      fpAmount: o.fp > 0 ? o.fp : null,
      fpMethod: o.fp > 0 || o.fpDone ? mapFrontendMethodToBackend(o.fpMethod) : null,
      fpPaid: o.fpDone,
      notes: o.note?.trim() || null,
    })),
  };

  const res = await fetch(`${BASE_URL}/api/v1/admin/po-albums`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        `Gagal menyimpan PO Album ke server (HTTP ${res.status})`,
    );
  }

  const rawList: Array<Record<string, unknown>> = Array.isArray(json?.data)
    ? json.data
    : Array.isArray(json?.data?.items)
      ? json.data.items
      : json?.data
        ? [json.data]
        : [];

  return rawList.map(normalizeBackendPoAlbum);
}

export async function updatePoAlbumOrder(
  id: string,
  updated: Partial<PoAlbumOrder>,
): Promise<PoAlbumOrder | null> {
  const payload: Record<string, unknown> = {};
  if (updated.batch) payload.batchNumber = updated.batch;
  if (updated.album) payload.itemName = updated.album;
  if (updated.member !== undefined) payload.memberName = updated.member || null;
  if (updated.qty !== undefined) payload.qty = updated.qty;
  if (updated.harga !== undefined) payload.harga = updated.harga;
  if (updated.dp !== undefined) payload.dpAmount = updated.dp;
  if (updated.dpMethod) payload.dpMethod = mapFrontendMethodToBackend(updated.dpMethod);
  if (updated.dpDone !== undefined) payload.dpPaid = updated.dpDone;
  if (updated.fp !== undefined) payload.fpAmount = updated.fp;
  if (updated.fpMethod) payload.fpMethod = mapFrontendMethodToBackend(updated.fpMethod);
  if (updated.fpDone !== undefined) payload.fpPaid = updated.fpDone;
  if (updated.trackingStatus) payload.trackingStatus = updated.trackingStatus;
  if (updated.note !== undefined) payload.notes = updated.note?.trim() || null;

  const res = await fetch(`${BASE_URL}/api/v1/admin/po-albums/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        `Gagal memperbarui PO Album (HTTP ${res.status})`,
    );
  }

  return json?.data ? normalizeBackendPoAlbum(json.data as Record<string, unknown>) : null;
}

export async function deletePoAlbumOrder(id: string): Promise<void> {
  const res = await fetch(`${BASE_URL}/api/v1/admin/po-albums/${id}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.error?.message ||
        json?.message ||
        `Gagal menghapus PO Album (HTTP ${res.status})`,
    );
  }
}
