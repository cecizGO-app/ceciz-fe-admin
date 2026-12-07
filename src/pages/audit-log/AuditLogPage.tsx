import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Shield,
  Search,
  RefreshCw,
  AlertCircle,
  Lock,
  Filter,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  getAuditLogsApi,
  type AuditLogEntry,
} from "@/services/audit-log.service";
import { getBuyerRequestsApi } from "@/services/buyer-approval.service";
import { getAdminUsersApi, getBatchesApi } from "@/services/batch.service";
import { getAdminInvoicesApi } from "@/services/invoice.service";

const ACTION_BADGE_MAP: Record<
  string,
  { label: string; tone: string; dot: string }
> = {
  APPROVE_BUYER: {
    label: "Approve Buyer",
    tone: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
  },
  REJECT_BUYER: {
    label: "Reject Buyer",
    tone: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500",
  },
  APPROVE_PAYMENT: {
    label: "Approve Bayar",
    tone: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
  },
  REJECT_PAYMENT: {
    label: "Reject Bayar",
    tone: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500",
  },
  WAIVE_PENALTY: {
    label: "Reset Denda",
    tone: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  OPER_SLOT: {
    label: "Oper Slot",
    tone: "bg-purple-50 text-purple-700 border-purple-200",
    dot: "bg-purple-500",
  },
  DELETE_CASHFLOW: {
    label: "Hapus Cashflow",
    tone: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500",
  },
};

const ENTITY_LABEL_MAP: Record<string, string> = {
  USER: "Akun Buyer",
  BUYER: "Akun Buyer",
  PAYMENT: "Pembayaran Batch",
  TAX_PAYMENT: "Pembayaran Tax",
  INVOICE: "Rekapan Jajan",
  TAX_INVOICE: "Tagihan Tax",
  BATCH: "Batch",
  BATCH_ITEM: "Slot Batch",
  CASHFLOW: "Cashflow",
  CASHFLOW_ENTRY: "Cashflow",
  PO_ALBUM: "PO Album",
};

const PAGE_SIZE = 10;

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "AD"
  );
}

function formatRoleLabel(role?: string): string {
  if (!role) return "Admin";
  const upper = role.toUpperCase();
  if (upper === "OWNER") return "Owner";
  if (upper === "STAFF") return "Staff";
  return role;
}

function formatDateParts(iso: string): { date: string; time: string } {
  try {
    const d = new Date(iso);
    const date = d.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const time = d.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return { date, time: `${time} WIB` };
  } catch {
    return { date: iso, time: "" };
  }
}

function getReadableObject(
  log: AuditLogEntry,
  lookupMap: Record<string, string>,
): {
  category: string;
  sublabel?: string;
} {
  const key = (log.entityType || "").toUpperCase();
  const category =
    ENTITY_LABEL_MAP[key] ||
    (log.action.includes("BUYER")
      ? "Akun Buyer"
      : log.action.includes("PAYMENT")
        ? "Pembayaran"
        : log.action.includes("PENALTY")
          ? "Tagihan"
          : log.action.includes("SLOT")
            ? "Slot Batch"
            : log.action.includes("CASHFLOW")
              ? "Cashflow"
              : "Sistem");

  const meta = log.metadata || {};
  const friendlyName =
    meta.buyerName ||
    meta.newBuyerName ||
    meta.batchCode ||
    meta.invoiceNumber ||
    meta.description;

  if (friendlyName) {
    return {
      category,
      sublabel: String(friendlyName),
    };
  }

  const resolvedFromLookup =
    log.targetId && log.targetId !== "-" ? lookupMap[log.targetId] : undefined;

  if (resolvedFromLookup) {
    return {
      category,
      sublabel: resolvedFromLookup,
    };
  }

  return { category };
}

