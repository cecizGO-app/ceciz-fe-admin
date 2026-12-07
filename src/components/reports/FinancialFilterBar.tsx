import React from "react";
import { Search, RotateCcw } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";

interface FinancialFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  periodFilter: string;
  onPeriodChange: (value: string) => void;
  countryFilter: string;
  onCountryChange: (value: string) => void;
  batchFilter: string;
  onBatchChange: (value: string) => void;
  periodOptions?: string[];
  batchOptions?: string[];
  onReset?: () => void;
}

export const FinancialFilterBar: React.FC<FinancialFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  periodFilter,
  onPeriodChange,
  countryFilter,
  onCountryChange,
  batchFilter,
  onBatchChange,
  periodOptions = [],
  batchOptions = [],
  onReset,
}) => {
  const isFiltered =
    Boolean(searchQuery) ||
    periodFilter !== "ALL" ||
    countryFilter !== "ALL" ||
    batchFilter !== "ALL";

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 bg-white p-2.5 rounded-[16px] border border-[#FBCFE8]/60 shadow-2xs">
      {/* Search Bar */}
      <div className="relative flex-1">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A1A1AA] pointer-events-none" />
        <Input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari periode, catatan, atau batch..."
          className="pl-9 h-10 text-xs rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899] bg-[#FFF5FA]/20"
        />
      </div>

      <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
        {/* Dynamic Period Dropdown */}
        <div className="w-full sm:w-40">
          <Select value={periodFilter} onValueChange={onPeriodChange}>
            <SelectTrigger
              size="sm"
              className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/70"
            >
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

        {/* Country Dropdown */}
        <div className="w-full sm:w-36">
          <Select value={countryFilter} onValueChange={onCountryChange}>
            <SelectTrigger
              size="sm"
              className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/70"
            >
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

        {/* Dynamic Batch Dropdown */}
        <div className="w-full sm:w-36">
          <Select value={batchFilter} onValueChange={onBatchChange}>
            <SelectTrigger
              size="sm"
              className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/70"
            >
              <SelectValue placeholder="Semua Batch" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Batch</SelectItem>
              {batchOptions.map((b) => (
                <SelectItem key={b} value={b}>
                  {b}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isFiltered && onReset && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="h-10 text-xs text-[#71717A] hover:text-[#EC4899] px-2.5 rounded-[10px] cursor-pointer"
            title="Reset filter"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1" />
            Reset
          </Button>
        )}
      </div>
    </div>
  );
};
