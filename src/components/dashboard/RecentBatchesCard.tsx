import React from "react";
import { ArrowRight } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { CountryFlag } from "@/components/icons/CountryFlag";
import { cn } from "@/lib/utils";
import type { RecentBatch } from "@/types/dashboard";

interface RecentBatchesCardProps {
  batches: RecentBatch[];
  totalBatchesMonth: number;
  onViewAllBatches?: () => void;
  className?: string;
}

export const RecentBatchesCard: React.FC<RecentBatchesCardProps> = ({
  batches,
  totalBatchesMonth,
  onViewAllBatches,
  className,
}) => {
  return (
    <Card
      className={cn(
        "gap-3 rounded-[20px] p-5 sm:p-6 bg-white border border-[#FBCFE8]/50 shadow-[0_4px_20px_rgba(236,72,153,0.04)]",
        className,
      )}
    >
      <CardHeader className="p-0 flex flex-row items-center justify-between">
        <CardTitle className="text-[17px] font-bold text-[#18181B] tracking-tight">
          Batch Terbaru
        </CardTitle>
        {onViewAllBatches && (
          <button
            type="button"
            onClick={onViewAllBatches}
            className="text-xs font-semibold text-[#EC4899] hover:underline flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>Lihat semua</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </CardHeader>

      <CardContent className="p-0">
        <div className="rounded-[14px] border border-[#FCE7F3] overflow-hidden bg-white">
          <div className="overflow-x-auto">
            <Table className="w-full">
              <TableHeader>
                <TableRow className="bg-[#FFF5FA]/60 border-b border-[#FCE7F3] hover:bg-[#FFF5FA]/60">
                  <TableHead className="py-3 pl-4 pr-3 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                    BATCH
                  </TableHead>
                  <TableHead className="py-3 px-3 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                    NEGARA
                  </TableHead>
                  <TableHead className="py-3 px-3 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                    TANGGAL
                  </TableHead>
                  <TableHead className="py-3 px-3 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                    BUYER
                  </TableHead>
                  <TableHead className="py-3 px-3 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                    TOTAL
                  </TableHead>
                  <TableHead className="py-3 pl-3 pr-4 text-right text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                    STATUS
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="h-28 text-center text-xs text-[#71717A]"
                    >
                      Belum ada batch pesanan yang dibuat.
                    </TableCell>
                  </TableRow>
                ) : (
                  batches.map((batch) => (
                    <TableRow
                      key={batch.id}
                      className={cn(
                        "border-b border-[#FCE7F3]/70 last:border-b-0 hover:bg-[#FFF5FA]/50 transition-colors",
                        onViewAllBatches && "cursor-pointer",
                      )}
                      onClick={onViewAllBatches}
                    >
                      <TableCell className="pl-4 pr-3 py-3 font-semibold text-xs text-[#18181B]">
                        {batch.batchNumber}
                      </TableCell>

                      <TableCell className="px-3 py-3">
                        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[8px] bg-white border border-[#FBCFE8] text-xs font-semibold text-[#18181B] shadow-2xs">
                          <CountryFlag
                            code={batch.countryCode}
                            className="w-4 h-3 rounded-[2px]"
                          />
                          <span>{batch.countryCode}</span>
                        </div>
                      </TableCell>

                      <TableCell className="px-3 py-3 text-xs text-[#71717A] whitespace-nowrap">
                        {batch.date}
                      </TableCell>

                      <TableCell className="px-3 py-3 text-xs text-[#71717A] tabular-nums whitespace-nowrap">
                        {batch.buyerCount} buyer
                      </TableCell>

                      <TableCell className="px-3 py-3 font-bold text-xs text-[#18181B] tabular-nums whitespace-nowrap">
                        {batch.totalAmount}
                      </TableCell>

                      <TableCell className="pl-3 pr-4 py-3 text-right">
                        {batch.status === "Open" ? (
                          <Badge
                            variant="success"
                            className="gap-1.5 font-medium text-[11px] h-6 px-2.5"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Open
                          </Badge>
                        ) : batch.status === "Archived" ? (
                          <Badge
                            variant="outline"
                            className="gap-1.5 font-medium text-[11px] h-6 px-2.5 bg-purple-50 text-purple-700 border-purple-200"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                            Archived
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="gap-1.5 font-medium text-[11px] h-6 px-2.5 bg-zinc-100 text-zinc-600 border-zinc-200"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-zinc-500" />
                            Closed
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        <div className="pt-3 text-[11px] text-[#71717A] tabular-nums">
          Menampilkan {batches.length} batch terbaru dari {totalBatchesMonth}{" "}
          total batch
        </div>
      </CardContent>
    </Card>
  );
};