function getReadableDescription(log: AuditLogEntry): {
  summary: string;
  reason?: string;
} {
  const meta = log.metadata || {};
  const reasonText = log.reason?.trim() || undefined;

  switch (log.action) {
    case "APPROVE_BUYER":
      return {
        summary: "Pengajuan akun buyer disetujui.",
        reason: reasonText,
      };
    case "REJECT_BUYER":
      return {
        summary: "Pengajuan akun buyer ditolak.",
        reason: reasonText,
      };
    case "APPROVE_PAYMENT": {
      const amount = Number(meta.amount ?? 0);
      return {
        summary:
          amount > 0
            ? `Pembayaran Rp ${amount.toLocaleString("id-ID")} disetujui.`
            : "Bukti pembayaran disetujui.",
        reason: reasonText,
      };
    }
    case "REJECT_PAYMENT":
      return {
        summary: "Bukti pembayaran ditolak.",
        reason: reasonText,
      };
    case "WAIVE_PENALTY": {
      const prevPenalty = Number(meta.previousPenalty ?? meta.penaltyAmount ?? 0);
      return {
        summary:
          prevPenalty > 0
            ? `Denda Rp ${prevPenalty.toLocaleString("id-ID")} direset ke Rp 0.`
            : "Denda keterlambatan direset ke Rp 0.",
        reason: reasonText,
      };
    }
    case "OPER_SLOT": {
      const targetName = meta.newBuyerName
        ? String(meta.newBuyerName)
        : "buyer baru";
      return {
        summary: `Kepemilikan slot dipindahkan ke ${targetName}.`,
        reason: reasonText,
      };
    }
    case "DELETE_CASHFLOW": {
      const desc = meta.description ? ` "${String(meta.description)}"` : "";
      const amount = Number(meta.amount ?? 0);
      const amountPart =
        amount > 0 ? ` (Rp ${amount.toLocaleString("id-ID")})` : "";
      return {
        summary: `Catatan cashflow${desc}${amountPart} dihapus.`,
        reason: reasonText,
      };
    }
    default:
      return {
        summary: "Aksi tercatat oleh sistem.",
        reason: reasonText,
      };
  }
}

