import React from "react";
import { Plus, CheckCircle2, XCircle, RefreshCw, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  TaxStatsCards,
  TaxFilterBar,
  TaxTable,
  TaxPagination,
  TaxDetailModal,
  EditTaxInvoiceModal,
  RejectTaxProofModal,
  WaivePenaltyModal,
  ReleaseTaxWizardModal,
} from "@/components/tax";
import { useTaxInvoices } from "@/hooks";

export const TagihanTaxPage: React.FC = () => {
  const {
    stats,
    isLoading,
    loadError,
    availablePeriods,
    refreshTaxData,
    // Filter
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    periodFilter,
    setPeriodFilter,
    countryFilter,
    setCountryFilter,
    // Sort & Pagination
    sortConfig,
    handleToggleSort,
    currentPage,
    setCurrentPage,
    totalPages,
    paginatedInvoices,
    sortedInvoicesCount,
    PAGE_SIZE,
    // Modals
    selectedItem,
    detailModalOpen,
    setDetailModalOpen,
    handleOpenDetail,
    editItem,
    editModalOpen,
    setEditModalOpen,
    handleOpenEdit,
    handleSaveEdit,
    rejectItem,
    rejectModalOpen,
    setRejectModalOpen,
    handleOpenReject,
    handleConfirmReject,
    waiveItem,
    waiveModalOpen,
    setWaiveModalOpen,
    handleOpenWaive,
    handleConfirmWaive,
    releaseWizardOpen,
    setReleaseWizardOpen,
    handleSuccessRelease,
    // Actions
    handleApprove,
    // Toast
    toastMessage,
  } = useTaxInvoices();

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notification Alert */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-[16px] text-xs font-semibold shadow-lg flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-3 duration-200 border bg-white ${
            toastMessage.type === "success"
              ? "text-emerald-900 border-emerald-200/80 shadow-emerald-500/10"
              : "text-rose-900 border-rose-200/80 shadow-rose-500/10"
          }`}
        >
          {toastMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Header Section matching screenshot */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <nav className="flex items-center gap-1.5 text-xs text-[#71717A] mb-1">
            <span className="text-[#71717A]">Operasional</span>
            <span>&gt;</span>
            <span className="text-[#EC4899] font-medium">
              Tagihan Tax
            </span>
          </nav>
          <h1 className="text-[24px] sm:text-[30px] font-bold text-[#18181B] tracking-tight">
            Tagihan Tax (Bea Cukai)
          </h1>
          <p className="text-xs sm:text-[14px] text-[#71717A] mt-1 leading-relaxed">
            Event penagihan periodik multi-batch untuk barang yang telah tiba di
            warehouse Indonesia.
          </p>
        </div>

        {/* Action Buttons: Refresh + Release Wizard */}
        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={refreshTaxData}
            disabled={isLoading}
            className="h-10 sm:h-11 px-3.5 rounded-[12px] border-[#FBCFE8] bg-white hover:bg-[#FFF5FA] text-xs font-semibold text-[#71717A] hover:text-[#EC4899] gap-1.5 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#EC4899] ${isLoading ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </Button>
          <Button
            type="button"
            onClick={() => setReleaseWizardOpen(true)}
            className="h-10 sm:h-11 px-4 sm:px-5 rounded-[12px] bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs sm:text-sm font-semibold shadow-xs hover:shadow-sm transition-all shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Release Tagihan Tax Baru</span>
          </Button>
        </div>
      </div>

      {loadError && (
        <div className="p-3.5 rounded-[14px] bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refreshTaxData}
            className="h-8 text-xs border-rose-300 text-rose-700 hover:bg-rose-100 shrink-0 cursor-pointer"
          >
            Coba Lagi
          </Button>
        </div>
      )}

      {/* 4 Stats Cards */}
      <TaxStatsCards stats={stats} />

      {/* Unified Main Content Card: Filter Bar + Table + Pagination */}
      <Card className="p-5 sm:p-6 rounded-[24px] border border-[#FBCFE8]/50 bg-white shadow-2xs space-y-5">
        <TaxFilterBar
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q);
            setCurrentPage(1);
          }}
          statusFilter={statusFilter}
          onStatusFilterChange={(s) => {
            setStatusFilter(s);
            setCurrentPage(1);
          }}
          periodFilter={periodFilter}
          onPeriodFilterChange={(p) => {
            setPeriodFilter(p);
            setCurrentPage(1);
          }}
          availablePeriods={availablePeriods}
          countryFilter={countryFilter}
          onCountryFilterChange={(c) => {
            setCountryFilter(c);
            setCurrentPage(1);
          }}
        />

        {isLoading ? (
          <div className="py-12 text-center text-xs text-[#71717A]">
            Memuat data tagihan tax dari server...
          </div>
        ) : (
          <div className="rounded-[14px] border border-[#FCE7F3] overflow-hidden bg-white">
            <TaxTable
              items={paginatedInvoices}
              onViewDetail={handleOpenDetail}
              onEdit={handleOpenEdit}
              sortConfig={sortConfig}
              onToggleSort={handleToggleSort}
            />

            <TaxPagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={sortedInvoicesCount}
              pageSize={PAGE_SIZE}
              onPageChange={(p) => setCurrentPage(p)}
            />
          </div>
        )}
      </Card>

      {/* Detail Modal with Proof and Items */}
      <TaxDetailModal
        item={selectedItem}
        open={detailModalOpen}
        onOpenChange={setDetailModalOpen}
        onApprove={handleApprove}
        onOpenReject={handleOpenReject}
        onOpenWaive={handleOpenWaive}
        onOpenEdit={handleOpenEdit}
      />

      {/* Edit Tax Invoice Modal matching wireframe */}
      <EditTaxInvoiceModal
        item={editItem}
        open={editModalOpen}
        onOpenChange={setEditModalOpen}
        onSave={handleSaveEdit}
      />

      {/* Reject Modal */}
      <RejectTaxProofModal
        open={rejectModalOpen}
        onOpenChange={setRejectModalOpen}
        invoiceNo={rejectItem?.invoiceNumber || rejectItem?.id}
        buyerName={rejectItem?.buyerName}
        onConfirmReject={handleConfirmReject}
      />

      {/* Waive Penalty Modal */}
      <WaivePenaltyModal
        open={waiveModalOpen}
        onOpenChange={setWaiveModalOpen}
        invoiceNo={waiveItem?.invoiceNumber || waiveItem?.id}
        penaltyAmount={waiveItem?.penaltyAmount || 0}
        onConfirmWaive={handleConfirmWaive}
      />

      {/* Release Wizard 3-Step Modal */}
      <ReleaseTaxWizardModal
        open={releaseWizardOpen}
        onOpenChange={setReleaseWizardOpen}
        onSuccessRelease={handleSuccessRelease}
      />
    </div>
  );
};

export default TagihanTaxPage;
