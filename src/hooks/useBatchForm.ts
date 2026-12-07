import { useState, useMemo, useEffect } from "react";
import {
  getNextBatchNumberApi,
  getBatchFormOptionsApi,
  getAdminUsersApi,
  type BackendUserOption,
} from "@/services/batch.service";
import type { BuyerOption, CountryCode, OrderRow } from "@/types/batch";
import { calculateBatchPreview } from "@/lib/calculations/batch-preview";
import {
  DEFAULT_PRD_FEE_REKAP_TIERS,
  calculateFeeRekap,
  type FeeRekapTier,
} from "@/lib/calculations/fee-rekap";
import { settingsService } from "@/services/settings.service";
import { COUNTRIES } from "@/components/batch/constants";

function mapBackendUsersToBuyerOptions(
  users: BackendUserOption[],
): BuyerOption[] {
  return users.map((u) => {
    const displayName = u.dnLine?.trim() || u.name || u.email || u.id;
    const handle = u.idLine?.trim()
      ? `@${u.idLine.replace(/^@/, "")}`
      : u.email || u.id;
    return {
      id: u.id,
      name: displayName,
      username: handle,
      email: u.email,
      dnLine: u.dnLine ?? undefined,
      idLine: u.idLine ?? undefined,
      lineGroup: u.lineGroup ?? undefined,
    };
  });
}

const DEFAULT_WAREHOUSE_BY_COUNTRY: Record<CountryCode, string> = {
  CH: "WH Guangzhou",
  KR: "WH Seoul",
  TH: "WH Bangkok",
  JP: "WH Tokyo",
  INA: "WH Jakarta",
};

