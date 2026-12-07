import React, { useState, useEffect } from "react";
import { Check, RotateCcw, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  LinkCheckoutCard,
  FeeNyelemCard,
  RateHarianCard,
  FeeRekapCard,
  PenaltyRulesCard,
  TaxRateCard,
  StorageDurationCard,
} from "@/components/settings";
import { settingsService } from "@/services/settings.service";
import type {
  AppSettings,
  BuyerCheckoutLinks,
  FeeNyelemSettings,
  DailyRatesSettings,
  FeeRekapSettings,
  PenaltyRulesSettings,
  TaxRateSettings,
  StorageSettings,
} from "@/types/settings";

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(() =>
    settingsService.getSettings()
  );
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [savingSection, setSavingSection] = useState<string | null>(null);

  useEffect(() => {
    settingsService.fetchSettingsApi().then((loaded) => {
      setSettings(loaded);
    });
  }, []);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToast({ type, text });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const saveSection = async <K extends keyof AppSettings>(
    key: string,
    section: K,
    data: AppSettings[K],
    successMsg: string,
  ) => {
    setSavingSection(key);
    try {
      const updated = await settingsService.updateSectionAsync(section, data);
      setSettings(updated);
      showToast(successMsg, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan ke server.",
        "error",
      );
    } finally {
      setSavingSection(null);
    }
  };

  const handleSaveCheckout = () => {
    const { googleFormUrl, shopeeCheckoutUrl, startDate, endDate, isGoogleFormOpen, isShopeeOpen } =
      settings.checkoutLinks;
    if (startDate && endDate && endDate < startDate) {
      showToast("Tanggal selesai tidak boleh lebih awal dari tanggal mulai.", "error");
      return;
    }
    if (isGoogleFormOpen && !googleFormUrl.trim()) {
      showToast("Isi Link Google Form terlebih dahulu sebelum membukanya.", "error");
      return;
    }
    if (isShopeeOpen && !shopeeCheckoutUrl.trim()) {
      showToast("Isi Link checkout Shopee terlebih dahulu sebelum membukanya.", "error");
      return;
    }
    void saveSection(
      "checkout",
      "checkoutLinks",
      settings.checkoutLinks,
      "Link checkout buyer berhasil disimpan & diterapkan!",
    );
  };

  const handleSaveFeeNyelem = () => {
    if (!Number.isFinite(settings.feeNyelem.defaultFeePerPc) || settings.feeNyelem.defaultFeePerPc < 0) {
      showToast("Fee nyelem tidak boleh bernilai negatif.", "error");
      return;
    }
    void saveSection(
      "feeNyelem",
      "feeNyelem",
      settings.feeNyelem,
      "Fee nyelem berhasil disimpan ke server!",
    );
  };

  const handleSaveDailyRates = () => {
    const { yuan, won, baht, yen } = settings.dailyRates;
    if (yuan <= 0 || won <= 0 || baht <= 0 || yen <= 0) {
      showToast("Semua kurs harian (CH, KR, TH, JP) harus lebih dari 0.", "error");
      return;
    }
    void saveSection(
      "dailyRates",
      "dailyRates",
      settings.dailyRates,
      "Rate harian berhasil disimpan ke server!",
    );
  };

  const handleSaveFeeRekap = () => {
    if (settings.feeRekap.tiers.some((t) => !Number.isFinite(t.fee) || t.fee < 0)) {
      showToast("Tarif fee rekap tidak boleh bernilai negatif.", "error");
      return;
    }
    void saveSection(
      "feeRekap",
      "feeRekap",
      settings.feeRekap,
      "Tier fee rekap berhasil disimpan ke server!",
    );
  };

  const handleSavePenaltyRules = () => {
    const { amountPerDay, batchDeadlineHours, taxDeadlineHours } = settings.penaltyRules;
    if (!Number.isFinite(amountPerDay) || amountPerDay < 0) {
      showToast("Denda per hari tidak boleh bernilai negatif.", "error");
      return;
    }
    if (!Number.isInteger(batchDeadlineHours) || batchDeadlineHours < 1) {
      showToast("Batch deadline harus berupa angka bulat minimal 1 jam.", "error");
      return;
    }
    if (!Number.isInteger(taxDeadlineHours) || taxDeadlineHours < 1) {
      showToast("Tax deadline harus berupa angka bulat minimal 1 jam.", "error");
      return;
    }
    void saveSection(
      "penaltyRules",
      "penaltyRules",
      settings.penaltyRules,
      "Penalty rules berhasil disimpan ke server!",
    );
  };

  const handleSaveTaxRate = () => {
    const { chThJpPcTax, krPcTax, nonPcPerGram } = settings.taxRate;
    if (chThJpPcTax < 0 || krPcTax < 0 || (nonPcPerGram != null && nonPcPerGram < 0)) {
      showToast("Rate tax tidak boleh bernilai negatif.", "error");
      return;
    }
    void saveSection(
      "taxRate",
      "taxRate",
      settings.taxRate,
      "Tax rate (per gram & per PC) berhasil disimpan ke server!",
    );
  };

  const handleSaveStorage = () => {
    const { maxDurationDays } = settings.storage;
    if (!Number.isInteger(maxDurationDays) || maxDurationDays < 1) {
      showToast("Maximum storage duration harus berupa angka bulat minimal 1 hari.", "error");
      return;
    }
    void saveSection(
      "storage",
      "storage",
      settings.storage,
      "Maximum storage duration berhasil disimpan ke server!",
    );
  };

  const handleResetDefaults = async () => {
    const confirmed = window.confirm(
      "Reset semua pengaturan ke nilai default? Kurs harian, fee, penalty rules, tax rate, batas penyimpanan, dan link checkout saat ini akan dikembalikan ke default.",
    );
    if (!confirmed) return;

    setSavingSection("reset");
    try {
      const defaultData = await settingsService.resetToDefaultAsync();
      setSettings(defaultData);
      showToast("Semua pengaturan dikembalikan ke default.", "success");
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal mereset pengaturan ke server.",
        "error",
      );
    } finally {
      setSavingSection(null);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notifikasi Ringkas */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-[12px] shadow-lg text-xs font-semibold animate-in fade-in slide-in-from-bottom-2 duration-150 ${
            toast.type === "error"
              ? "bg-rose-600 text-white"
              : "bg-[#18181B] text-white"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle className="w-4 h-4 text-rose-100 shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <nav className="flex items-center gap-1.5 text-xs text-[#71717A] mb-1">
            <span className="text-[#71717A]">Sistem</span>
            <span>&gt;</span>
            <span className="text-[#EC4899] font-medium">Settings</span>
          </nav>
          <h1 className="text-[24px] sm:text-[30px] font-bold text-[#18181B] tracking-tight">
            Settings
          </h1>
          <p className="text-xs sm:text-[14px] text-[#71717A] mt-1 leading-relaxed">
            Kelola kurs harian, fee operasional, aturan denda, rate tax, dan batas penyimpanan barang.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleResetDefaults}
          disabled={savingSection === "reset"}
          className="h-10 sm:h-11 px-3.5 rounded-[12px] text-xs font-semibold border-[#FBCFE8] bg-white hover:bg-[#FFF5FA] hover:text-[#EC4899] shadow-2xs self-start sm:self-auto cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 mr-1.5 text-[#71717A]" />
          Reset ke Default
        </Button>
      </div>

      {/* Card 1: Link Checkout Buyer (Full Width) */}
      <LinkCheckoutCard
        data={settings.checkoutLinks}
        onChange={(patch: Partial<BuyerCheckoutLinks>) =>
          setSettings((prev) => ({
            ...prev,
            checkoutLinks: { ...prev.checkoutLinks, ...patch },
          }))
        }
        onSave={handleSaveCheckout}
        isSaving={savingSection === "checkout"}
      />

      {/* 2-Column Grid: Settings Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Row 1: Fee Nyelem & Rate Harian */}
        <FeeNyelemCard
          data={settings.feeNyelem}
          onChange={(patch: Partial<FeeNyelemSettings>) =>
            setSettings((prev) => ({
              ...prev,
              feeNyelem: { ...prev.feeNyelem, ...patch },
            }))
          }
          onSave={handleSaveFeeNyelem}
          isSaving={savingSection === "feeNyelem"}
        />

        <RateHarianCard
          data={settings.dailyRates}
          onChange={(patch: Partial<DailyRatesSettings>) =>
            setSettings((prev) => ({
              ...prev,
              dailyRates: { ...prev.dailyRates, ...patch },
            }))
          }
          onSave={handleSaveDailyRates}
          isSaving={savingSection === "dailyRates"}
        />

        {/* Row 2: Fee Rekap & Penalty Rules */}
        <FeeRekapCard
          data={settings.feeRekap}
          onChange={(patch: Partial<FeeRekapSettings>) =>
            setSettings((prev) => ({
              ...prev,
              feeRekap: { ...prev.feeRekap, ...patch },
            }))
          }
          onSave={handleSaveFeeRekap}
          isSaving={savingSection === "feeRekap"}
        />

        <PenaltyRulesCard
          data={settings.penaltyRules}
          onChange={(patch: Partial<PenaltyRulesSettings>) =>
            setSettings((prev) => ({
              ...prev,
              penaltyRules: { ...prev.penaltyRules, ...patch },
            }))
          }
          onSave={handleSavePenaltyRules}
          isSaving={savingSection === "penaltyRules"}
        />

        {/* Row 3: Tax Rate & Maximum Storage Duration */}
        <TaxRateCard
          data={settings.taxRate}
          onChange={(patch: Partial<TaxRateSettings>) =>
            setSettings((prev) => ({
              ...prev,
              taxRate: { ...prev.taxRate, ...patch },
            }))
          }
          onSave={handleSaveTaxRate}
          isSaving={savingSection === "taxRate"}
        />

        <StorageDurationCard
          data={settings.storage}
          onChange={(patch: Partial<StorageSettings>) =>
            setSettings((prev) => ({
              ...prev,
              storage: { ...prev.storage, ...patch },
            }))
          }
          onSave={handleSaveStorage}
          isSaving={savingSection === "storage"}
        />
      </div>
    </div>
  );
};

export default SettingsPage;

