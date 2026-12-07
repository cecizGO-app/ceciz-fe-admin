import React, { useState, useMemo, useEffect } from "react";
import {
  Plus,
  Search,
  FileText,
  FileSpreadsheet,
  Layers,
  Eye,
  Pencil,
  Trash2,
  Calendar,
  Save,
  Check,
  AlertCircle,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { TablePagination } from "@/components/verification/TablePagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { formatRupiah } from "./formatters";
import type {
  AdminFeePeriodRecord,
  AdminFeeBatchRow,
  BatchOptionForProfit,
} from "@/types/reports";

interface AdminSalaryTabProps {
  periods: AdminFeePeriodRecord[];
  availableBatches: BatchOptionForProfit[];
  onAddPeriod: (data: Omit<AdminFeePeriodRecord, "id">) => void;
  onUpdatePeriod?: (id: string, data: Partial<AdminFeePeriodRecord>) => void;
  onDeletePeriod: (id: string) => void;
}

const getCountryBadge = (batchNumber: string, countryCode?: string) => {
  const code = (countryCode || batchNumber.slice(0, 2)).toUpperCase();
  if (code.startsWith("KR")) return { label: "KR" };
  if (code.startsWith("CH") || code.startsWith("CN")) return { label: "CH" };
  if (code.startsWith("JP")) return { label: "JP" };
  if (code.startsWith("TH")) return { label: "TH" };
  if (code.startsWith("IN") || code.startsWith("ID")) return { label: "INA" };
  return { label: code };
};

export const AdminSalaryTab: React.FC<AdminSalaryTabProps> = ({
  periods,
  availableBatches,
  onAddPeriod,
  onUpdatePeriod,
  onDeletePeriod,
}) => {
  const [searchAdminQuery, setSearchAdminQuery] = useState("");
  const [adminFilter, setAdminFilter] = useState("ALL");
  const [periodFilter, setPeriodFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const SALARY_PAGE_SIZE = 10;

  // Dynamic dropdown options dari data asli
  const adminOptions = useMemo(() => {
    return Array.from(
      new Set(periods.map((p) => p.adminName).filter((n) => n && n !== "-")),
    ).sort();
  }, [periods]);

  const periodOptions = useMemo(() => {
    return Array.from(
      new Set(periods.map((p) => p.periodName).filter((n) => n && n !== "-")),
    );
  }, [periods]);

  // Modal State: Tambah / Edit Periode
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingPeriodId, setEditingPeriodId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [formPeriodName, setFormPeriodName] = useState("");
  const [formAdminName, setFormAdminName] = useState("");
  const [formStartDate, setFormStartDate] = useState("");
  const [formEndDate, setFormEndDate] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [batchRows, setBatchRows] = useState<AdminFeeBatchRow[]>([]);
  const [manualFeeNyelem, setManualFeeNyelem] = useState(0);
  const [manualFeeRekap, setManualFeeRekap] = useState(0);
  const [isBatchPickerOpen, setIsBatchPickerOpen] = useState(false);

  // Modal State: Detail
  const [selectedDetail, setSelectedDetail] =
    useState<AdminFeePeriodRecord | null>(null);

  const filteredPeriods = useMemo(() => {
    const q = searchAdminQuery.trim().toLowerCase();
    return periods.filter((item) => {
      if (
        q &&
        !item.adminName.toLowerCase().includes(q) &&
        !item.periodName.toLowerCase().includes(q) &&
        !item.notes.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (
        adminFilter !== "ALL" &&
        item.adminName.toLowerCase() !== adminFilter.toLowerCase()
      ) {
        return false;
      }
      if (periodFilter !== "ALL" && item.periodName !== periodFilter) {
        return false;
      }
      return true;
    });
  }, [periods, searchAdminQuery, adminFilter, periodFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchAdminQuery, adminFilter, periodFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPeriods.length / SALARY_PAGE_SIZE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const startIndex =
    filteredPeriods.length === 0 ? 0 : (safePage - 1) * SALARY_PAGE_SIZE + 1;
  const endIndex = Math.min(
    safePage * SALARY_PAGE_SIZE,
    filteredPeriods.length,
  );
  const paginatedPeriods = filteredPeriods.slice(
    (safePage - 1) * SALARY_PAGE_SIZE,
    safePage * SALARY_PAGE_SIZE,
  );

  // 3 KPI calculations based on filtered data
  const totalFeeSelected = useMemo(
    () => filteredPeriods.reduce((sum, p) => sum + p.totalFee, 0),
    [filteredPeriods],
  );
  const totalPeriodsCount = filteredPeriods.length;
  const totalBatchesCount = useMemo(
    () => filteredPeriods.reduce((sum, p) => sum + p.batchCount, 0),
    [filteredPeriods],
  );

  const formTotalFee = useMemo(() => {
    if (batchRows.length > 0) {
      return batchRows.reduce(
        (sum, r) =>
          sum + (Number(r.feeNyelem) || 0) + (Number(r.feeRekap) || 0),
        0,
      );
    }
    return (Number(manualFeeNyelem) || 0) + (Number(manualFeeRekap) || 0);
  }, [batchRows, manualFeeNyelem, manualFeeRekap]);

  const handleSelectBatch = (batch: BatchOptionForProfit) => {
    const exists = batchRows.some(
      (r) => r.id === batch.id || r.batchNumber === batch.batchNumber,
    );
    if (exists) {
      setIsBatchPickerOpen(false);
      return;
    }

    const newRow: AdminFeeBatchRow = {
      id: batch.id,
      batchNumber: batch.batchNumber,
      countryCode: batch.countryCode,
      feeNyelem: Number(batch.feeNyelem ?? 0),
      feeRekap: Number(batch.feeRekap ?? 0),
      notes: "",
    };

    setBatchRows((prev) => [...prev, newRow]);
    setIsBatchPickerOpen(false);
  };

  const handleRemoveBatchRow = (id: string) => {
    setBatchRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleUpdateBatchRow = (
    id: string,
    field: keyof AdminFeeBatchRow,
    value: string | number,
  ) => {
    setBatchRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)),
    );
  };

  const handleOpenAddModal = () => {
    setEditingPeriodId(null);
    setFormError(null);
    const today = new Date().toISOString().split("T")[0];
    setFormPeriodName("");
    setFormAdminName("");
    setFormStartDate(today);
    setFormEndDate(today);
    setFormNotes("");
    setBatchRows([]);
    setManualFeeNyelem(0);
    setManualFeeRekap(0);
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (item: AdminFeePeriodRecord) => {
    setEditingPeriodId(item.id);
    setFormError(null);
    setFormPeriodName(item.periodName);
    setFormAdminName(item.adminName);
    setFormStartDate(item.startDate || "");
    setFormEndDate(item.endDate || "");
    setFormNotes(item.notes || "");

    if (item.batches && item.batches.length > 0) {
      setBatchRows(item.batches.map((b) => ({ ...b })));
      setManualFeeNyelem(0);
      setManualFeeRekap(0);
    } else if (item.batchIds && item.batchIds.length > 0) {
      const matched = item.batchIds
        .map((bid) => availableBatches.find((b) => b.id === bid))
        .filter((b): b is BatchOptionForProfit => Boolean(b))
        .map((b) => ({
          id: b.id,
          batchNumber: b.batchNumber,
          countryCode: b.countryCode,
          feeNyelem: Number(b.feeNyelem ?? 0),
          feeRekap: Number(b.feeRekap ?? 0),
          notes: "",
        }));
      setBatchRows(matched);
      setManualFeeNyelem(matched.length === 0 ? item.feeNyelem : 0);
      setManualFeeRekap(matched.length === 0 ? item.feeRekap : 0);
    } else {
      setBatchRows([]);
      setManualFeeNyelem(item.feeNyelem);
      setManualFeeRekap(item.feeRekap);
    }
    setIsFormModalOpen(true);
  };

  const handleSaveModal = () => {
    if (!formPeriodName.trim() || !formAdminName.trim()) {
      setFormError("Nama Periode dan Nama Admin wajib diisi.");
      return;
    }

    const totalFeeNyelem =
      batchRows.length > 0
        ? batchRows.reduce((sum, r) => sum + (Number(r.feeNyelem) || 0), 0)
        : Number(manualFeeNyelem) || 0;
    const totalFeeRekap =
      batchRows.length > 0
        ? batchRows.reduce((sum, r) => sum + (Number(r.feeRekap) || 0), 0)
        : Number(manualFeeRekap) || 0;

    const today = new Date().toISOString().split("T")[0];
    const periodPayload: Omit<AdminFeePeriodRecord, "id"> = {
      periodName: formPeriodName.trim(),
      adminName: formAdminName.trim(),
      startDate: formStartDate || today,
      endDate: formEndDate || today,
      batchCount: batchRows.length,
      batchIds: batchRows.map((r) => r.id),
      batches: batchRows,
      feeNyelem: totalFeeNyelem,
      feeRekap: totalFeeRekap,
      totalFee: totalFeeNyelem + totalFeeRekap,
      notes: formNotes.trim(),
    };

    if (editingPeriodId && onUpdatePeriod) {
      onUpdatePeriod(editingPeriodId, periodPayload);
    } else {
      onAddPeriod(periodPayload);
    }

    setIsFormModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Bar */}
      <div className="bg-white p-2.5 sm:p-3 rounded-[18px] border border-[#FBCFE8]/60 shadow-2xs flex flex-col sm:flex-row items-center gap-2.5">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A1A1AA] pointer-events-none" />
          <Input
            type="text"
            value={searchAdminQuery}
            onChange={(e) => setSearchAdminQuery(e.target.value)}
            placeholder="Cari nama admin, periode, atau keterangan..."
            className="pl-9 h-10 text-xs rounded-[10px] border-[#FBCFE8]/80 focus-visible:border-[#EC4899] bg-white placeholder-[#71717A]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="w-full sm:w-44">
            <Select value={adminFilter} onValueChange={setAdminFilter}>
              <SelectTrigger className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/80 bg-white">
                <SelectValue placeholder="Semua Admin" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Admin</SelectItem>
                {adminOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-full sm:w-44">
            <Select value={periodFilter} onValueChange={setPeriodFilter}>
              <SelectTrigger className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/80 bg-white">
                <SelectValue placeholder="Semua Periode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Periode</SelectItem>
                {periodOptions.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <Card className="rounded-[18px] bg-white border border-[#FBCFE8]/60 p-4 sm:p-5 !flex-row items-center justify-between shadow-2xs hover:border-[#EC4899]/60 hover:shadow-xs transition-all gap-0">
          <div className="flex flex-col">
            <span className="text-xs font-medium text-[#71717A]">
              Total fee periode terpilih
            </span>
            <p className="text-[20px] sm:text-[22px] font-bold text-[#18181B] tracking-tight tabular-nums mt-1">
              {formatRupiah(totalFeeSelected)}
            </p>
          </div>
          <div className="w-9 h-9 rounded-[10px] bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600 shrink-0">
            <FileText className="w-4.5 h-4.5" />
          </div>
        </Card>

        <Card className="rounded-[18px] bg-white border border-[#FBCFE8]/60 p-4 sm:p-5 !flex-row items-center justify-between shadow-2xs hover:border-[#EC4899]/60 hover:shadow-xs transition-all gap-0">
          <div className="flex flex-col">
            <span className="text-xs font-medium text-[#71717A]">
              Periode admin
            </span>
            <p className="text-[20px] sm:text-[22px] font-bold text-[#18181B] tracking-tight tabular-nums mt-1">
              {totalPeriodsCount}
            </p>
          </div>
          <div className="w-9 h-9 rounded-[10px] bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
            <FileSpreadsheet className="w-4.5 h-4.5" />
          </div>
        </Card>

        <Card className="rounded-[18px] bg-white border border-[#FBCFE8]/60 p-4 sm:p-5 !flex-row items-center justify-between shadow-2xs hover:border-[#EC4899]/60 hover:shadow-xs transition-all gap-0">
          <div className="flex flex-col">
            <span className="text-xs font-medium text-[#71717A]">
              Batch dalam periode
            </span>
            <p className="text-[20px] sm:text-[22px] font-bold text-[#18181B] tracking-tight tabular-nums mt-1">
              {totalBatchesCount}
            </p>
          </div>
          <div className="w-9 h-9 rounded-[10px] bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
            <Layers className="w-4.5 h-4.5" />
          </div>
        </Card>
      </div>

      {/* Main Card: Fee Admin per Periode */}
      <Card className="rounded-[20px] border border-[#FBCFE8]/60 shadow-xs bg-white overflow-hidden">
        <CardHeader className="py-4 px-6 border-b border-[#FCE7F3] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <CardTitle className="text-[17px] font-bold text-[#18181B] tracking-tight">
            Fee Admin per Periode
          </CardTitle>

          <Button
            type="button"
            onClick={handleOpenAddModal}
            size="sm"
            className="h-9 px-4 rounded-[10px] bg-[#EC4899] hover:bg-[#DB2777] text-white font-semibold text-xs shadow-xs cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            Tambah Periode
          </Button>
        </CardHeader>

        {/* Table Fee Admin */}
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table className="min-w-[820px]">
              <TableHeader className="bg-[#FFF5FA]/60">
                <TableRow className="border-b border-[#FCE7F3] hover:bg-transparent">
                  <TableHead className="py-3.5 pl-6 pr-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                    PERIODE
                  </TableHead>
                  <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                    ADMIN
                  </TableHead>
                  <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-center">
                    BATCH
                  </TableHead>
                  <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-right">
                    FEE NYELEM
                  </TableHead>
                  <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-right">
                    FEE REKAP
                  </TableHead>
                  <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-right">
                    TOTAL FEE
                  </TableHead>
                  <TableHead className="py-3.5 px-4 text-[11px] font-bold text-[#71717A] tracking-wider uppercase">
                    KETERANGAN
                  </TableHead>
                  <TableHead className="py-3.5 pl-4 pr-6 text-[11px] font-bold text-[#71717A] tracking-wider uppercase text-center">
                    AKSI
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {filteredPeriods.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="h-28 text-center text-xs text-[#71717A]"
                    >
                      Belum ada data periode fee admin yang sesuai filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedPeriods.map((item) => (
                    <TableRow
                      key={item.id}
                      className="border-b border-[#FCE7F3]/70 last:border-b-0 hover:bg-[#FFF5FA]/40 transition-colors"
                    >
                      <TableCell className="py-3.5 pl-6 pr-4 font-semibold text-xs text-[#18181B]">
                        {item.periodName}
                      </TableCell>
                      <TableCell className="py-3.5 px-4 text-xs font-medium text-[#18181B]">
                        {item.adminName}
                      </TableCell>
                      <TableCell className="py-3.5 px-4 text-xs font-semibold text-center text-[#71717A] tabular-nums">
                        {item.batchCount}
                      </TableCell>
                      <TableCell className="py-3.5 px-4 text-xs text-right font-medium text-[#18181B] whitespace-nowrap tabular-nums">
                        {formatRupiah(item.feeNyelem)}
                      </TableCell>
                      <TableCell className="py-3.5 px-4 text-xs text-right font-medium text-[#18181B] whitespace-nowrap tabular-nums">
                        {formatRupiah(item.feeRekap)}
                      </TableCell>
                      <TableCell className="py-3.5 px-4 text-xs text-right font-bold text-[#EC4899] whitespace-nowrap tabular-nums">
                        {formatRupiah(item.totalFee)}
                      </TableCell>
                      <TableCell
                        className="py-3.5 px-4 text-xs text-[#71717A] max-w-[200px] truncate"
                        title={item.notes || "-"}
                      >
                        {item.notes || "-"}
                      </TableCell>
                      <TableCell className="py-3.5 pl-4 pr-6 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => setSelectedDetail(item)}
                            className="h-7 px-2.5 rounded-[8px] text-[11px] font-semibold border-[#FBCFE8] hover:bg-[#FFF5FA] hover:text-[#EC4899] shadow-2xs cursor-pointer"
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            Detail
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => handleOpenEditModal(item)}
                            className="size-7 rounded-md text-[#71717A] hover:text-[#EC4899] hover:bg-[#FFF5FA] cursor-pointer"
                            title="Edit periode"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => onDeletePeriod(item.id)}
                            className="size-7 rounded-md text-[#71717A] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Hapus periode"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            currentPage={safePage}
            totalPages={totalPages}
            startIndex={startIndex}
            endIndex={endIndex}
            totalCount={filteredPeriods.length}
            itemLabel="periode fee admin"
            onPageChange={setCurrentPage}
          />
        </CardContent>
      </Card>

      {/* MODAL: Tambah & Edit Fee Periode */}
      <Dialog open={isFormModalOpen} onOpenChange={setIsFormModalOpen}>
        <DialogContent className="sm:max-w-[620px] max-h-[90vh] overflow-y-auto p-6 rounded-[22px] border border-[#FBCFE8]/80 shadow-2xl bg-white">
          <DialogHeader className="pb-3 border-b border-[#FBCFE8]/40">
            <DialogTitle className="text-[18px] font-bold text-[#18181B] tracking-tight">
              {editingPeriodId ? "Edit Fee Periode" : "Tambah Fee Periode"}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#71717A] mt-0.5">
              Fee nyelem dan rekap admin dari batch asli yang tercatat di sistem
            </DialogDescription>
          </DialogHeader>

          {formError && (
            <div className="p-2.5 rounded-[10px] bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-3.5 py-2 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
                  Nama Periode *
                </Label>
                <Input
                  type="text"
                  value={formPeriodName}
                  onChange={(e) => {
                    setFormPeriodName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Contoh: April 2026"
                  className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/80 focus-visible:border-[#EC4899] bg-white text-[#18181B]"
                />
              </div>

              <div>
                <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
                  Nama Admin *
                </Label>
                <Input
                  type="text"
                  value={formAdminName}
                  onChange={(e) => {
                    setFormAdminName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Nama staff / admin"
                  className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/80 focus-visible:border-[#EC4899] bg-white text-[#18181B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-[#18181B] mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#EC4899]" />
                  Dari tanggal
                </Label>
                <Input
                  type="date"
                  value={formStartDate}
                  onChange={(e) => setFormStartDate(e.target.value)}
                  className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/80 focus-visible:border-[#EC4899] bg-white text-[#18181B]"
                />
              </div>

              <div>
                <Label className="text-xs font-semibold text-[#18181B] mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#EC4899]" />
                  Sampai tanggal
                </Label>
                <Input
                  type="date"
                  value={formEndDate}
                  onChange={(e) => setFormEndDate(e.target.value)}
                  className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/80 focus-visible:border-[#EC4899] bg-white text-[#18181B]"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
                Keterangan Periode
              </Label>
              <Input
                type="text"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Catatan fee admin periode ini (opsional)"
                className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/80 focus-visible:border-[#EC4899] bg-white text-[#18181B]"
              />
            </div>

            {/* Section: Batch dalam Periode (100% Live Data) */}
            <div className="pt-3 border-t border-[#FBCFE8]/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#18181B]">
                  Batch dalam Periode
                </span>

                <Popover
                  open={isBatchPickerOpen}
                  onOpenChange={setIsBatchPickerOpen}
                >
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8.5 px-3 rounded-[10px] border-[#E4E4E7] bg-white text-xs font-semibold text-[#18181B] hover:bg-[#FFF5FA] hover:text-[#EC4899] hover:border-[#FBCFE8] transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#18181B]" />
                      Tambah Row dari Batch
                    </Button>
                  </PopoverTrigger>

                  <PopoverContent
                    align="end"
                    sideOffset={6}
                    className="w-[300px] p-2 rounded-[16px] border border-[#FBCFE8]/70 bg-white shadow-xl z-[70]"
                  >
                    <div className="text-xs font-bold text-[#18181B] px-2.5 py-1.5 border-b border-zinc-100 mb-1">
                      Pilih Batch dari Database ({availableBatches.length})
                    </div>
                    <div className="space-y-1 max-h-56 overflow-y-auto">
                      {availableBatches.length === 0 ? (
                        <div className="px-2.5 py-3 text-center text-xs text-[#71717A]">
                          Belum ada data batch tersedia.
                        </div>
                      ) : (
                        availableBatches.map((batch) => {
                          const isAlreadyAdded = batchRows.some(
                            (r) =>
                              r.id === batch.id ||
                              r.batchNumber === batch.batchNumber,
                          );
                          const batchTotalFee =
                            (batch.feeNyelem ?? 0) + (batch.feeRekap ?? 0);

                          return (
                            <div
                              key={batch.id}
                              onClick={() =>
                                !isAlreadyAdded && handleSelectBatch(batch)
                              }
                              className={`flex items-center justify-between p-2 rounded-[10px] transition-colors select-none ${
                                isAlreadyAdded
                                  ? "bg-zinc-50 opacity-50 cursor-not-allowed"
                                  : "hover:bg-[#FFF5FA] cursor-pointer"
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-bold text-xs text-[#18181B]">
                                  {batch.batchNumber}
                                </span>
                                <span className="text-[11px] text-[#71717A] truncate tabular-nums">
                                  {batch.totalPc} pc ·{" "}
                                  {formatRupiah(batchTotalFee)}
                                </span>
                              </div>
                              {isAlreadyAdded && (
                                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>

              {batchRows.length === 0 ? (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-[12px] bg-[#FFF5FA]/40 border border-dashed border-[#FBCFE8] text-center text-xs text-[#71717A]">
                    Pilih batch dari tombol{" "}
                    <span className="font-semibold text-[#EC4899]">
                      &ldquo;+ Tambah Row dari Batch&rdquo;
                    </span>{" "}
                    di atas, atau isi nominal fee manual di bawah ini.
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <Label className="text-[11px] font-medium text-[#71717A] mb-1 block">
                        Fee Nyelem Total (Rp)
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        value={manualFeeNyelem || ""}
                        onChange={(e) =>
                          setManualFeeNyelem(Number(e.target.value) || 0)
                        }
                        placeholder="0"
                        className="h-9 text-xs tabular-nums rounded-[10px] border-[#FBCFE8]/80"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] font-medium text-[#71717A] mb-1 block">
                        Fee Rekap Total (Rp)
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        value={manualFeeRekap || ""}
                        onChange={(e) =>
                          setManualFeeRekap(Number(e.target.value) || 0)
                        }
                        placeholder="0"
                        className="h-9 text-xs tabular-nums rounded-[10px] border-[#FBCFE8]/80"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {batchRows.map((row) => {
                    const countryBadge = getCountryBadge(
                      row.batchNumber,
                      row.countryCode,
                    );

                    return (
                      <div
                        key={row.id}
                        className="p-3.5 rounded-[16px] bg-white border border-[#FBCFE8]/60 shadow-2xs space-y-2.5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-[#18181B]">
                              {row.batchNumber}
                            </span>
                            <span className="text-[10px] font-semibold text-[#71717A] bg-zinc-50 border border-zinc-200/80 px-2 py-0.5 rounded-full">
                              {countryBadge.label}
                            </span>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="flex flex-col">
                              <Label className="text-[11px] font-medium text-[#71717A] mb-1">
                                Fee Nyelem (Rp)
                              </Label>
                              <Input
                                type="number"
                                min={0}
                                value={row.feeNyelem || ""}
                                onChange={(e) =>
                                  handleUpdateBatchRow(
                                    row.id,
                                    "feeNyelem",
                                    Number(e.target.value) || 0,
                                  )
                                }
                                placeholder="0"
                                className="h-9 w-28 sm:w-36 text-xs tabular-nums bg-white rounded-[10px] border-[#FBCFE8]/80 text-[#18181B] focus-visible:border-[#EC4899]"
                              />
                            </div>

                            <div className="flex flex-col">
                              <Label className="text-[11px] font-medium text-[#71717A] mb-1">
                                Fee Rekap (Rp)
                              </Label>
                              <Input
                                type="number"
                                min={0}
                                value={row.feeRekap || ""}
                                onChange={(e) =>
                                  handleUpdateBatchRow(
                                    row.id,
                                    "feeRekap",
                                    Number(e.target.value) || 0,
                                  )
                                }
                                placeholder="0"
                                className="h-9 w-28 sm:w-36 text-xs tabular-nums bg-white rounded-[10px] border-[#FBCFE8]/80 text-[#18181B] focus-visible:border-[#EC4899]"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-end justify-between gap-3 pt-1">
                          <div className="flex flex-col flex-1 max-w-sm">
                            <Label className="text-[11px] font-medium text-[#71717A] mb-1">
                              Keterangan
                            </Label>
                            <Input
                              type="text"
                              value={row.notes || ""}
                              onChange={(e) =>
                                handleUpdateBatchRow(
                                  row.id,
                                  "notes",
                                  e.target.value,
                                )
                              }
                              placeholder="Catatan batch..."
                              className="h-9 text-xs bg-white rounded-[10px] border-[#FBCFE8]/80 text-[#18181B] focus-visible:border-[#EC4899]"
                            />
                          </div>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => handleRemoveBatchRow(row.id)}
                            className="size-8 rounded-md text-[#71717A] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Hapus batch"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 text-sm font-bold text-[#18181B] flex items-center justify-between">
                <span>Total Fee:</span>
                <span className="text-[#EC4899] text-[17px] font-bold tabular-nums">
                  {formatRupiah(formTotalFee)}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="pt-3 border-t border-[#FBCFE8]/40 flex sm:justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsFormModalOpen(false)}
              className="h-9 px-4 rounded-[10px] text-xs font-semibold border-zinc-200 text-[#18181B] hover:bg-zinc-50 cursor-pointer"
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSaveModal}
              className="h-9 px-4 rounded-[10px] bg-[#EC4899] hover:bg-[#DB2777] text-white font-semibold text-xs shadow-xs cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 mr-1.5" />
              Simpan Fee Periode
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: Detail Fee Periode */}
      {selectedDetail && (
        <Dialog
          open={Boolean(selectedDetail)}
          onOpenChange={(open) => !open && setSelectedDetail(null)}
        >
          <DialogContent className="sm:max-w-[480px] p-6 rounded-[20px] border-[#FBCFE8]">
            <DialogHeader className="pb-3 border-b border-[#FBCFE8]/40">
              <DialogTitle className="text-[18px] font-bold text-[#18181B]">
                Detail Fee: {selectedDetail.adminName}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#71717A]">
                Periode {selectedDetail.periodName} ({selectedDetail.batchCount}{" "}
                batch)
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-zinc-100">
                <span className="text-[#71717A]">Fee Nyelem Total</span>
                <span className="font-semibold text-[#18181B] tabular-nums">
                  {formatRupiah(selectedDetail.feeNyelem)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-zinc-100">
                <span className="text-[#71717A]">Fee Rekap Tiered</span>
                <span className="font-semibold text-[#18181B] tabular-nums">
                  {formatRupiah(selectedDetail.feeRekap)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 font-bold text-sm bg-[#FFF5FA] px-3 rounded-[10px]">
                <span className="text-[#18181B]">Total Fee Admin</span>
                <span className="text-[#EC4899] tabular-nums">
                  {formatRupiah(selectedDetail.totalFee)}
                </span>
              </div>

              {selectedDetail.notes && (
                <div className="pt-2 text-[#71717A]">
                  <span className="font-semibold text-[#18181B] block mb-0.5">
                    Keterangan:
                  </span>
                  <p className="bg-zinc-50 p-2.5 rounded-[10px] border border-zinc-200/60">
                    {selectedDetail.notes}
                  </p>
                </div>
              )}
            </div>

            <DialogFooter className="pt-3 border-t border-[#FBCFE8]/40">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedDetail(null)}
                className="h-9 px-4 rounded-[10px] text-xs font-semibold border-[#FBCFE8] cursor-pointer"
              >
                Tutup
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default AdminSalaryTab;
