/**
 * Calculation Engine: Batch Internal Profit Calculation
 * Acuan: PRD Admin v1.5 §6.6, §7.1 & detailing-logic (1).pdf hal. 4 & 9
 *
 * Rumus Bersih (bebas double-counting Tagihan Freebies):
 * 1. Selisih Harga      = Total Harga Jual - Harga TF Seller
 * 2. Total Biaya WH/Tax = Tagihan PC + Tagihan Freebies + Harga CO Shopee
 * 3. Selisih Tax        = Pemasukan Tax dari Buyer - Total Biaya WH/Tax
 * 4. Laba Kotor         = Selisih Harga + Selisih Tax
 * 5. Laba Bersih Final  = Laba Kotor - Fee Nyelem - Fee Rekap
 */

export interface BatchProfitInput {
  totalHargaJual: number;
  hargaTFSeller: number;
  pemasukanTax: number; // Total tagihan tax yang dibayar buyer untuk batch ini
  tagihanPC: number; // Tagihan PC dari WH (manual atau dari WhInvoice multi-batch)
  tagihanFreebies: number; // Tagihan Freebies dari WH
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

export function calculateBatchProfit(input: BatchProfitInput): BatchProfitResult {
  const totalHargaJual = Number(input.totalHargaJual) || 0;
  const hargaTFSeller = Number(input.hargaTFSeller) || 0;
  const pemasukanTax = Number(input.pemasukanTax) || 0;
  const tagihanPC = Number(input.tagihanPC) || 0;
  const tagihanFreebies = Number(input.tagihanFreebies) || 0;
  const hargaCOShopee = Number(input.hargaCOShopee) || 0;
  const feeNyelem = Number(input.feeNyelem) || 0;
  const feeRekap = Number(input.feeRekap) || 0;

  // 1. Selisih Harga
  const selisihHarga = totalHargaJual - hargaTFSeller;

  // 2. Harga Tagihan ke WH + CO Shopee (biaya tax & kargo WH)
  const hargaTagihanWH = tagihanPC + tagihanFreebies + hargaCOShopee;

  // 3. Selisih Tax = Pemasukan Tax dari Buyer - Total Biaya Tax/WH
  const selisihTax = pemasukanTax - hargaTagihanWH;

  // 4. Laba Kotor = Selisih Harga + Selisih Tax
  const labaKotor = selisihHarga + selisihTax;

  // 5. Laba Bersih Final = Laba Kotor - Fee Nyelem - Fee Rekap
  // (Tagihan Freebies sudah terpotong 1x pada Selisih Tax agar tidak double-subtract)
  const labaBersih = labaKotor - feeNyelem - feeRekap;

  return {
    selisihHarga,
    hargaTagihanWH,
    selisihTax,
    labaKotor,
    labaBersih,
  };
}
