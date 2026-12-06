import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Shield,
  Search,
  RefreshCw,
  AlertCircle,
  Lock,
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

const ACTION_BADGE_MAP: Record<string, { label: string; tone: string }> = {
  APPROVE_BUYER: {
    label: "Approve Buyer",
    tone: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  REJECT_BUYER: {
    label: "Reject Buyer",
    tone: "bg-rose-50 text-rose-700 border-rose-200",
  },
  APPROVE_PAYMENT: {
    label: "Approve Payment",
    tone: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  REJECT_PAYMENT: {
    label: "Reject Payment",
    tone: "bg-rose-50 text-rose-700 border-rose-200",
  },
  WAIVE_PENALTY: {
    label: "Waive Denda",
    tone: "bg-amber-50 text-amber-700 border-amber-200",
  },
  OPER_SLOT: {
    label: "Oper Slot",
    tone: "bg-purple-50 text-purple-700 border-purple-200",
  },
  DELETE_CASHFLOW: {
    label: "Hapus Cashflow",
    tone: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

const PAGE_SIZE = 12;

export const AuditLogPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    setErrorNotice(null);
    try {
      const data = await getAuditLogsApi({
        action: actionFilter,
        search: searchQuery,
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
  }, [actionFilter, searchQuery]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((item) => {
      if (actionFilter !== "ALL" && item.action !== actionFilter) return false;
      if (
        q &&
        !item.actorName.toLowerCase().includes(q) &&
        !item.targetId.toLowerCase().includes(q) &&
        !item.action.toLowerCase().includes(q) &&
        !(item.reason || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, actionFilter, searchQuery]);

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
          <RefreshCw className={`w-3.5 h-3.5 text-[#EC4899] ${isLoading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {errorNotice && (
        <div className="p-3.5 rounded-[14px] bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>Info:</strong> {errorNotice} Data akan tampil otomatis begitu fitur tersedia di server.
          </div>
        </div>
      )}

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
              placeholder="Cari nama admin, target ID, atau alasan..."
              className="h-10 pl-9 rounded-[10px] border-[#FBCFE8] text-xs bg-white"
            />
          </div>

          <Select
            value={actionFilter}
            onValueChange={(v) => {
              setActionFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-10 w-52 rounded-[10px] border-[#FBCFE8] text-xs bg-white">
              <SelectValue placeholder="Semua Aksi" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Aksi</SelectItem>
              <SelectItem value="APPROVE_BUYER">Approve Buyer</SelectItem>
              <SelectItem value="REJECT_BUYER">Reject Buyer</SelectItem>
              <SelectItem value="APPROVE_PAYMENT">Approve Payment</SelectItem>
              <SelectItem value="REJECT_PAYMENT">Reject Payment</SelectItem>
              <SelectItem value="WAIVE_PENALTY">Waive Denda</SelectItem>
              <SelectItem value="OPER_SLOT">Oper Slot</SelectItem>
              <SelectItem value="DELETE_CASHFLOW">Hapus Cashflow</SelectItem>
            </SelectContent>
          </Select>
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
              Setiap aksi sensitif admin akan muncul otomatis di sini secara permanen.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-[14px] border border-[#FCE7F3] overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#FFF5FA]">
                    <TableHead className="text-[11px] font-bold uppercase">Waktu</TableHead>
                    <TableHead className="text-[11px] font-bold uppercase">Admin</TableHead>
                    <TableHead className="text-[11px] font-bold uppercase">Aksi</TableHead>
                    <TableHead className="text-[11px] font-bold uppercase">Target ID</TableHead>
                    <TableHead className="text-[11px] font-bold uppercase">Alasan / Metadata</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.map((log) => {
                    const badge = ACTION_BADGE_MAP[log.action] || {
                      label: log.action,
                      tone: "bg-slate-100 text-slate-700 border-slate-200",
                    };
                    return (
                      <TableRow key={log.id} className="text-xs">
                        <TableCell className="text-[#71717A] whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </TableCell>
                        <TableCell>
                          <div className="font-semibold text-[#18181B]">{log.actorName}</div>
                          {log.actorEmail && (
                            <div className="text-[11px] text-[#71717A]">{log.actorEmail}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${badge.tone}`}
                          >
                            {badge.label}
                          </span>
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-[#71717A]">
                          {log.targetId.slice(0, 18)}
                        </TableCell>
                        <TableCell className="text-[#18181B] max-w-xs">
                          <div>{log.reason || "-"}</div>
                          {log.metadata && (
                            <div className="text-[10px] text-[#71717A] font-mono truncate mt-0.5">
                              {JSON.stringify(log.metadata)}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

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
        )}
      </Card>
    </div>
  );
};

export default AuditLogPage;