export const AuditLogPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [lookupMap, setLookupMap] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  // Muat peta ID -> Nama Asli (Buyer, Batch, Rekapan Jajan) sekali saat halaman dibuka
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getBuyerRequestsApi(),
      getAdminUsersApi({ role: "BUYER" }),
      getBatchesApi(),
      getAdminInvoicesApi(),
    ]).then(([approvalsRes, usersRes, batchesRes, invoicesRes]) => {
      if (!active) return;
      const nextMap: Record<string, string> = {};

      if (usersRes.status === "fulfilled") {
        for (const u of usersRes.value) {
          const handle = u.idLine ? ` (@${u.idLine.replace(/^@/, "")})` : "";
          nextMap[u.id] = `${u.dnLine || u.name}${handle}`;
        }
      }

      if (approvalsRes.status === "fulfilled") {
        for (const req of approvalsRes.value.items) {
          const handle = req.idLine ? ` (@${req.idLine.replace(/^@/, "")})` : "";
          const label = `${req.dnLine || req.name}${handle}`;
          if (req.id) nextMap[req.id] = label;
        }
      }

      if (batchesRes.status === "fulfilled") {
        for (const b of batchesRes.value) {
          const code = `${b.countryCode}-${String(b.batchNumber).padStart(3, "0")}`;
          nextMap[b.id] = b.title ? `${code} · ${b.title}` : code;
        }
      }

      if (invoicesRes.status === "fulfilled") {
        for (const inv of invoicesRes.value) {
          nextMap[inv.id] = `${inv.buyerName} · ${inv.batchCode}`;
        }
      }

      setLookupMap(nextMap);
    });

    return () => {
      active = false;
    };
  }, []);

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    setErrorNotice(null);
    try {
      const data = await getAuditLogsApi({
        action: actionFilter,
      });
      setLogs(data);
    } catch (err) {
      setLogs([]);
      setErrorNotice(
        err instanceof Error
          ? err.message
          : "Gagal memuat Audit Log dari server.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((item) => {
      if (actionFilter !== "ALL" && item.action !== actionFilter) return false;
      if (q) {
        const obj = getReadableObject(item, lookupMap);
        const desc = getReadableDescription(item);
        const searchable = [
          item.actorName,
          item.action,
          obj.category,
          obj.sublabel || "",
          desc.summary,
          desc.reason || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!searchable.includes(q)) return false;
      }
      return true;
    });
  }, [logs, actionFilter, searchQuery, lookupMap]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(safePage * PAGE_SIZE, filtered.length);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <nav className="flex items-center gap-1.5 text-xs text-[#71717A] mb-1">
            <span>Sistem</span>
            <span>&gt;</span>
            <span className="text-[#EC4899] font-medium">Audit Log</span>
          </nav>
          <h1 className="text-[24px] sm:text-[30px] font-bold text-[#18181B] tracking-tight flex items-center gap-2.5">
            <span>Audit Log</span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF5FA] border border-[#FBCFE8] text-[#EC4899]">
              <Lock className="w-3 h-3" />
              Permanen
            </span>
          </h1>
          <p className="text-xs sm:text-[14px] text-[#71717A] mt-1 leading-relaxed">
            Riwayat permanen seluruh aksi penting admin.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={loadLogs}
          disabled={isLoading}
          className="h-10 sm:h-11 px-3.5 rounded-[12px] border-[#FBCFE8] bg-white hover:bg-[#FFF5FA] text-xs font-semibold text-[#71717A] hover:text-[#EC4899] gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-[#EC4899] ${isLoading ? "animate-spin" : ""}`}
          />
          <span>Refresh</span>
        </Button>
      </div>

      {errorNotice && (
        <div className="p-3.5 rounded-[14px] bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>Info:</strong> {errorNotice} Data akan tampil otomatis begitu
            fitur tersedia di server.
          </div>
        </div>
      )}

      {/* Main Card — seragam dengan Rekapan Jajan & Batch */}
      <Card className="p-5 sm:p-6 rounded-[24px] border border-[#FBCFE8]/50 bg-white shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama admin, aksi, atau alasan..."
              className="h-10 pl-9 rounded-[10px] border-[#FBCFE8] text-xs text-[#18181B] bg-white"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <Filter className="w-3.5 h-3.5 text-[#71717A] hidden sm:block" />
            <Select
              value={actionFilter}
              onValueChange={(v) => {
                setActionFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-52 rounded-[10px] border-[#FBCFE8] text-xs bg-white text-[#18181B]">
                <SelectValue placeholder="Semua Aksi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Aksi</SelectItem>
                <SelectItem value="APPROVE_BUYER">Approve Buyer</SelectItem>
                <SelectItem value="REJECT_BUYER">Reject Buyer</SelectItem>
                <SelectItem value="APPROVE_PAYMENT">Approve Bayar</SelectItem>
                <SelectItem value="REJECT_PAYMENT">Reject Bayar</SelectItem>
                <SelectItem value="WAIVE_PENALTY">Reset Denda</SelectItem>
                <SelectItem value="OPER_SLOT">Oper Slot</SelectItem>
                <SelectItem value="DELETE_CASHFLOW">Hapus Cashflow</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-xs text-[#71717A]">
            Memuat catatan Audit Log dari server...
          </div>
        ) : paginated.length === 0 ? (
          <div className="py-12 text-center space-y-2 border border-dashed border-[#FBCFE8] rounded-[14px] bg-[#FFF5FA]/30">
            <Shield className="w-8 h-8 text-[#EC4899]/50 mx-auto" />
            <p className="text-sm font-semibold text-[#18181B]">
              Belum ada catatan Audit Log pada filter ini
            </p>
            <p className="text-xs text-[#71717A]">
              Setiap aksi penting admin akan muncul otomatis di sini.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card View (< md) */}
            <div className="md:hidden space-y-3">
              {paginated.map((log) => {
                const badge = ACTION_BADGE_MAP[log.action] || {
                  label: log.action,
                  tone: "bg-slate-100 text-slate-700 border-slate-200",
                  dot: "bg-slate-400",
                };
                const { date, time } = formatDateParts(log.createdAt);
                const obj = getReadableObject(log, lookupMap);
                const desc = getReadableDescription(log);

                return (
                  <div
                    key={log.id}
                    className="p-4 rounded-[14px] border border-[#FCE7F3] bg-[#FFF5FA]/25 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-[#FFF5FA] border border-[#FBCFE8] flex items-center justify-center text-[11px] font-bold text-[#EC4899] shrink-0">
                          {getInitials(log.actorName)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#18181B] truncate">
                            {log.actorName}
                          </p>
                          <p className="text-[11px] text-[#52525B]">
                            {formatRoleLabel(log.actorRole)} · {date}, {time}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 ${badge.tone}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                        {badge.label}
                      </span>
                    </div>

                    <div className="bg-white rounded-[10px] border border-[#FCE7F3] px-3 py-2.5 space-y-1">
                      <div className="text-xs font-semibold text-[#18181B]">
                        {obj.category}
                        {obj.sublabel && (
                          <span className="font-normal text-[#52525B]">
                            {" "}
                            · {obj.sublabel}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#3F3F46] leading-relaxed">
                        {desc.summary}
                      </p>
                      {desc.reason && (
                        <p className="text-xs text-[#18181B] bg-[#FFF5FA] border border-[#FBCFE8]/70 rounded-[8px] px-2.5 py-1.5 mt-1.5">
                          <span className="font-semibold text-[#EC4899]">
                            Alasan:
                          </span>{" "}
                          {desc.reason}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View (md+) — seragam dengan BatchTable & Rekapan Jajan */}
            <div className="hidden md:block">
              <div className="rounded-[14px] border border-[#FCE7F3] overflow-hidden bg-white">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#FFF5FA]/60 border-b border-[#FCE7F3] hover:bg-[#FFF5FA]/60">
                      <TableHead className="py-3.5 pl-5 pr-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase w-[16%]">
                        Waktu
                      </TableHead>
                      <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase w-[18%]">
                        Admin
                      </TableHead>
                      <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase w-[16%]">
                        Aksi
                      </TableHead>
                      <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase w-[18%]">
                        Objek
                      </TableHead>
                      <TableHead className="py-3.5 pl-4 pr-5 text-[11px] font-bold text-[#71717A] tracking-wider uppercase w-[32%]">
                        Keterangan
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginated.map((log) => {
                      const badge = ACTION_BADGE_MAP[log.action] || {
                        label: log.action,
                        tone: "bg-slate-100 text-slate-700 border-slate-200",
                        dot: "bg-slate-400",
                      };
                      const { date, time } = formatDateParts(log.createdAt);
                      const obj = getReadableObject(log, lookupMap);
                      const desc = getReadableDescription(log);

                      return (
                        <TableRow
                          key={log.id}
                          className="border-b border-[#FCE7F3]/80 last:border-b-0 hover:bg-[#FFF5FA]/40 transition-colors"
                        >
                          <TableCell className="py-4 pl-5 pr-4 align-middle whitespace-nowrap">
                            <div className="text-[13px] font-semibold text-[#18181B]">
                              {date}
                            </div>
                            <div className="text-[11px] text-[#52525B] mt-0.5 tabular-nums">
                              {time}
                            </div>
                          </TableCell>

                          <TableCell className="py-4 px-4 align-middle">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-[#FFF5FA] border border-[#FBCFE8] flex items-center justify-center text-[11px] font-bold text-[#EC4899] shrink-0">
                                {getInitials(log.actorName)}
                              </div>
                              <div className="min-w-0">
                                <div className="text-[13px] font-semibold text-[#18181B] truncate">
                                  {log.actorName}
                                </div>
                                <div className="text-[11px] text-[#52525B]">
                                  {formatRoleLabel(log.actorRole)}
                                </div>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="py-4 px-4 align-middle whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${badge.tone}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${badge.dot}`}
                              />
                              {badge.label}
                            </span>
                          </TableCell>

                          <TableCell className="py-4 px-4 align-middle">
                            <div className="text-[13px] font-semibold text-[#18181B]">
                              {obj.category}
                            </div>
                            {obj.sublabel && (
                              <div
                                className="text-[11px] text-[#52525B] mt-0.5 truncate max-w-[200px]"
                                title={obj.sublabel}
                              >
                                {obj.sublabel}
                              </div>
                            )}
                          </TableCell>

                          <TableCell className="py-4 pl-4 pr-5 align-middle whitespace-normal">
                            <p className="text-[13px] text-[#18181B] leading-snug">
                              {desc.summary}
                            </p>
                            {desc.reason && (
                              <p className="text-xs text-[#3F3F46] mt-1 leading-snug">
                                <span className="font-semibold text-[#EC4899]">
                                  Alasan:
                                </span>{" "}
                                {desc.reason}
                              </p>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                <TablePagination
                  currentPage={safePage}
                  totalPages={totalPages}
                  startIndex={startIndex}
                  endIndex={endIndex}
                  totalCount={filtered.length}
                  itemLabel="log audit"
                  onPageChange={setPage}
                />
              </div>
            </div>

            {/* Mobile Pagination */}
            <div className="md:hidden rounded-[14px] border border-[#FCE7F3] overflow-hidden bg-white">
              <TablePagination
                currentPage={safePage}
                totalPages={totalPages}
                startIndex={startIndex}
                endIndex={endIndex}
                totalCount={filtered.length}
                itemLabel="log audit"
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </Card>
    </div>
  );
};

export default AuditLogPage;
