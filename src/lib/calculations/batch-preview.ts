import type { CountryCode, OrderRow, CalculationSummary } from "@/types/batch";
import { calculateFeeRekap, type FeeRekapTier } from "./fee-rekap";

export interface BatchPreviewInput {
  countryCode: CountryCode;
  orderRows: OrderRow[];
  kursRate: number; // Rate Buyer (rate_harian)
  rateSeller?: number; // Rate Seller (kurs aktual transfer ke seller/WH)
  shippingWHForeign: number;
  feeWarehouse: number;
  feeProxy: number;
  feeGO: number;
  feeNyelem: number; // CH/TH/KR: default per pc. JP: nominal total batch. INA: nominal total batch (tiered).
  hargaCOShopeeSeller?: number; // Khusus INA
  feeRekapTiers?: FeeRekapTier[];
}

export interface BatchPreviewResult {
  summary: CalculationSummary;
  overheadPerPc: number;
  computedRows: OrderRow[];
}

/**
 * Calculation Engine: 5 Negara Real-time Preview (CH, TH, KR, JP, INA)
 * Pure TypeScript functions untuk preview reaktif (< 1 detik).
 */
export function calculateBatchPreview(
  input: BatchPreviewInput,
): BatchPreviewResult {
  const {
    countryCode,
    orderRows,
    kursRate,
    rateSeller,
    shippingWHForeign,
    feeWarehouse,
    feeProxy,
    feeGO,
    feeNyelem,
    hargaCOShopeeSeller = 0,
    feeRekapTiers,
  } = input;

  const isJapan = countryCode === "JP";
  const isKorea = countryCode === "KR";
  const isIndonesia = countryCode === "INA";
  const effectiveRateSeller =
    rateSeller && rateSeller > 0 ? rateSeller : kursRate;

  // Pcs = konstan 1 per row
  const totalQty = orderRows.reduce((sum, r) => sum + (Number(r.qty) || 1), 0);
  const uniqueBuyers = new Set(
    orderRows.map((r) => r.buyerId).filter((id) => Boolean(id && id.trim())),
  ).size;

  // 1. Total Harga Asli Valas (KR: input Won/10.000; INA: IDR)
  const totalHargaAsliValas = orderRows.reduce((sum, r) => {
    const qty = Number(r.qty) || 1;
    const harga = Number(r.hargaAsli) || 0;
    return sum + qty * harga;
  }, 0);

  // 2. Fee Rekap Tiered (berdasarkan total pcs dalam batch + tier dari Settings)
  const { fee: feeRekap, tierLabel } = calculateFeeRekap(
    totalQty,
    feeRekapTiers,
  );

  // 3. Konversi ke IDR & Overhead per negara
  let konversiIDR = 0;
  let shippingLuarNegeriIDR = 0;
  let feeWHProxyTotal = 0;
  let feeKeseluruhan = 0;
  let feeNyelemTotal = 0;
  let subtotalTfSeller = 0;
  let totalTagihanBuyer = 0;
  let selisihHarga = 0;
  let estimasiLabaBersih = 0;
  let sharedOverheadPerPc = 0;
  let overheadPerPc = 0;
  let totalPendapatanINA: number | undefined;

  const jpHargaJualTotal = orderRows.reduce(
    (sum, r) =>
      sum + (Number(r.qty) || 1) * (Number(r.hargaJualPerBuyer) || 0),
    0,
  );
  const allJpHargaJualFilled =
    orderRows.length > 0 &&
    orderRows.every((r) => (Number(r.hargaJualPerBuyer) || 0) > 0);
  const unfilledJpBuyersCount = orderRows.filter(
    (r) => !(Number(r.hargaJualPerBuyer) > 0),
  ).length;

  const defaultFeeNyelemVal = Number(feeNyelem) || 0;

  if (isIndonesia) {
    // INA: Tanpa kurs valas, tanpa shipping WH luar negeri, tanpa fee WH luar.
    konversiIDR = totalHargaAsliValas;
    shippingLuarNegeriIDR = 0;
    const feePackingSeller = Number(feeProxy) || 0;
    feeWHProxyTotal = feePackingSeller;
    const effectiveFeeGO = Number(feeGO) > 0 ? Number(feeGO) : totalQty * 2000;
    feeKeseluruhan = effectiveFeeGO + feeRekap + feePackingSeller;
    feeNyelemTotal = defaultFeeNyelemVal > 0 ? defaultFeeNyelemVal : feeRekap;

    // Harga dari Cust = SUM(harga_asli) + SUM(fee_go)
    totalPendapatanINA = totalHargaAsliValas + effectiveFeeGO;
    // Harga TF Seller = SUM(harga_asli) + harga_co_shopee_dari_seller + fee_packing_seller
    subtotalTfSeller =
      totalHargaAsliValas +
      (Number(hargaCOShopeeSeller) || 0) +
      feePackingSeller;
    totalTagihanBuyer = totalPendapatanINA;
    selisihHarga = totalPendapatanINA - subtotalTfSeller;
    estimasiLabaBersih = selisihHarga - feeNyelemTotal - feeRekap;

    sharedOverheadPerPc = totalQty > 0 ? effectiveFeeGO / totalQty : 0;
    overheadPerPc = sharedOverheadPerPc;
  } else if (isKorea) {
    // KR: Harga asli & shiploc dikalikan 10.000 sebelum dikalikan rate
    konversiIDR = totalHargaAsliValas * 10000 * kursRate;
    shippingLuarNegeriIDR = (Number(shippingWHForeign) || 0) * 10000 * kursRate;
    feeWHProxyTotal = (Number(feeWarehouse) || 0) + (Number(feeProxy) || 0);
    feeKeseluruhan = feeWHProxyTotal + (Number(feeGO) || 0) + feeRekap;

    // Mendukung fee nyelem editable per baris
    feeNyelemTotal = orderRows.reduce((sum, r) => {
      const rowFee =
        r.feeNyelem !== undefined && r.feeNyelem !== null
          ? Number(r.feeNyelem)
          : defaultFeeNyelemVal;
      return sum + (Number.isFinite(rowFee) ? rowFee : 0) * (Number(r.qty) || 1);
    }, 0);

    subtotalTfSeller =
      (totalHargaAsliValas + (Number(shippingWHForeign) || 0)) *
        10000 *
        effectiveRateSeller +
      feeWHProxyTotal;

    sharedOverheadPerPc =
      totalQty > 0 ? (shippingLuarNegeriIDR + feeKeseluruhan) / totalQty : 0;
    overheadPerPc = sharedOverheadPerPc + defaultFeeNyelemVal;

    totalTagihanBuyer =
      konversiIDR + shippingLuarNegeriIDR + feeKeseluruhan + feeNyelemTotal;
    selisihHarga = totalTagihanBuyer - subtotalTfSeller;
    estimasiLabaBersih = selisihHarga - feeNyelemTotal - feeRekap;
  } else if (isJapan) {
    // JP: Harga Total memakai rate_harian (kursRate), fee nyelem nominal total batch
    konversiIDR = totalHargaAsliValas * kursRate;
    shippingLuarNegeriIDR = (Number(shippingWHForeign) || 0) * kursRate;
    feeWHProxyTotal = (Number(feeWarehouse) || 0) + (Number(feeProxy) || 0);
    feeKeseluruhan = feeWHProxyTotal + (Number(feeGO) || 0) + feeRekap;
    feeNyelemTotal = defaultFeeNyelemVal; // Nominal total batch

    // Harga TF Seller memakai rate_seller
    subtotalTfSeller =
      (totalHargaAsliValas + (Number(shippingWHForeign) || 0)) *
        effectiveRateSeller +
      feeWHProxyTotal;

    // Harga Total JP (rate_harian) = konversiIDR + shippingLuarNegeriIDR + feeKeseluruhan + feeNyelemTotal
    const hargaTotalJpComputed =
      konversiIDR + shippingLuarNegeriIDR + feeKeseluruhan + feeNyelemTotal;

    sharedOverheadPerPc =
      totalQty > 0
        ? (shippingLuarNegeriIDR + feeKeseluruhan + feeNyelemTotal) / totalQty
        : 0;
    overheadPerPc = sharedOverheadPerPc;

    if (jpHargaJualTotal > 0) {
      totalTagihanBuyer = jpHargaJualTotal;
      selisihHarga = jpHargaJualTotal - subtotalTfSeller;
      estimasiLabaBersih = selisihHarga - feeNyelemTotal - feeRekap;
    } else {
      totalTagihanBuyer = hargaTotalJpComputed;
      selisihHarga = hargaTotalJpComputed - subtotalTfSeller;
      estimasiLabaBersih = selisihHarga - feeNyelemTotal - feeRekap;
    }
  } else {
    // CH & TH: Konversi standar + fee nyelem editable per baris
    konversiIDR = totalHargaAsliValas * kursRate;
    shippingLuarNegeriIDR = (Number(shippingWHForeign) || 0) * kursRate;
    feeWHProxyTotal = (Number(feeWarehouse) || 0) + (Number(feeProxy) || 0);
    feeKeseluruhan = feeWHProxyTotal + (Number(feeGO) || 0) + feeRekap;

    feeNyelemTotal = orderRows.reduce((sum, r) => {
      const rowFee =
        r.feeNyelem !== undefined && r.feeNyelem !== null
          ? Number(r.feeNyelem)
          : defaultFeeNyelemVal;
      return sum + (Number.isFinite(rowFee) ? rowFee : 0) * (Number(r.qty) || 1);
    }, 0);

    subtotalTfSeller =
      (totalHargaAsliValas + (Number(shippingWHForeign) || 0)) *
        effectiveRateSeller +
      feeWHProxyTotal;

    sharedOverheadPerPc =
      totalQty > 0 ? (shippingLuarNegeriIDR + feeKeseluruhan) / totalQty : 0;
    overheadPerPc = sharedOverheadPerPc + defaultFeeNyelemVal;

    totalTagihanBuyer =
      konversiIDR + shippingLuarNegeriIDR + feeKeseluruhan + feeNyelemTotal;
    selisihHarga = totalTagihanBuyer - subtotalTfSeller;
    estimasiLabaBersih = selisihHarga - feeNyelemTotal - feeRekap;
  }

  const totalModalBatch = konversiIDR + shippingLuarNegeriIDR + feeWHProxyTotal;

  // 4. Hitung harga bersih per row untuk tabel pesanan
  const computedRows: OrderRow[] = orderRows.map((row) => {
    let rowHargaBersih = 0;
    const rawHarga = Number(row.hargaAsli) || 0;
    const rowQty = Number(row.qty) || 1;
    const rowFeeNyelem =
      isJapan || isIndonesia
        ? 0
        : row.feeNyelem !== undefined && row.feeNyelem !== null
          ? Number(row.feeNyelem) || 0
          : defaultFeeNyelemVal;

    if (isIndonesia) {
      rowHargaBersih = rawHarga + sharedOverheadPerPc;
    } else if (isKorea) {
      rowHargaBersih =
        rawHarga * 10000 * kursRate + sharedOverheadPerPc + rowFeeNyelem;
    } else if (isJapan) {
      rowHargaBersih =
        row.hargaJualPerBuyer && row.hargaJualPerBuyer > 0
          ? row.hargaJualPerBuyer
          : rawHarga * kursRate + sharedOverheadPerPc;
    } else {
      // CH & TH
      rowHargaBersih = rawHarga * kursRate + sharedOverheadPerPc + rowFeeNyelem;
    }

    return {
      ...row,
      qty: rowQty,
      feeNyelem: rowFeeNyelem,
      hargaBersih: Math.round(rowHargaBersih),
    };
  });

  const summary: CalculationSummary = {
    totalQty,
    totalBuyer: uniqueBuyers,
    totalHargaAsliValas,
    konversiIDR,
    shippingLuarNegeriIDR,
    feeWHProxyTotal,
    feeGO: isIndonesia
      ? Number(feeGO) > 0
        ? Number(feeGO)
        : totalQty * 2000
      : feeGO,
    feeRekap,
    feeKeseluruhan,
    feeNyelemTotal,
    tierLabel,
    subtotalTfSeller,
    rateSeller: effectiveRateSeller,
    rateBuyer: kursRate,
    totalModalBatch,
    totalTagihanBuyer,
    selisihHarga,
    estimasiLabaBersih,
    isJapan,
    isKorea,
    isIndonesia,
    jpHargaJualTotal,
    allJpHargaJualFilled,
    unfilledJpBuyersCount,
    hargaCOShopeeSeller,
    totalPendapatanINA,
  };

  return { summary, overheadPerPc, computedRows };
}
