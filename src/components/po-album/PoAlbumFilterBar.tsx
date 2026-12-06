import React from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PO_TRACKING_LABELS,
  type PoTrackingStatus,
} from "@/types/po-album";

interface PoAlbumFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  payStatusFilter: string;
  onPayStatusFilterChange: (value: string) => void;
  trackingFilter: string;
  onTrackingFilterChange: (value: string) => void;
  countryFilter: string;
  onCountryFilterChange: (value: string) => void;
  trackingStatusList: PoTrackingStatus[];
}

export const PoAlbumFilterBar: React.FC<PoAlbumFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  payStatusFilter,
  onPayStatusFilterChange,
  trackingFilter,
  onTrackingFilterChange,
  countryFilter,
  onCountryFilterChange,
  trackingStatusList,
}) => {
  return (
    <div className="flex flex-col xl:flex-row items-stretch xl:items-center gap-3">
      {/* Search Input Bar */}
      <div className="relative flex-1 min-w-[220px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A1A1AA] pointer-events-none" />
        <Input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari nomor batch, buyer, judul album, member..."
          className="w-full h-10 pl-9 pr-9 rounded-[10px] border-[#FBCFE8] bg-white text-xs text-[#18181B] placeholder:text-[#A1A1AA] focus-visible:ring-[#EC4899]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Hapus pencarian"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Filter Select Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:w-auto shrink-0">
          {/* Status Bayar Filter */}
          <Select
            value={payStatusFilter}
            onValueChange={onPayStatusFilterChange}
          >
            <SelectTrigger className="w-full sm:w-[170px] h-10 rounded-[10px] border-border bg-surface text-xs text-ink">
              <SelectValue placeholder="Semua Status Bayar" />
            </SelectTrigger>
            <SelectContent className="rounded-[16px] border-border shadow-card">
              <SelectItem value="ALL">Semua Status Bayar</SelectItem>
              <SelectItem value="Pending">Pending</SelectItem>
              <SelectItem value="DP Paid">DP Paid</SelectItem>
              <SelectItem value="Paid (Lunas)">Paid</SelectItem>
            </SelectContent>
          </Select>

          {/* Status Tracking 7 Tahap Filter (PRD §6.7) */}
          <Select
            value={trackingFilter}
            onValueChange={onTrackingFilterChange}
          >
            <SelectTrigger className="w-full sm:w-[180px] h-10 rounded-[10px] border-border bg-surface text-xs text-ink">
              <SelectValue placeholder="Semua Status Tracking" />
            </SelectTrigger>
            <SelectContent className="rounded-[16px] border-border shadow-card">
              <SelectItem value="ALL">Semua Status Tracking</SelectItem>
              {trackingStatusList.map((s) => (
                <SelectItem key={s} value={s}>
                  {PO_TRACKING_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Negara Filter */}
          <Select
            value={countryFilter}
            onValueChange={onCountryFilterChange}
          >
            <SelectTrigger className="w-full sm:w-[155px] h-10 rounded-[10px] border-border bg-surface text-xs text-ink">
              <SelectValue placeholder="Semua Negara" />
            </SelectTrigger>
            <SelectContent className="rounded-[16px] border-border shadow-card">
              <SelectItem value="ALL">Semua Negara</SelectItem>
              <SelectItem value="KR">Korea (KR)</SelectItem>
              <SelectItem value="JP">Jepang (JP)</SelectItem>
              <SelectItem value="TH">Thailand (TH)</SelectItem>
              <SelectItem value="CH">China (CH)</SelectItem>
              <SelectItem value="INA">Indonesia (INA)</SelectItem>
            </SelectContent>
          </Select>
      </div>
    </div>
  );
};

