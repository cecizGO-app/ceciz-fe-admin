/**
 * Calculation Engine: Batch Internal Profit Calculation
 * Acuan: PRD Admin v1.6 §6.3, §6.6, §7.1, §12
 *
 * Rumus Resmi:
 * 1. Selisih Harga       = Total Harga Jual - Harga TF Seller
 * 2. Harga Tagihan ke WH = Tagihan PC dari WH (auto-call §6.3) + Tagihan Freebies (+ Harga CO Shopee utk KR/TH/JP)
 * 3. Selisih Tax         = Pemasukan Tax dari Buyer - Harga Tagihan ke WH
 * 4. Laba Kotor          = Selisih Harga + Selisih Tax
 * 5. Laba Bersih Final   = Laba Kotor - Fee Rekap - Fee Nyelem - Tagihan Freebies
 */

export interface BatchProfitInput {
  countryCode?: "CH" | "KR" | "TH" | "JP" | "INA";
  totalHargaJual: number;
  hargaTFSeller: number;
  pemasukanTax: number; // Total tagihan tax yang dibayar buyer untuk batch ini
  tagihanPC: number; // Auto-call dari modul Tagihan PC dari WH (wh_invoices)
  tagihanFreebies: number; // Tagihan Freebies dari WH (manual Owner)
  hargaCOShopee: number; // Harga CO Shopee tambahan (untuk KR/TH/JP)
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

export function calculateBatchProfit(input: BatchProfitInput): BatchProfitResult {
  const totalHargaJual = Number(input.totalHargaJual) || 0;
  const hargaTFSeller = Number(input.hargaTFSeller) || 0;
  const pemasukanTax = Number(input.pemasukanTax) || 0;
  const tagihanPC = Number(input.tagihanPC) || 0;
  const tagihanFreebies = Number(input.tagihanFreebies) || 0;
  const hargaCOShopee =
    input.countryCode === "CH" ? 0 : Number(input.hargaCOShopee) || 0;
  const feeNyelem = Number(input.feeNyelem) || 0;
  const feeRekap = Number(input.feeRekap) || 0;

  // 1. Selisih Harga
  const selisihHarga = totalHargaJual - hargaTFSeller;

  // 2. Harga Tagihan ke WH (CH: Tagihan PC + Freebies; KR/TH/JP: + Harga CO Shopee)
  const hargaTagihanWH = tagihanPC + tagihanFreebies + hargaCOShopee;

  // 3. Selisih Tax = Pemasukan Tax dari Buyer - Harga Tagihan ke WH
  const selisihTax = pemasukanTax - hargaTagihanWH;

  // 4. Laba Kotor = Selisih Harga + Selisih Tax
  const labaKotor = selisihHarga + selisihTax;

  // 5. Laba Bersih Final = Laba Kotor - Fee Rekap - Fee Nyelem - Tagihan Freebies (dikonfirmasi v1.6)
  const labaBersih = labaKotor - feeRekap - feeNyelem - tagihanFreebies;

  return {
    selisihHarga,
    hargaTagihanWH,
    selisihTax,
    labaKotor,
    labaBersih,
  };
}
