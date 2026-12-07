import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  RefreshCw,
  Search,
  Filter,
  ShieldOff,
  CheckCircle2,
  XCircle,
  ReceiptText,
  Eye,
  Loader2,
  ArrowRightLeft,
  Lock,
  MoreHorizontal,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { TablePagination } from "@/components/verification/TablePagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { OperSlotModal } from "@/components/batch/OperSlotModal";
import {
  getAdminInvoicesApi,
  getAdminInvoiceStatsApi,
  getAdminInvoiceDetailApi,
  waiveInvoicePenaltyApi,
} from "@/services/invoice.service";
import type {
  AdminInvoiceItem,
  AdminInvoiceStats,
  AdminInvoiceStatus,
} from "@/types/invoice";
import type { CountryCode } from "@/types/common";

type StatusFilterValue = AdminInvoiceStatus | "ALL" | "HAS_PENALTY";

interface InvoiceAdminPageProps {
  readOnly?: boolean;
}

function formatIDR(val: number): string {
  return (
    "Rp " +
    new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(
      Math.round(val),
    )
  );
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export const InvoiceAdminPage: React.FC<InvoiceAdminPageProps> = ({
  readOnly = false,
}) => {
  const [invoices, setInvoices] = useState<AdminInvoiceItem[]>([]);
  const [stats, setStats] = useState<AdminInvoiceStats>({
    totalInvoices: 0,
    unpaidCount: 0,
    awaitingVerificationCount: 0,
    paidCount: 0,
    overdueCount: 0,
    totalOutstandingAmount: 0,
    totalPenaltyAmount: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>("ALL");
  const [countryFilter, setCountryFilter] = useState<CountryCode | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;

  // Detail Modal
  const [detailTarget, setDetailTarget] = useState<AdminInvoiceItem | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  // Reset / Waive Penalty Modal (Owner only)
  const [waiveTarget, setWaiveTarget] = useState<AdminInvoiceItem | null>(null);
  const [waiveReason, setWaiveReason] = useState("");

  // Oper Slot Modal (Owner only — tetap editable walau PAID)
  const [operSlotTarget, setOperSlotTarget] = useState<AdminInvoiceItem | null>(null);

  // Toast
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showNotice = useCallback((type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const apiStatus: AdminInvoiceStatus | "ALL" =
        statusFilter === "HAS_PENALTY" ? "ALL" : statusFilter;

      const [statsRes, listRes] = await Promise.allSettled([
        getAdminInvoiceStatsApi(),
        getAdminInvoicesApi({
          status: apiStatus,
          country: countryFilter,
          search: searchQuery,
        }),
      ]);

      if (statsRes.status === "fulfilled") {
        setStats(statsRes.value);
      }
      if (listRes.status === "fulfilled") {
        setInvoices(listRes.value);
      } else {
        setInvoices([]);
        setLoadError(
          listRes.reason instanceof Error
            ? listRes.reason.message
            : "Gagal memuat data rekapan jajan dari server.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, countryFilter, searchQuery]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredInvoices = useMemo(() => {
    if (statusFilter === "HAS_PENALTY") {
      return invoices.filter((inv) => inv.penaltyAmount > 0 && !inv.penaltyWaived);
    }
    return invoices;
  }, [invoices, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex =
    filteredInvoices.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(safePage * PAGE_SIZE, filteredInvoices.length);
  const paginatedInvoices = filteredInvoices.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const handleOpenDetail = async (inv: AdminInvoiceItem) => {
    setDetailTarget(inv);
    setIsLoadingDetail(true);
    try {
      const full = await getAdminInvoiceDetailApi(inv.id);
      setDetailTarget(full);
    } catch {
      // Tetap tampilkan ringkasan dari list jika detail gagal dimuat
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleConfirmWaive = async () => {
    if (!waiveTarget || readOnly) return;
    if (waiveReason.trim().length < 5) {
      showNotice("error", "Alasan reset denda minimal 5 karakter.");
      return;
    }
    setIsProcessing(true);
    try {
      await waiveInvoicePenaltyApi(waiveTarget.id, waiveReason.trim());
      setWaiveTarget(null);
      setWaiveReason("");
      showNotice(
        "success",
        `Denda untuk ${waiveTarget.buyerName} (${waiveTarget.batchCode}) berhasil direset ke Rp 0.`,
      );
      await loadData();
    } catch (err) {
      showNotice(
        "error",
        err instanceof Error ? err.message : "Gagal mereset denda.",
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <nav className="flex items-center gap-1.5 text-xs text-[#71717A] mb-1">
            <span className="text-[#71717A]">Operasional</span>
            <span>&gt;</span>
            <span className="text-[#EC4899] font-medium">Rekapan Jajan</span>
          </nav>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[24px] sm:text-[30px] font-bold text-[#18181B] tracking-tight">
              Rekapan Jajan
            </h1>
            {readOnly && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF5FA] border border-[#FBCFE8] text-[#EC4899]">
                <Lock className="w-3 h-3" />
                Mode Lihat
              </span>
            )}
          </div>
          <p className="text-xs sm:text-[14px] text-[#71717A] mt-1 leading-relaxed">
            Pantau tagihan jajan buyer per batch &amp; PO Album, denda keterlambatan, status pembayaran, serta oper slot.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={loadData}
            disabled={isLoading}
            className="h-10 sm:h-11 px-3.5 rounded-[12px] border-[#FBCFE8] bg-white hover:bg-[#FFF5FA] text-xs font-semibold text-[#71717A] hover:text-[#EC4899] gap-1.5 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#EC4899] ${isLoading ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Floating Toast Feedback */}
      {feedback && (
        <div
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-3 rounded-[14px] border text-xs font-semibold shadow-lg animate-in fade-in slide-in-from-bottom-2 duration-150 bg-white ${
            feedback.type === "success"
              ? "border-emerald-200 text-emerald-900"
              : "border-rose-200 text-rose-900"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {loadError && (
        <div className="p-3.5 rounded-[14px] bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadData}
            className="h-8 text-xs border-rose-300 text-rose-700 hover:bg-rose-100 shrink-0 cursor-pointer"
          >
            Coba Lagi
          </Button>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <Card className="p-5 sm:p-6 gap-2 rounded-[20px] bg-white border border-[#FBCFE8]/50 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-medium text-[#71717A]">
            <span className="w-2 h-2 rounded-full bg-[#EC4899] shrink-0" />
            <span>Total Rekapan</span>
          </div>
          <div className="text-[24px] sm:text-[28px] font-bold text-[#18181B] tracking-tight mt-1">
            {stats.totalInvoices}
          </div>
          <p className="text-xs text-[#71717A]">Tagihan buyer aktif &amp; lunas</p>
        </Card>

        <Card className="p-5 sm:p-6 gap-2 rounded-[20px] bg-white border border-[#FBCFE8]/50 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-medium text-[#71717A]">
            <span className="w-2 h-2 rounded-full bg-[#D97706] shrink-0" />
            <span>Belum Lunas &amp; Overdue</span>
          </div>
          <div className="text-[24px] sm:text-[28px] font-bold text-[#18181B] tracking-tight mt-1">
            {stats.unpaidCount}
          </div>
          <p className="text-xs text-[#71717A]">
            {stats.overdueCount} overdue · {formatIDR(stats.totalOutstandingAmount)}
          </p>
        </Card>

        <Card className="p-5 sm:p-6 gap-2 rounded-[20px] bg-white border border-[#FBCFE8]/50 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-medium text-[#71717A]">
            <span className="w-2 h-2 rounded-full bg-[#2563EB] shrink-0" />
            <span>Menunggu Verifikasi</span>
          </div>
          <div className="text-[24px] sm:text-[28px] font-bold text-[#18181B] tracking-tight mt-1">
            {stats.awaitingVerificationCount}
          </div>
          <p className="text-xs text-[#71717A]">
            Total denda: {formatIDR(stats.totalPenaltyAmount)}
          </p>
        </Card>

        <Card className="p-5 sm:p-6 gap-2 rounded-[20px] bg-white border border-[#FBCFE8]/50 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-medium text-[#71717A]">
            <span className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0" />
            <span>Sudah Lunas (Paid)</span>
          </div>
          <div className="text-[24px] sm:text-[28px] font-bold text-[#18181B] tracking-tight mt-1">
            {stats.paidCount}
          </div>
          <p className="text-xs text-[#71717A]">Terverifikasi bulan ini</p>
        </Card>
      </div>

      {/* Main Table Card */}
      <Card className="p-5 sm:p-6 rounded-[24px] border border-[#FBCFE8]/50 bg-white shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari nama buyer atau kode batch..."
              className="h-10 pl-9 rounded-[10px] border-[#FBCFE8] text-xs bg-white"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Filter className="w-3.5 h-3.5 text-[#71717A] hidden sm:block" />
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v as StatusFilterValue);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-48 rounded-[10px] border-[#FBCFE8] text-xs bg-white">
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="UNPAID">Unpaid</SelectItem>
                <SelectItem value="AWAITING_VERIFICATION">Awaiting Verification</SelectItem>
                <SelectItem value="PAID">Paid</SelectItem>
                <SelectItem value="OVERDUE">Overdue</SelectItem>
                <SelectItem value="HAS_PENALTY">Ada Denda</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={countryFilter}
              onValueChange={(v) => {
                setCountryFilter(v as CountryCode | "ALL");
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-36 rounded-[10px] border-[#FBCFE8] text-xs bg-white">
                <SelectValue placeholder="Semua Negara" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Negara</SelectItem>
                <SelectItem value="CH">China (CH)</SelectItem>
                <SelectItem value="KR">Korea (KR)</SelectItem>
                <SelectItem value="TH">Thailand (TH)</SelectItem>
                <SelectItem value="JP">Jepang (JP)</SelectItem>
                <SelectItem value="INA">Indonesia (INA)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-xs text-[#71717A]">
            Memuat data rekapan jajan dari server...
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="py-12 text-center space-y-2 border border-dashed border-[#FBCFE8] rounded-[14px] bg-[#FFF5FA]/30">
            <ReceiptText className="w-8 h-8 text-[#EC4899]/50 mx-auto" />
            <p className="text-sm font-semibold text-[#18181B]">
              Belum ada data rekapan jajan pada filter ini
            </p>
            <p className="text-xs text-[#71717A]">
              Tagihan buyer akan otomatis muncul di sini saat batch atau PO Album baru diterbitkan.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card View (< md) */}
            <div className="md:hidden space-y-3">
              {paginatedInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="p-4 rounded-[14px] border border-[#FCE7F3] bg-[#FFF5FA]/25 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-xs text-[#18181B] leading-tight">
                        {inv.buyerName}
                      </div>
                      <div className="text-[11px] text-[#71717A] mt-0.5">
                        {inv.buyerHandle}
                      </div>
                    </div>
                    <InvoiceStatusBadge status={inv.status} />
                  </div>

                  <div className="flex items-center justify-between text-xs bg-white px-3 py-2 rounded-[10px] border border-[#FCE7F3]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-[#EC4899]">{inv.batchCode}</span>
                      {inv.source === "PO_ALBUM" && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-semibold">
                          PO Album
                        </span>
                      )}
                    </div>
                    <span className="font-bold text-[#18181B]">{formatIDR(inv.amount)}</span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#71717A]">
                    <span>Deadline: {formatDate(inv.deadlinePayment)}</span>
                    <span>
                      Denda:{" "}
                      {inv.penaltyWaived ? (
                        <strong className="text-emerald-600">Rp 0 (Direset)</strong>
                      ) : inv.penaltyAmount > 0 ? (
                        <strong className="text-[#DC2626]">+{formatIDR(inv.penaltyAmount)}</strong>
                      ) : (
                        "Rp 0"
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenDetail(inv)}
                      className="flex-1 h-9 rounded-[10px] border-[#FBCFE8] bg-white hover:bg-[#FFF5FA] text-[#EC4899] text-xs font-semibold gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Detail</span>
                    </Button>
                    {!readOnly && inv.source !== "PO_ALBUM" && inv.batchId && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setOperSlotTarget(inv)}
                        className="flex-1 h-9 rounded-[10px] border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold gap-1.5 cursor-pointer"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>Oper Slot</span>
                      </Button>
                    )}
                    {!readOnly && inv.penaltyAmount > 0 && !inv.penaltyWaived && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setWaiveTarget(inv);
                          setWaiveReason("");
                        }}
                        className="w-full h-9 rounded-[10px] border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-semibold gap-1.5 cursor-pointer"
                      >
                        <ShieldOff className="w-3.5 h-3.5" />
                        <span>Reset Denda ke Rp 0</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop / Tablet Table (md+) — 7 Kolom */}
            <div className="hidden md:block rounded-[14px] border border-[#FCE7F3] overflow-hidden bg-white">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#FFF5FA]/60 border-b border-[#FCE7F3] hover:bg-[#FFF5FA]/60">
                      <TableHead className="py-3.5 pl-5 pr-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase whitespace-nowrap">
                        Nama Buyer
                      </TableHead>
                      <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase whitespace-nowrap">
                        Batch
                      </TableHead>
                      <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-right whitespace-nowrap">
                        Total Tagihan
                      </TableHead>
                      <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-right whitespace-nowrap">
                        Denda
                      </TableHead>
                      <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase whitespace-nowrap">
                        Tgl Deadline
                      </TableHead>
                      <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase whitespace-nowrap">
                        Status Payment
                      </TableHead>
                      <TableHead className="py-3.5 pl-4 pr-5 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-center whitespace-nowrap">
                        Others
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedInvoices.map((inv) => (
                      <TableRow
                        key={inv.id}
                        className="border-b border-[#FCE7F3]/80 last:border-b-0 hover:bg-[#FFF5FA]/40 transition-colors"
                      >
                        <TableCell className="py-3.5 pl-5 pr-4 align-middle">
                          <div className="font-bold text-xs text-[#18181B] leading-tight">
                            {inv.buyerName}
                          </div>
                          <div className="text-[11px] text-[#71717A] mt-0.5">
                            {inv.buyerHandle}
                          </div>
                        </TableCell>
                        <TableCell className="py-3.5 px-4 align-middle">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-xs text-[#EC4899]">
                              {inv.batchCode}
                            </span>
                            {inv.source === "PO_ALBUM" && (
                              <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-semibold">
                                PO Album
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#71717A] truncate max-w-[170px]">
                            {inv.batchTitle}
                          </div>
                        </TableCell>
                        <TableCell className="py-3.5 px-4 align-middle text-right font-bold text-xs text-[#18181B] whitespace-nowrap tabular-nums">
                          {formatIDR(inv.amount)}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 align-middle text-right text-xs whitespace-nowrap tabular-nums">
                          {inv.penaltyWaived ? (
                            <span className="text-emerald-600 font-medium">Rp 0 (Direset)</span>
                          ) : inv.penaltyAmount > 0 ? (
                            <span className="text-[#DC2626] font-bold">
                              +{formatIDR(inv.penaltyAmount)}
                            </span>
                          ) : (
                            <span className="text-[#A1A1AA]">Rp 0</span>
                          )}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 align-middle text-xs text-[#71717A] whitespace-nowrap">
                          {formatDate(inv.deadlinePayment)}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 align-middle">
                          <InvoiceStatusBadge status={inv.status} />
                        </TableCell>
                        <TableCell className="py-3.5 pl-4 pr-5 align-middle text-center">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                className="w-8 h-8 rounded-[10px] border-[#FBCFE8] bg-white text-[#71717A] hover:text-[#EC4899] hover:bg-[#FFF5FA] cursor-pointer"
                                aria-label={`Menu aksi ${inv.buyerName}`}
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="w-48 p-1.5 rounded-[14px] border-[#FBCFE8] shadow-md text-xs"
                            >
                              <DropdownMenuItem
                                onClick={() => handleOpenDetail(inv)}
                                className="gap-2.5 cursor-pointer rounded-[8px]"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#EC4899]" />
                                <span>Lihat Detail</span>
                              </DropdownMenuItem>

                              {!readOnly && inv.source !== "PO_ALBUM" && inv.batchId && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => setOperSlotTarget(inv)}
                                    className="gap-2.5 cursor-pointer rounded-[8px] text-[#18181B]"
                                  >
                                    <ArrowRightLeft className="w-3.5 h-3.5 text-purple-600" />
                                    <span>Oper Slot Buyer</span>
                                  </DropdownMenuItem>
                                </>
                              )}

                              {!readOnly &&
                                inv.penaltyAmount > 0 &&
                                !inv.penaltyWaived && (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setWaiveTarget(inv);
                                      setWaiveReason("");
                                    }}
                                    className="gap-2.5 cursor-pointer rounded-[8px] text-amber-700 focus:text-amber-800"
                                  >
                                    <ShieldOff className="w-3.5 h-3.5 text-amber-600" />
                                    <span>Reset Denda ke Rp 0</span>
                                  </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <TablePagination
                currentPage={safePage}
                totalPages={totalPages}
                startIndex={startIndex}
                endIndex={endIndex}
                totalCount={filteredInvoices.length}
                itemLabel="rekapan"
                onPageChange={setCurrentPage}
              />
            </div>
            <div className="md:hidden rounded-[14px] border border-[#FCE7F3] overflow-hidden bg-white">
              <TablePagination
                currentPage={safePage}
                totalPages={totalPages}
                startIndex={startIndex}
                endIndex={endIndex}
                totalCount={filteredInvoices.length}
                itemLabel="rekapan"
                onPageChange={setCurrentPage}
              />
            </div>
          </>
        )}
      </Card>

      {/* Detail Rekapan Modal */}
      <Dialog
        open={Boolean(detailTarget)}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-lg rounded-[18px] border-[#FBCFE8]">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#18181B]">
              Detail Rekapan Jajan
            </DialogTitle>
            <DialogDescription className="text-xs text-[#71717A]">
              {detailTarget?.buyerName} ({detailTarget?.buyerHandle}) · Batch{" "}
              <strong className="text-[#EC4899]">{detailTarget?.batchCode}</strong>
            </DialogDescription>
          </DialogHeader>
          {detailTarget && (
            <div className="space-y-4 py-1 text-xs">
              <div className="flex items-center justify-between p-3 rounded-[12px] bg-[#FFF5FA] border border-[#FBCFE8]">
                <div>
                  <span className="text-[11px] text-[#71717A] block">
                    Total Tagihan (termasuk denda)
                  </span>
                  <span className="text-xl font-extrabold text-[#18181B]">
                    {formatIDR(detailTarget.totalDue)}
                  </span>
                </div>
                <InvoiceStatusBadge status={detailTarget.status} />
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-50/80 p-3 rounded-[12px] border border-slate-100">
                <div>
                  <span className="text-[#71717A] block">Tagihan Pokok</span>
                  <span className="font-bold text-[#18181B]">
                    {formatIDR(detailTarget.amount)}
                  </span>
                </div>
                <div>
                  <span className="text-[#71717A] block">Denda Berjalan</span>
                  {detailTarget.penaltyWaived ? (
                    <span className="font-bold text-emerald-600">Rp 0 (Direset)</span>
                  ) : detailTarget.penaltyAmount > 0 ? (
                    <span className="font-bold text-[#DC2626]">
                      +{formatIDR(detailTarget.penaltyAmount)} ({detailTarget.daysLate} hari)
                    </span>
                  ) : (
                    <span className="font-semibold text-[#71717A]">Rp 0</span>
                  )}
                </div>
                <div>
                  <span className="text-[#71717A] block">Sudah Dibayar</span>
                  <span className="font-semibold text-emerald-700">
                    {formatIDR(detailTarget.amountPaid)}
                  </span>
                </div>
                <div>
                  <span className="text-[#71717A] block">Tanggal Deadline</span>
                  <span className="font-semibold text-[#18181B]">
                    {formatDate(detailTarget.deadlinePayment)}
                  </span>
                </div>
              </div>

              {detailTarget.penaltyWaived && detailTarget.penaltyWaiveReason && (
                <div className="p-2.5 rounded-[10px] bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px]">
                  <strong>Alasan Reset Denda:</strong> {detailTarget.penaltyWaiveReason}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="font-bold text-[#18181B] flex items-center justify-between">
                  <span>Rincian Item ({detailTarget.itemCount} pcs)</span>
                  {isLoadingDetail && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#EC4899]" />
                  )}
                </div>
                {detailTarget.items.length > 0 ? (
                  <div className="rounded-[10px] border border-[#FCE7F3] divide-y divide-[#FCE7F3] max-h-44 overflow-y-auto">
                    {detailTarget.items.map((it, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="text-[#18181B] font-medium truncate">
                          {it.itemName}{" "}
                          <span className="text-[#71717A]">×{it.qty}</span>
                        </span>
                        <span className="font-bold text-[#18181B] shrink-0">
                          {formatIDR(it.subtotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[#71717A] italic">
                    {detailTarget.batchTitle} ({detailTarget.itemCount} item)
                  </p>
                )}
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            {!readOnly && detailTarget && detailTarget.source !== "PO_ALBUM" && detailTarget.batchId && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const t = detailTarget;
                  setDetailTarget(null);
                  setOperSlotTarget(t);
                }}
                className="h-9 rounded-[10px] border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Oper Slot</span>
              </Button>
            )}
            {!readOnly &&
              detailTarget &&
              detailTarget.penaltyAmount > 0 &&
              !detailTarget.penaltyWaived && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const t = detailTarget;
                    setDetailTarget(null);
                    setWaiveTarget(t);
                    setWaiveReason("");
                  }}
                  className="h-9 rounded-[10px] border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  <span>Reset Denda ke Rp 0</span>
                </Button>
              )}
            <Button
              type="button"
              variant="outline"
              onClick={() => setDetailTarget(null)}
              className="h-9 rounded-[10px] text-xs border-[#FBCFE8]"
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset / Waive Penalty Modal */}
      <Dialog
        open={Boolean(waiveTarget)}
        onOpenChange={(open) => {
          if (!open) setWaiveTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md rounded-[18px] border-[#FBCFE8]">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#18181B]">
              Reset Denda ke Rp 0
            </DialogTitle>
            <DialogDescription className="text-xs text-[#71717A]">
              Denda untuk <strong>{waiveTarget?.buyerName}</strong> (
              {waiveTarget?.batchCode}) akan direset ke Rp 0 dan dicatat permanen di Audit Log.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <label className="text-xs font-semibold text-[#18181B]">
              Alasan Reset Denda * (min. 5 karakter)
            </label>
            <Textarea
              rows={3}
              value={waiveReason}
              onChange={(e) => setWaiveReason(e.target.value)}
              placeholder="Contoh: Buyer sudah konfirmasi kendala mutasi bank sebelum deadline..."
              className="rounded-[10px] border-[#FBCFE8] text-xs"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setWaiveTarget(null)}
              className="h-9 rounded-[10px] text-xs border-[#FBCFE8]"
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={waiveReason.trim().length < 5 || isProcessing}
              onClick={handleConfirmWaive}
              className="h-9 rounded-[10px] bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
            >
              Reset ke Rp 0
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Oper Slot Modal (dari kolom Others Rekapan Jajan) */}
      {operSlotTarget && (
        <OperSlotModal
          open={Boolean(operSlotTarget)}
          onOpenChange={(open) => {
            if (!open) setOperSlotTarget(null);
          }}
          batchId={operSlotTarget.batchId}
          batchNumber={operSlotTarget.batchCode}
          filterBuyerId={operSlotTarget.buyerId}
          onSuccess={(msg) => {
            showNotice("success", msg);
            loadData();
          }}
          onError={(msg) => showNotice("error", msg)}
        />
      )}
    </div>
  );
};

function InvoiceStatusBadge({ status }: { status: AdminInvoiceStatus }) {
  if (status === "PAID") {
    return (
      <Badge variant="success">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        Paid
      </Badge>
    );
  }
  if (status === "OVERDUE") {
    return (
      <Badge variant="destructive">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        Overdue
      </Badge>
    );
  }
  if (status === "AWAITING_VERIFICATION") {
    return (
      <Badge variant="info">
        <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
        Awaiting Verification
      </Badge>
    );
  }
  return (
    <Badge variant="warning">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
      Unpaid
    </Badge>
  );
}

export default InvoiceAdminPage;