export function useBatchForm(isEditMode = false) {
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>("CH");

  // Live Buyers & Admins dari Backend API (tanpa data buyer dummy)
  const [buyers, setBuyers] = useState<BuyerOption[]>([]);
  const [isBuyersFromApi, setIsBuyersFromApi] = useState(false);
  const [isLoadingBuyers, setIsLoadingBuyers] = useState(true);
  const [admins, setAdmins] = useState<BackendUserOption[]>([]);

  // Form State — mulai bersih tanpa pre-fill data dummy
  const [batchName, setBatchName] = useState("");
  const [batchNumber, setBatchNumber] = useState<number>(1);
  const [batchDate, setBatchDate] = useState(
    () => new Date().toISOString().split("T")[0],
  );

  // Derived Batch Code: [Negara]-[Nomor 3 Digit]
  const batchCode = useMemo(() => {
    return `${selectedCountry}-${String(batchNumber || 1).padStart(3, "0")}`;
  }, [selectedCountry, batchNumber]);

  // Otomatis mengambil Nomor Batch Berikutnya dari Backend saat Buat Batch Baru
  useEffect(() => {
    if (isEditMode) return;
    let isCurrent = true;
    getNextBatchNumberApi(selectedCountry)
      .then((res) => {
        if (isCurrent && res?.nextBatchNumber) {
          setBatchNumber(res.nextBatchNumber);
        }
      })
      .catch((err) => {
        console.warn(
          `Gagal mengambil next batch number untuk ${selectedCountry}:`,
          err,
        );
      });

    return () => {
      isCurrent = false;
    };
  }, [selectedCountry, isEditMode]);

  // Settings live cache untuk kurs, fee nyelem default, dan tier fee rekap
  const [settingsRates, setSettingsRates] = useState<
    Record<CountryCode, number>
  >(() => {
    const cached = settingsService.getSettings().dailyRates;
    return {
      CH: cached.yuan || 2250,
      KR: cached.won || 11.8,
      TH: cached.baht || 450,
      JP: cached.yen || 108,
      INA: 1,
    };
  });
  const [settingsFeeNyelem, setSettingsFeeNyelem] = useState<number>(
    () => settingsService.getSettings().feeNyelem.defaultFeePerPc || 2000,
  );
  const [settingsFeeRekapTiers, setSettingsFeeRekapTiers] = useState<
    FeeRekapTier[]
  >(
    () =>
      settingsService.getSettings().feeRekap.tiers ||
      DEFAULT_PRD_FEE_REKAP_TIERS,
  );

  // Rates & Fees (default mengikuti Kurs Harian & Settings)
  const [kursRate, setKursRate] = useState<number>(() => settingsRates.CH);
  const [rateSeller, setRateSeller] = useState<number>(() => settingsRates.CH);
  const [shippingWHForeign, setShippingWHForeign] = useState(0);
  const [warehouseTujuan, setWarehouseTujuan] = useState("WH Guangzhou");
  const [feeWarehouse, setFeeWarehouse] = useState(0);
  const [jasaProxy, setJasaProxy] = useState("");
  const [feeProxy, setFeeProxy] = useState(0);
  const [adminNyelem, setAdminNyelem] = useState("");
  const [feeNyelem, setFeeNyelem] = useState<number>(() => settingsFeeNyelem);
  const [feeGO, setFeeGO] = useState(0);
  const [hargaCOShopeeSeller, setHargaCOShopeeSeller] = useState(0); // Khusus INA
  const [catatan, setCatatan] = useState("");

  // Dynamic Buyer Order Rows — mulai 1 baris kosong (Pcs = konstan 1)
  const [orderRows, setOrderRows] = useState<OrderRow[]>(() => [
    {
      id: "row_1",
      buyerId: "",
      itemName: "",
      qty: 1,
      hargaAsli: 0,
      feeNyelem: settingsFeeNyelem,
    },
  ]);

  // Ambil opsi form (kurs harian, fee nyelem, fee rekap, daftar buyer & admin asli) saat mount
  useEffect(() => {
    let isMounted = true;
    setIsLoadingBuyers(true);

    Promise.allSettled([
      getBatchFormOptionsApi(),
      settingsService.fetchSettingsApi(),
    ])
      .then(async ([optsRes, liveSettingsRes]) => {
        if (!isMounted) return;

        const opts = optsRes.status === "fulfilled" ? optsRes.value : null;
        const liveSettings =
          liveSettingsRes.status === "fulfilled"
            ? liveSettingsRes.value
            : null;

        // 1. Sinkronkan Kurs Harian
        const dr = (opts?.settings?.dailyRate || {}) as Record<
          string,
          number | undefined
        >;
        const nextRates: Record<CountryCode, number> = {
          CH: Number(dr.CH ?? dr.yuan ?? liveSettings?.dailyRates.yuan ?? 2250),
          KR: Number(dr.KR ?? dr.won ?? liveSettings?.dailyRates.won ?? 11.8),
          TH: Number(dr.TH ?? dr.baht ?? liveSettings?.dailyRates.baht ?? 450),
          JP: Number(dr.JP ?? dr.yen ?? liveSettings?.dailyRates.yen ?? 108),
          INA: 1,
        };
        setSettingsRates(nextRates);
        if (!isEditMode) {
          const activeRate = nextRates[selectedCountry] ?? nextRates.CH;
          setRateSeller(activeRate);
          setKursRate(activeRate);
        }

        // 2. Sinkronkan Fee Nyelem default dari Settings
        const resolvedFeeNyelem = Number(
          opts?.settings?.defaultFeeNyelem ??
            liveSettings?.feeNyelem.defaultFeePerPc ??
            2000,
        );
        if (resolvedFeeNyelem > 0) {
          setSettingsFeeNyelem(resolvedFeeNyelem);
          if (!isEditMode && selectedCountry !== "JP" && selectedCountry !== "INA") {
            setFeeNyelem(resolvedFeeNyelem);
            setOrderRows((prev) =>
              prev.map((row) =>
                row.feeNyelem === undefined || row.feeNyelem === settingsFeeNyelem
                  ? { ...row, feeNyelem: resolvedFeeNyelem }
                  : row,
              ),
            );
          }
        }

        // 3. Sinkronkan Tier Fee Rekap dari Settings
        if (
          liveSettings?.feeRekap?.tiers &&
          liveSettings.feeRekap.tiers.length > 0
        ) {
          setSettingsFeeRekapTiers(liveSettings.feeRekap.tiers);
        }

        if (opts?.admins && Array.isArray(opts.admins) && opts.admins.length > 0) {
          setAdmins(opts.admins);
          if (!isEditMode) {
            setAdminNyelem((prev) => prev || opts.admins![0].id);
          }
        }

        let rawBuyers: BackendUserOption[] = Array.isArray(opts?.buyers)
          ? opts.buyers
          : [];
        if (rawBuyers.length === 0) {
          try {
            rawBuyers = await getAdminUsersApi({ role: "BUYER" });
          } catch {
            // Biarkan kosong jika gagal
          }
        }

        if (isMounted && rawBuyers.length > 0) {
          const mapped = mapBackendUsersToBuyerOptions(rawBuyers);
          setBuyers(mapped);
          setIsBuyersFromApi(true);
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingBuyers(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Active Country Config
  const currentCountry = useMemo(() => {
    return COUNTRIES.find((c) => c.code === selectedCountry) || COUNTRIES[0];
  }, [selectedCountry]);

  // Switch Country Handler — hanya memperbarui default kurs/warehouse/fee tanpa menimpa data input user
  const handleCountryChange = (code: CountryCode) => {
    setSelectedCountry(code);
    const target = COUNTRIES.find((c) => c.code === code);
    if (target) {
      const configuredRate = settingsRates[code] ?? target.defaultRate;
      setRateSeller(configuredRate);
      setKursRate(configuredRate);
    }

    setWarehouseTujuan(DEFAULT_WAREHOUSE_BY_COUNTRY[code]);

    if (code === "INA") {
      setShippingWHForeign(0);
      setFeeWarehouse(0);
      setFeeProxy(0);
      setFeeNyelem(
        calculateFeeRekap(orderRows.length || 1, settingsFeeRekapTiers).fee,
      );
      setFeeGO((orderRows.length || 1) * 2000);
      setOrderRows((prev) =>
        prev.map((r) => ({ ...r, feeNyelem: 0, hargaJualPerBuyer: undefined })),
      );
    } else if (code === "JP") {
      setHargaCOShopeeSeller(0);
      setFeeNyelem(0);
      setOrderRows((prev) =>
        prev.map((r) => ({
          ...r,
          feeNyelem: 0,
          hargaJualPerBuyer: r.hargaJualPerBuyer ?? 0,
        })),
      );
    } else {
      // CH, KR, TH
      setHargaCOShopeeSeller(0);
      setFeeNyelem(settingsFeeNyelem);
      setOrderRows((prev) =>
        prev.map((r) => ({
          ...r,
          feeNyelem: settingsFeeNyelem,
          hargaJualPerBuyer: undefined,
        })),
      );
    }
  };

  // Update default Fee Nyelem batch & sinkronkan baris yang belum di-override
  const handleSetFeeNyelem = (nextVal: number) => {
    const prevGlobal = feeNyelem;
    setFeeNyelem(nextVal);
    if (selectedCountry !== "JP" && selectedCountry !== "INA") {
      setOrderRows((prev) =>
        prev.map((row) =>
          row.feeNyelem === undefined || row.feeNyelem === prevGlobal
            ? { ...row, feeNyelem: nextVal }
            : row,
        ),
      );
    }
  };

  // Row Handlers
  const handleAddRow = () => {
    const newId = `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setOrderRows((prev) => [
      ...prev,
      {
        id: newId,
        buyerId: "",
        itemName: "",
        qty: 1, // Konstan 1 pc
        hargaAsli: 0,
        feeNyelem:
          selectedCountry === "JP" || selectedCountry === "INA" ? 0 : feeNyelem,
        hargaJualPerBuyer: selectedCountry === "JP" ? 0 : undefined,
      },
    ]);
  };

  // Bulk Set Row Count Handler (1-50 Total PC)
  const handleSetRowCount = (count: number) => {
    const targetCount = Math.max(1, Math.min(50, count));
    setOrderRows((prev) => {
      if (prev.length === targetCount) return prev;
      if (prev.length > targetCount) {
        return prev.slice(0, targetCount);
      }
      const diff = targetCount - prev.length;
      const newRows: OrderRow[] = [];
      const baseTimestamp = Date.now();
      for (let i = 0; i < diff; i++) {
        newRows.push({
          id: `row_${baseTimestamp}_${i}`,
          buyerId: "",
          itemName: "",
          qty: 1,
          hargaAsli: 0,
          feeNyelem:
            selectedCountry === "JP" || selectedCountry === "INA"
              ? 0
              : feeNyelem,
          hargaJualPerBuyer: selectedCountry === "JP" ? 0 : undefined,
        });
      }
      return [...prev, ...newRows];
    });
  };

  const handleRemoveRow = (id: string) => {
    if (orderRows.length <= 1) return;
    setOrderRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleUpdateRow = (id: string, field: keyof OrderRow, value: any) => {
    setOrderRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  };

  // Real-Time Calculations
  const { summary, overheadPerPc, computedRows } = useMemo(() => {
    return calculateBatchPreview({
      countryCode: selectedCountry,
      orderRows,
      kursRate,
      rateSeller,
      shippingWHForeign,
      feeWarehouse,
      feeProxy,
      feeGO,
      feeNyelem,
      hargaCOShopeeSeller,
      feeRekapTiers: settingsFeeRekapTiers,
    });
  }, [
    selectedCountry,
    orderRows,
    kursRate,
    rateSeller,
    shippingWHForeign,
    feeWarehouse,
    feeProxy,
    feeGO,
    feeNyelem,
    hargaCOShopeeSeller,
    settingsFeeRekapTiers,
  ]);

  const loadFromBackendBatch = (batch: {
    countryCode: CountryCode;
    title: string;
    batchNumber: number;
    batchDate: string;
    rateHarian?: number | string | null;
    rateSeller?: number | string | null;
    shippingFee?: number | string | null;
    hargaCOShopeeSeller?: number | string | null;
    whName?: string | null;
    tracking?: { whName?: string | null } | null;
    feeWh?: number | string | null;
    feeProxy?: number | string | null;
    feeNyelem?: number | string;
    feeGo?: number | string;
    proxyCoName?: string | null;
    adminNyelemId?: string | null;
    description?: string | null;
    items?: Array<{
      id: string;
      buyerId: string;
      description: string;
      hargaAsli: number | string;
      pcs: number;
      feeNyelem?: number | string | null;
      hargaPerBuyer?: number | string | null;
      hargaJualPerBuyer?: number | string | null;
    }>;
  }) => {
    setSelectedCountry(batch.countryCode);
    setBatchName(batch.title || "");
    setBatchNumber(Number(batch.batchNumber) || 1);
    if (batch.batchDate) {
      setBatchDate(String(batch.batchDate).split("T")[0]);
    }
    if (batch.rateHarian != null) {
      setKursRate(Number(batch.rateHarian) || 0);
      setRateSeller(Number(batch.rateSeller ?? batch.rateHarian) || 0);
    }
    if (batch.countryCode === "INA") {
      // Backend menyimpan Harga CO Shopee Seller INA di kolom shippingFee
      const coShopee =
        batch.hargaCOShopeeSeller ?? batch.shippingFee ?? 0;
      setHargaCOShopeeSeller(Number(coShopee) || 0);
      setShippingWHForeign(0);
    } else {
      setShippingWHForeign(Number(batch.shippingFee) || 0);
      setHargaCOShopeeSeller(0);
    }
    const resolvedWh =
      batch.whName ||
      batch.tracking?.whName ||
      DEFAULT_WAREHOUSE_BY_COUNTRY[batch.countryCode];
    if (resolvedWh) setWarehouseTujuan(resolvedWh);
    setFeeWarehouse(batch.countryCode === "INA" ? 0 : Number(batch.feeWh) || 0);
    if (batch.feeProxy != null) setFeeProxy(Number(batch.feeProxy) || 0);
    const loadedFeeNyelem = Number(batch.feeNyelem) || 0;
    setFeeNyelem(loadedFeeNyelem);
    if (batch.feeGo != null) setFeeGO(Number(batch.feeGo) || 0);
    setJasaProxy(batch.proxyCoName || "");
    if (batch.adminNyelemId) setAdminNyelem(batch.adminNyelemId);
    setCatatan(batch.description ?? "");
    if (Array.isArray(batch.items) && batch.items.length > 0) {
      setOrderRows(
        batch.items.map((it) => ({
          id: it.id,
          buyerId: it.buyerId,
          itemName: it.description,
          qty: 1,
          hargaAsli: Number(it.hargaAsli) || 0,
          feeNyelem:
            batch.countryCode === "JP" || batch.countryCode === "INA"
              ? 0
              : it.feeNyelem != null
                ? Number(it.feeNyelem)
                : loadedFeeNyelem,
          hargaBersih:
            it.hargaPerBuyer != null ? Number(it.hargaPerBuyer) : undefined,
          hargaJualPerBuyer:
            it.hargaJualPerBuyer != null
              ? Number(it.hargaJualPerBuyer)
              : undefined,
        })),
      );
    }
  };

  const saveDraftToLocal = () => {
    const draft = {
      selectedCountry,
      batchName,
      batchNumber,
      batchDate,
      kursRate,
      rateSeller,
      shippingWHForeign,
      warehouseTujuan,
      feeWarehouse,
      jasaProxy,
      feeProxy,
      adminNyelem,
      feeNyelem,
      feeGO,
      hargaCOShopeeSeller,
      catatan,
      orderRows,
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem("ceciz_admin_batch_draft_v1", JSON.stringify(draft));
      return true;
    } catch {
      return false;
    }
  };

  const hasSavedDraft = (() => {
    try {
      return Boolean(localStorage.getItem("ceciz_admin_batch_draft_v1"));
    } catch {
      return false;
    }
  })();

  const restoreDraftFromLocal = () => {
    try {
      const raw = localStorage.getItem("ceciz_admin_batch_draft_v1");
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (d.selectedCountry) setSelectedCountry(d.selectedCountry);
      if (d.batchName != null) setBatchName(d.batchName);
      if (d.batchNumber) setBatchNumber(Number(d.batchNumber));
      if (d.batchDate) setBatchDate(d.batchDate);
      if (d.kursRate != null) setKursRate(Number(d.kursRate));
      if (d.rateSeller != null) setRateSeller(Number(d.rateSeller));
      if (d.shippingWHForeign != null)
        setShippingWHForeign(Number(d.shippingWHForeign));
      if (d.warehouseTujuan) setWarehouseTujuan(d.warehouseTujuan);
      if (d.feeWarehouse != null) setFeeWarehouse(Number(d.feeWarehouse));
      if (d.jasaProxy != null) setJasaProxy(d.jasaProxy);
      if (d.feeProxy != null) setFeeProxy(Number(d.feeProxy));
      if (d.adminNyelem != null) setAdminNyelem(d.adminNyelem);
      if (d.feeNyelem != null) setFeeNyelem(Number(d.feeNyelem));
      if (d.feeGO != null) setFeeGO(Number(d.feeGO));
      if (d.hargaCOShopeeSeller != null)
        setHargaCOShopeeSeller(Number(d.hargaCOShopeeSeller));
      if (d.catatan != null) setCatatan(d.catatan);
      if (Array.isArray(d.orderRows) && d.orderRows.length > 0)
        setOrderRows(d.orderRows);
      return true;
    } catch {
      return false;
    }
  };

  const clearDraftFromLocal = () => {
    try {
      localStorage.removeItem("ceciz_admin_batch_draft_v1");
    } catch {
      // Ignore
    }
  };

  return {
    selectedCountry,
    handleCountryChange,
    currentCountry,
    batchName,
    setBatchName,
    batchNumber,
    setBatchNumber,
    batchCode,
    batchDate,
    setBatchDate,
    kursRate,
    setKursRate,
    rateSeller,
    setRateSeller,
    shippingWHForeign,
    setShippingWHForeign,
    warehouseTujuan,
    setWarehouseTujuan,
    feeWarehouse,
    setFeeWarehouse,
    jasaProxy,
    setJasaProxy,
    feeProxy,
    setFeeProxy,
    adminNyelem,
    setAdminNyelem,
    feeNyelem,
    setFeeNyelem: handleSetFeeNyelem,
    feeGO,
    setFeeGO,
    hargaCOShopeeSeller,
    setHargaCOShopeeSeller,
    catatan,
    setCatatan,
    orderRows,
    handleAddRow,
    handleSetRowCount,
    handleRemoveRow,
    handleUpdateRow,
    summary,
    overheadPerPc,
    computedRows,
    buyers,
    isBuyersFromApi,
    isLoadingBuyers,
    admins,
    loadFromBackendBatch,
    saveDraftToLocal,
    hasSavedDraft,
    restoreDraftFromLocal,
    clearDraftFromLocal,
  };
}
