import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Save, UploadCloud, CheckCircle2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PaymentItem, PaymentMethod } from "@/types/verification";
import {
  uploadPaymentProofApi,
  getBatchesApi,
  getBatchByIdApi,
  getBatchFormOptionsApi,
  getAdminUsersApi,
  createManualPaymentApi,
  mapFrontendMethodToBackend,
  mapBackendPaymentToFrontend,
  lookupInvoiceApi,
  getPaymentsApi,
} from "@/services";

interface AddManualPaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableBatches?: string[];
  onAddPayment: (newItem: PaymentItem) => void;
}

interface BatchOptionItem {
  id: string;
  code: string;
  title: string;
  countryName?: string;
  items?: Array<{
    buyerId: string;
    buyerName?: string | null;
    hargaPerBuyer?: number | string | null;
    hargaJualPerBuyer?: number | string | null;
  }>;
}

interface BuyerOptionItem {
  id: string;
  name: string;
  username: string;
  lineGroup?: string | null;
  expectedAmount?: number;
}

function resolveBuyerInfo(
  id: string,
  rawName?: string | null,
  rawUsername?: string | null,
  lineGroup?: string | null,
  expectedAmount?: number,
): BuyerOptionItem {
  const cleanName = (rawName || "").trim() || id;
  const cleanUsername =
    (rawUsername || "").trim() ||
    `@${cleanName.toLowerCase().replace(/\s+/g, "_")}`;

  return {
    id,
    name: cleanName,
    username: cleanUsername.startsWith("@") ? cleanUsername : `@${cleanUsername}`,
    lineGroup,
    expectedAmount,
  };
}

