import React, { useState, useMemo, useEffect } from "react";
import { Search, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
  TableFooter,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatRupiah } from "./formatters";
import { TablePagination } from "@/components/verification/TablePagination";
import type { PaymentMethodSummary } from "@/types/reports";

const SUMMARY_PAGE_SIZE = 10;

interface PaymentSummaryTabProps {
  methodSummaries: PaymentMethodSummary[];
  periodFilter?: string;
  onPeriodChange?: (period: string) => void;
  isLoadingPeriod?: boolean;
}

function buildRecentMonthOptions(): Array<{ value: string; label: string }> {
  const options: Array<{ value: string; label: string }> = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });
    options.push({ value: ym, label });
  }
  return options;
}

export const PaymentSummaryTab: React.FC<PaymentSummaryTabProps> = ({
  methodSummaries,
  periodFilter = "ALL",
  onPeriodChange,
  isLoadingPeriod = false,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const monthOptions = useMemo(() => buildRecentMonthOptions(), []);

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return methodSummaries.filter((m) => {
      if (!q) return true;
      return m.method.toLowerCase().includes(q);
    });
  }, [methodSummaries, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, periodFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredSummaries.length / SUMMARY_PAGE_SIZE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const startIndex =
    filteredSummaries.length === 0 ? 0 : (safePage - 1) * SUMMARY_PAGE_SIZE + 1;
  const endIndex = Math.min(
    safePage * SUMMARY_PAGE_SIZE,
    filteredSummaries.length,
  );
  const paginatedSummaries = filteredSummaries.slice(
    (safePage - 1) * SUMMARY_PAGE_SIZE,
    safePage * SUMMARY_PAGE_SIZE,
  );

  const totalPaymentsCount = filteredSummaries.reduce(
    (sum, m) => sum + m.paymentCount,
    0,
  );

  const totalAmountSum = filteredSummaries.reduce(
    (sum, m) => sum + m.totalAmount,
    0,
  );

  return (
    <div className="space-y-4">
      {/* Search & Period Filter Bar (terhubung ke backend GET /payment-summary?period=YYYY-MM) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 bg-white p-2.5 rounded-[16px] border border-[#FBCFE8]/60 shadow-2xs">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A1A1AA] pointer-events-none" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari metode pembayaran..."
            className="pl-9 h-10 text-xs rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899] bg-[#FFF5FA]/20"
          />
        </div>

        <div className="w-full sm:w-48">
          <Select
            value={periodFilter}
            onValueChange={(val) => onPeriodChange?.(val)}
            disabled={isLoadingPeriod}
          >
            <SelectTrigger
              size="sm"
              className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/70"
            >
              <SelectValue placeholder="Semua Periode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Periode</SelectItem>
              {monthOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Main Table: Payment Methods Summary */}
      <Card className="rounded-[20px] border border-[#FBCFE8]/60 shadow-xs bg-white overflow-hidden">
        <CardContent className="p-0">
          {isLoadingPeriod ? (
            <div className="py-14 flex flex-col items-center justify-center gap-2.5 text-center">
              <Loader2 className="w-5 h-5 text-[#EC4899] animate-spin" />
              <p className="text-xs text-[#71717A]">
                Memuat rekap pembayaran periode terpilih...
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[640px]">
                <TableHeader className="bg-[#FFF5FA]/60">
                  <TableRow className="border-b border-[#FCE7F3] hover:bg-transparent">
                    <TableHead className="py-3.5 pl-6 pr-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                      METODE PEMBAYARAN
                    </TableHead>
                    <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-right">
                      JUMLAH TRANSAKSI
                    </TableHead>
                    <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-right">
                      TOTAL NOMINAL
                    </TableHead>
                    <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-right">
                      PORSI
                    </TableHead>
                    <TableHead className="py-3.5 pl-4 pr-6 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-right">
                      PEMBAYARAN TERAKHIR
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {filteredSummaries.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="h-28 text-center text-xs text-[#71717A]"
                      >
                        Tidak ada data pembayaran terverifikasi pada periode ini.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedSummaries.map((row) => (
                      <TableRow
                        key={row.id}
                        className="border-b border-[#FCE7F3]/70 last:border-b-0 hover:bg-[#FFF5FA]/40 transition-colors"
                      >
                        <TableCell className="py-3.5 pl-6 pr-4 font-semibold text-xs text-[#18181B]">
                          {row.method}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-xs font-medium text-[#71717A] text-right tabular-nums">
                          {row.paymentCount}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-xs font-semibold text-[#18181B] text-right whitespace-nowrap tabular-nums">
                          {formatRupiah(row.totalAmount)}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-xs font-medium text-[#71717A] text-right tabular-nums">
                          {row.sharePercent}%
                        </TableCell>
                        <TableCell className="py-3.5 pl-4 pr-6 text-xs text-[#71717A] text-right whitespace-nowrap tabular-nums">
                          {row.lastPaymentTime}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>

                {filteredSummaries.length > 0 && (
                  <TableFooter className="bg-[#FFF5FA]/40 border-t border-[#FCE7F3] font-semibold text-xs text-[#18181B]">
                    <TableRow>
                      <TableCell className="pl-6 pr-4 py-3.5 font-bold">
                        Total
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-xs font-bold text-[#18181B] text-right tabular-nums">
                        {totalPaymentsCount}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-xs font-bold text-[#EC4899] text-right whitespace-nowrap tabular-nums">
                        {formatRupiah(totalAmountSum)}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-xs font-bold text-[#18181B] text-right tabular-nums">
                        100%
                      </TableCell>
                      <TableCell className="pl-4 pr-6 py-3.5 text-[11px] text-[#71717A] text-right">
                        {periodFilter === "ALL" ? "Semua Periode" : periodFilter}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>
          )}
          <TablePagination
            currentPage={safePage}
            totalPages={totalPages}
            startIndex={startIndex}
            endIndex={endIndex}
            totalCount={filteredSummaries.length}
            itemLabel="metode pembayaran"
            onPageChange={setCurrentPage}
          />
        </CardContent>
      </Card>
    </div>
  );
};
