/**
 * Calculation Engine: Batch Internal Profit Calculation
 *
 * Rumus Resmi:
 * 1. Selisih Harga          = Total Harga Jual - Harga TF Seller
 * 2. Harga Tagihan ke WH:
 *    - CH                   = Tagihan PC dari WH + Tagihan Freebies
 *    - TH / KR / JP         = Tagihan PC dari WH + Tagihan Freebies + Harga CO Shopee
 * 3. Selisih Tax:
 *    - CH                   = Pemasukan Tax - (Harga Tagihan ke WH + Harga CO Shopee)
 *    - TH / KR / JP         = Pemasukan Tax - Harga Tagihan ke WH
 * 4. Laba Kotor             = Selisih Harga + Selisih Tax
 * 5. Laba Bersih Final      = Laba Kotor - Fee Rekap - Fee Nyelem - Tagihan Freebies
 */

export interface BatchProfitInput {
  countryCode?: "CH" | "KR" | "TH" | "JP" | "INA";
  totalHargaJual: number;
  hargaTFSeller: number;
  pemasukanTax: number; // Total tagihan tax yang dibayar buyer untuk batch ini
  tagihanPC: number; // Auto-call dari modul Tagihan PC dari WH (wh_invoices)
  tagihanFreebies: number; // Tagihan Freebies dari WH (manual Owner)
  hargaCOShopee: number; // Harga CO Shopee tambahan
  feeNyelem: number;
  feeRekap: number;
}

export interface BatchProfitResult {
  selisihHarga: number;
  hargaTagihanWH: number;
  selisihTax: number;
  labaKotor: number;
  labaBersih: number;
}

export function calculateBatchProfit(
  input: BatchProfitInput,
): BatchProfitResult {
  const totalHargaJual = Number(input.totalHargaJual) || 0;
  const hargaTFSeller = Number(input.hargaTFSeller) || 0;
  const pemasukanTax = Number(input.pemasukanTax) || 0;
  const tagihanPC = Number(input.tagihanPC) || 0;
  const tagihanFreebies = Number(input.tagihanFreebies) || 0;
  const rawCoShopee = Number(input.hargaCOShopee) || 0;
  const feeNyelem = Number(input.feeNyelem) || 0;
  const feeRekap = Number(input.feeRekap) || 0;

  const isChina = input.countryCode === "CH";

  // 1. Selisih Harga
  const selisihHarga = totalHargaJual - hargaTFSeller;

  // 2. Harga Tagihan ke WH
  // CH: Tagihan PC + Freebies; KR/TH/JP: Tagihan PC + Freebies + Harga CO Shopee
  const hargaTagihanWH = isChina
    ? tagihanPC + tagihanFreebies
    : tagihanPC + tagihanFreebies + rawCoShopee;

  // 3. Selisih Tax
  // CH: Pemasukan Tax - (Tagihan ke WH + CO Shopee); KR/TH/JP: Pemasukan Tax - Tagihan ke WH
  const selisihTax = isChina
    ? pemasukanTax - (hargaTagihanWH + rawCoShopee)
    : pemasukanTax - hargaTagihanWH;

  // 4. Laba Kotor = Selisih Harga + Selisih Tax
  const labaKotor = selisihHarga + selisihTax;

  // 5. Laba Bersih Final = Laba Kotor - Fee Rekap - Fee Nyelem - Tagihan Freebies
  const labaBersih = labaKotor - feeRekap - feeNyelem - tagihanFreebies;

  return {
    selisihHarga,
    hargaTagihanWH,
    selisihTax,
    labaKotor,
    labaBersih,
  };
}