export const AddManualPaymentModal: React.FC<AddManualPaymentModalProps> = ({
  open,
  onOpenChange,
  onAddPayment,
}) => {
  // Batch Options State
  const [batchesList, setBatchesList] = useState<BatchOptionItem[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>("");
  const [selectedBatchCode, setSelectedBatchCode] = useState<string>("");

  // Buyer Options State
  const [allRegisteredBuyers, setAllRegisteredBuyers] = useState<
    BuyerOptionItem[]
  >([]);
  const [selectedBuyerId, setSelectedBuyerId] = useState<string>("");
  const [selectedBuyerName, setSelectedBuyerName] = useState<string>("");
  const [isLoadingOptions, setIsLoadingOptions] = useState(false);

  // Payment Form Fields
  const [nominalStr, setNominalStr] = useState("");
  const [isPaidOff, setIsPaidOff] = useState(false);
  const [isCheckingInvoice, setIsCheckingInvoice] = useState(false);
  const [invoiceInfo, setInvoiceInfo] = useState<{
    totalAmount: number;
    totalPaid: number;
    remainingAmount: number;
    invoiceStatus?: string;
  } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("BCA");
  const [paymentDate, setPaymentDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split("T")[0];
  });
  const [status, setStatus] = useState<"PENDING" | "APPROVED">("APPROVED");
  const [keterangan, setKeterangan] = useState("");
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load Live Batches & Verified Buyers from Backend when modal opens
  useEffect(() => {
    if (!open) return;

    let isMounted = true;
    setIsLoadingOptions(true);
    setError(null);

    Promise.allSettled([getBatchesApi(), getBatchFormOptionsApi()])
      .then(async ([batchesRes, optsRes]) => {
        if (!isMounted) return;

        if (
          batchesRes.status === "fulfilled" &&
          Array.isArray(batchesRes.value)
        ) {
          const mapped: BatchOptionItem[] = batchesRes.value.map((b) => ({
            id: b.id,
            code: `${b.countryCode}-${String(b.batchNumber).padStart(3, "0")}`,
            title: b.title || `Batch ${b.countryCode}`,
            countryName: b.countryCode,
            items: b.items?.map((it) => ({
              buyerId: it.buyerId,
              buyerName: it.buyerName,
              hargaPerBuyer: it.hargaPerBuyer,
              hargaJualPerBuyer: it.hargaJualPerBuyer,
            })),
          }));
          setBatchesList(mapped);
          if (mapped[0]) {
            setSelectedBatchId(mapped[0].id);
            setSelectedBatchCode(mapped[0].code);
          } else {
            setSelectedBatchId("");
            setSelectedBatchCode("");
          }
        } else {
          setBatchesList([]);
          setError("Gagal memuat daftar batch dari server.");
        }

        let rawBuyers =
          optsRes.status === "fulfilled" && Array.isArray(optsRes.value?.buyers)
            ? optsRes.value.buyers
            : [];

        if (rawBuyers.length === 0) {
          try {
            rawBuyers = await getAdminUsersApi({ role: "BUYER" });
          } catch {
            // Biarkan kosong jika gagal
          }
        }

        if (!isMounted) return;

        const buyersMapped: BuyerOptionItem[] = rawBuyers.map((u) =>
          resolveBuyerInfo(
            u.id,
            u.dnLine?.trim() || u.name,
            u.idLine?.trim() || u.email,
            u.lineGroup,
          ),
        );
        setAllRegisteredBuyers(buyersMapped);
      })
      .finally(() => {
        if (isMounted) setIsLoadingOptions(false);
      });

    return () => {
      isMounted = false;
    };
  }, [open]);

  // Fetch detailed batch items when selectedBatchId changes to get item pricing
  useEffect(() => {
    if (!open || !selectedBatchId) return;

    let isMounted = true;
    getBatchByIdApi(selectedBatchId)
      .then((detail) => {
        if (!isMounted || !detail?.items) return;
        setBatchesList((prev) =>
          prev.map((b) => {
            if (b.id === selectedBatchId) {
              return {
                ...b,
                items: detail.items?.map((it) => ({
                  buyerId: it.buyerId,
                  buyerName:
                    it.buyerName ||
                    (it as unknown as { buyer?: { name?: string } }).buyer
                      ?.name ||
                    null,
                  hargaPerBuyer: it.hargaPerBuyer,
                  hargaJualPerBuyer: it.hargaJualPerBuyer,
                })),
              };
            }
            return b;
          }),
        );
      })
      .catch(() => {
        // Gunakan data batch yang sudah termuat
      });

    return () => {
      isMounted = false;
    };
  }, [open, selectedBatchId]);

  const currentBatch = useMemo(() => {
    return batchesList.find(
      (b) => b.id === selectedBatchId || b.code === selectedBatchCode,
    );
  }, [batchesList, selectedBatchId, selectedBatchCode]);

  // List of buyers relevant to the selected batch (sum item amounts per buyer)
  const availableBuyers: BuyerOptionItem[] = useMemo(() => {
    if (currentBatch?.items && currentBatch.items.length > 0) {
      const batchBuyersMap = new Map<string, BuyerOptionItem>();
      for (const item of currentBatch.items) {
        if (!item.buyerId) continue;
        const reg = allRegisteredBuyers.find((b) => b.id === item.buyerId);
        const itemAmount =
          Number(item.hargaJualPerBuyer || item.hargaPerBuyer) || 0;
        const existing = batchBuyersMap.get(item.buyerId);
        if (existing) {
          existing.expectedAmount = (existing.expectedAmount || 0) + itemAmount;
        } else {
          batchBuyersMap.set(
            item.buyerId,
            resolveBuyerInfo(
              item.buyerId,
              reg?.name || item.buyerName,
              reg?.username,
              reg?.lineGroup,
              itemAmount > 0 ? itemAmount : undefined,
            ),
          );
        }
      }
      if (batchBuyersMap.size > 0) {
        return Array.from(batchBuyersMap.values());
      }
    }

    return allRegisteredBuyers;
  }, [currentBatch, allRegisteredBuyers]);

  // Auto-fill nominal with backend invoice lookup & paid-off detection
  const autoFillNominal = useCallback(
    async (buyerId: string, fallbackAmount?: number, buyerName?: string) => {
      setIsCheckingInvoice(true);
      setError(null);

      const targetBatchId = selectedBatchId;
      const targetBatchCode = selectedBatchCode;

      if (buyerId && (targetBatchId || targetBatchCode)) {
        try {
          const batchIdentifier = targetBatchId || targetBatchCode;
          let inv = await lookupInvoiceApi(buyerId, batchIdentifier);
          if (!inv && buyerName && buyerName !== buyerId) {
            inv = await lookupInvoiceApi(buyerName, batchIdentifier);
          }

          if (inv) {
            setInvoiceInfo({
              totalAmount: inv.totalAmount,
              totalPaid: inv.totalPaid,
              remainingAmount: inv.remainingAmount,
              invoiceStatus: inv.invoiceStatus,
            });

            if (inv.remainingAmount === 0 || inv.invoiceStatus === "PAID") {
              setIsPaidOff(true);
              setNominalStr("0");
              setIsCheckingInvoice(false);
              return;
            }

            if (inv.remainingAmount > 0) {
              setIsPaidOff(false);
              setNominalStr(inv.remainingAmount.toLocaleString("id-ID"));
              setIsCheckingInvoice(false);
              return;
            }
          }
        } catch (err) {
          console.warn("Invoice lookup warning:", err);
        }

        // Secondary check via payments list
        try {
          const paymentsRes = await getPaymentsApi({
            batchId: targetBatchId || undefined,
          });
          if (paymentsRes?.data && Array.isArray(paymentsRes.data)) {
            const lowerTargetId = buyerId.toLowerCase();
            const lowerTargetName = (buyerName || selectedBuyerName || "")
              .toLowerCase()
              .trim();

            const approvedPayments = paymentsRes.data.filter((p) => {
              if (p.verificationStatus !== "APPROVED") return false;
              const pBuyerId = (p.buyerId || p.buyer?.id || "").toLowerCase();
              const pBuyerName = (p.buyer?.name || "").toLowerCase().trim();
              const pBatchCode = (
                p.batch?.code ||
                p.batchCode ||
                ""
              ).toUpperCase();
              const currBatchCode = (targetBatchCode || "").toUpperCase();
              const pBatchId =
                p.batch?.id || p.invoice?.batchId || p.invoice?.batch?.id;
              const isBatchMatch =
                !currBatchCode ||
                pBatchCode === currBatchCode ||
                (targetBatchId ? pBatchId === targetBatchId : false);
              const isBuyerMatch =
                pBuyerId === lowerTargetId ||
                (lowerTargetName !== "" && pBuyerName === lowerTargetName);
              return isBatchMatch && isBuyerMatch;
            });

            if (approvedPayments.length > 0 && fallbackAmount) {
              const totalPaid = approvedPayments.reduce(
                (sum, p) => sum + Number(p.amount || 0),
                0,
              );
              const remaining = Math.max(fallbackAmount - totalPaid, 0);

              setInvoiceInfo({
                totalAmount: fallbackAmount,
                totalPaid,
                remainingAmount: remaining,
                invoiceStatus: remaining === 0 ? "PAID" : "UNPAID",
              });

              if (remaining === 0) {
                setIsPaidOff(true);
                setNominalStr("0");
              } else {
                setIsPaidOff(false);
                setNominalStr(remaining.toLocaleString("id-ID"));
              }
              setIsCheckingInvoice(false);
              return;
            }
          }
        } catch (checkErr) {
          console.warn("Secondary payment check error:", checkErr);
        }
      }

      setIsPaidOff(false);
      setInvoiceInfo(null);
      setNominalStr(
        fallbackAmount && fallbackAmount > 0
          ? Math.round(fallbackAmount).toLocaleString("id-ID")
          : "",
      );
      setIsCheckingInvoice(false);
    },
    [selectedBatchId, selectedBatchCode, selectedBuyerName],
  );

  // Auto-select buyer when batch / buyers list changes
  useEffect(() => {
    if (availableBuyers.length > 0) {
      const match = availableBuyers.find((b) => b.id === selectedBuyerId);
      if (!match) {
        const first = availableBuyers[0];
        setSelectedBuyerId(first.id);
        setSelectedBuyerName(first.name);
        autoFillNominal(first.id, first.expectedAmount, first.name);
      } else {
        autoFillNominal(match.id, match.expectedAmount, match.name);
      }
    } else {
      setSelectedBuyerId("");
      setSelectedBuyerName("");
      setNominalStr("");
      setIsPaidOff(false);
      setInvoiceInfo(null);
    }
  }, [availableBuyers, selectedBatchId, selectedBuyerId, autoFillNominal]);

  const handleSelectBatch = (batchIdOrCode: string) => {
    const target = batchesList.find(
      (b) => b.id === batchIdOrCode || b.code === batchIdOrCode,
    );
    if (target) {
      setSelectedBatchId(target.id);
      setSelectedBatchCode(target.code);
    }
  };

  const handleSelectBuyer = (buyerId: string) => {
    const target =
      availableBuyers.find((b) => b.id === buyerId) ||
      allRegisteredBuyers.find((b) => b.id === buyerId);
    if (target) {
      setSelectedBuyerId(target.id);
      setSelectedBuyerName(target.name);
      if (error) setError(null);
      autoFillNominal(target.id, target.expectedAmount, target.name);
    }
  };

  const resetForm = () => {
    setNominalStr("");
    setIsPaidOff(false);
    setIsCheckingInvoice(false);
    setInvoiceInfo(null);
    setKeterangan("");
    setSelectedFileName(null);
    setSelectedFile(null);
    setError(null);
  };

  const handleClose = () => {
    resetForm();
    onOpenChange(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFileName(file.name);
      setSelectedFile(file);
      if (error) setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedBatchId) {
      setError("Silakan pilih batch terlebih dahulu.");
      return;
    }

    if (!selectedBuyerId || !selectedBuyerName.trim()) {
      setError("Silakan pilih akun buyer terverifikasi.");
      return;
    }

    const nominal = parseInt(nominalStr.replace(/\D/g, ""), 10);
    if (isPaidOff && (!nominal || nominal <= 0)) {
      setError(
        "Tagihan buyer di batch ini sudah LUNAS (Sisa Rp 0). Tidak perlu menambah pembayaran lagi.",
      );
      return;
    }
    if (!nominal || nominal <= 0) {
      setError("Nominal pembayaran harus lebih dari 0.");
      return;
    }

    setIsUploading(true);
    setError(null);

    let uploadedUrl = "";
    if (selectedFile) {
      try {
        const uploadRes = await uploadPaymentProofApi(selectedFile);
        uploadedUrl = uploadRes.url;
      } catch (uploadErr) {
        setIsUploading(false);
        setError(
          uploadErr instanceof Error
            ? `Gagal mengunggah bukti bayar: ${uploadErr.message}`
            : "Gagal mengunggah bukti bayar ke server. Silakan coba lagi.",
        );
        return;
      }
    }

    const adminNotes = `[Input Admin] ${
      keterangan.trim() || `Pembayaran manual batch ${selectedBatchCode}`
    }`;
    const backendMethod = mapFrontendMethodToBackend(paymentMethod);

    try {
      const created = await createManualPaymentApi({
        batchCode: selectedBatchCode,
        batchId: selectedBatchId,
        buyerId: selectedBuyerId,
        buyerName: selectedBuyerName.trim(),
        amount: nominal,
        paymentMethod: backendMethod,
        paymentDate,
        paymentProofUrl: uploadedUrl,
        notes: adminNotes,
        status,
        verificationStatus: status,
      });

      const mapped = mapBackendPaymentToFrontend(created);
      onAddPayment(mapped);
      handleClose();
    } catch (apiErr) {
      setError(
        apiErr instanceof Error
          ? `Gagal menyimpan ke server: ${apiErr.message}`
          : "Gagal menyimpan pembayaran manual ke server.",
      );
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg p-6 rounded-[24px] border border-[#FBCFE8]/60 bg-white shadow-2xl">
        {/* Header */}
        <div>
          <DialogTitle className="text-[18px] font-bold text-[#18181B] tracking-tight">
            Tambah Pembayaran Manual
          </DialogTitle>
          <DialogDescription className="text-xs text-[#71717A] mt-0.5">
            Pilih Batch dan Buyer terverifikasi untuk mencatat pelunasan manual
          </DialogDescription>
        </div>

        {error && (
          <div className="mt-2 p-2.5 rounded-[12px] bg-rose-50 border border-rose-200 text-xs font-medium text-rose-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {/* Row 1: Dropdown Batch & Dropdown Buyer */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-bold text-[#18181B] block mb-1">
                Pilih Batch <span className="text-[#EC4899]">*</span>
              </label>
              <Select
                value={selectedBatchId}
                onValueChange={handleSelectBatch}
                disabled={isLoadingOptions || batchesList.length === 0}
              >
                <SelectTrigger className="h-10 text-xs font-semibold text-[#18181B] rounded-[12px] border-[#FCE7F3] cursor-pointer">
                  <SelectValue
                    placeholder={
                      isLoadingOptions
                        ? "Memuat batch..."
                        : "Pilih Batch..."
                    }
                  />
                </SelectTrigger>
                <SelectContent className="rounded-[12px] border-[#FCE7F3] max-h-56">
                  {batchesList.map((batch) => (
                    <SelectItem
                      key={batch.id}
                      value={batch.id}
                      className="text-xs font-semibold text-[#18181B] cursor-pointer"
                    >
                      {batch.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-xs font-bold text-[#18181B] block mb-1">
                Pilih Buyer <span className="text-[#EC4899]">*</span>
              </label>
              <Select
                value={selectedBuyerId}
                onValueChange={handleSelectBuyer}
                disabled={isLoadingOptions || availableBuyers.length === 0}
              >
                <SelectTrigger className="h-10 text-xs font-medium rounded-[12px] border-[#FCE7F3] cursor-pointer">
                  <SelectValue
                    placeholder={
                      isLoadingOptions
                        ? "Memuat buyer..."
                        : "Pilih Buyer..."
                    }
                  />
                </SelectTrigger>
                <SelectContent className="rounded-[12px] border-[#FCE7F3] max-h-56">
                  {availableBuyers.map((buyer) => (
                    <SelectItem
                      key={buyer.id}
                      value={buyer.id}
                      className="text-xs cursor-pointer"
                    >
                      <span className="font-semibold text-[#18181B]">
                        {buyer.name}
                      </span>
                      <span className="text-[#A1A1AA] text-[11px] ml-1.5">
                        {buyer.username}
                        {buyer.lineGroup
                          ? ` · ${buyer.lineGroup.replace("_", " ")}`
                          : ""}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Row 2: Nominal (Auto-filled) & Metode Pembayaran */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-[#18181B]">
                  Nominal (Rp) <span className="text-[#EC4899]">*</span>
                </label>
                {isCheckingInvoice ? (
                  <span className="text-[10px] text-[#EC4899] animate-pulse font-medium">
                    Mengecek invoice...
                  </span>
                ) : isPaidOff ? (
                  <span className="text-[10px] text-emerald-600 font-bold">
                    Lunas (Rp 0)
                  </span>
                ) : (
                  <span className="text-[10px] text-[#EC4899] font-medium">
                    Auto-fill / edit
                  </span>
                )}
              </div>
              <Input
                value={nominalStr}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, "");
                  setNominalStr(
                    val ? parseInt(val, 10).toLocaleString("id-ID") : "",
                  );
                  if (error) setError(null);
                }}
                placeholder="Rp 0"
                className={`h-10 text-xs font-bold tabular-nums rounded-[12px] focus-visible:ring-[#EC4899] ${
                  isPaidOff
                    ? "text-emerald-700 bg-emerald-50/40 border-emerald-300"
                    : "text-[#18181B] border-[#FCE7F3]"
                }`}
              />

              {isPaidOff && (
                <div className="mt-2 p-2.5 rounded-[10px] bg-emerald-50/90 border border-emerald-200 flex items-start gap-2 animate-in fade-in duration-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-snug">
                    <div className="font-bold text-emerald-900">
                      Tagihan buyer di batch ini sudah LUNAS (Sisa Rp 0)
                    </div>
                    <div className="text-emerald-700 mt-0.5 tabular-nums">
                      {invoiceInfo?.totalPaid
                        ? `Total pembayaran tercatat: Rp ${invoiceInfo.totalPaid.toLocaleString("id-ID")}`
                        : "Seluruh tagihan pesanan buyer telah disetujui."}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-bold text-[#18181B] block mb-1">
                Metode Pembayaran
              </label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}
              >
                <SelectTrigger className="h-10 text-xs rounded-[12px] border-[#FCE7F3] cursor-pointer">
                  <SelectValue placeholder="Pilih Metode" />
                </SelectTrigger>
                <SelectContent className="rounded-[12px] border-[#FCE7F3]">
                  <SelectItem value="BCA" className="text-xs">
                    BCA
                  </SelectItem>
                  <SelectItem value="QRIS" className="text-xs">
                    QRIS
                  </SelectItem>
                  <SelectItem value="SeaBank" className="text-xs">
                    SeaBank
                  </SelectItem>
                  <SelectItem value="ShopeePay" className="text-xs">
                    ShopeePay
                  </SelectItem>
                  <SelectItem value="Tunai / Cash" className="text-xs">
                    Tunai / Cash
                  </SelectItem>
                  <SelectItem value="Lainnya" className="text-xs">
                    Lainnya
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Row 3: Tanggal Pembayaran & Upload Bukti (Opsional) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-bold text-[#18181B] block mb-1">
                Tanggal Pembayaran
              </label>
              <Input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="h-10 text-xs rounded-[12px] border-[#FCE7F3] focus-visible:ring-[#EC4899]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[#18181B] block mb-1">
                Bukti Pembayaran{" "}
                <span className="text-[#A1A1AA] font-normal">(opsional)</span>
              </label>
              <label className="h-10 px-3 rounded-[12px] border border-[#FCE7F3] bg-white hover:bg-[#FFF5FA] flex items-center justify-between cursor-pointer transition-colors text-xs text-[#71717A]">
                <span className="truncate max-w-[150px]">
                  {selectedFileName || "Pilih file struk..."}
                </span>
                <UploadCloud className="w-4 h-4 text-[#EC4899] shrink-0" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Status Awal Transaksi */}
          <div>
            <label className="text-xs font-bold text-[#18181B] block mb-1">
              Status Awal
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStatus("APPROVED")}
                className={`py-2 px-3 rounded-[10px] text-xs font-medium border text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  status === "APPROVED"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-300 shadow-xs font-bold"
                    : "bg-white text-[#71717A] border-zinc-200 hover:bg-zinc-50"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Langsung Disetujui
              </button>
              <button
                type="button"
                onClick={() => setStatus("PENDING")}
                className={`py-2 px-3 rounded-[10px] text-xs font-medium border text-center transition-all cursor-pointer ${
                  status === "PENDING"
                    ? "bg-amber-50 text-amber-700 border-amber-300 shadow-xs font-bold"
                    : "bg-white text-[#71717A] border-zinc-200 hover:bg-zinc-50"
                }`}
              >
                Menunggu Verifikasi
              </button>
            </div>
          </div>

          {/* Catatan / Keterangan */}
          <div>
            <label className="text-xs font-bold text-[#18181B] block mb-1">
              Keterangan
            </label>
            <Textarea
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Catatan pelunasan (contoh: Pelunasan 2 pcs PC via transfer BCA, konfirmasi via chat LINE)..."
              rows={2}
              className="text-xs rounded-[12px] border-[#FCE7F3] focus-visible:ring-[#EC4899] resize-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isUploading}
              className="h-10 px-4 text-xs font-semibold rounded-[12px] border-zinc-200 hover:bg-zinc-100 text-[#71717A] cursor-pointer"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isUploading || isLoadingOptions}
              className="h-10 px-5 text-xs font-bold rounded-[12px] bg-[#EC4899] hover:bg-[#DB2777] text-white shadow-md shadow-[#EC4899]/20 cursor-pointer flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              {isUploading ? "Menyimpan..." : "Simpan Pembayaran"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
