import React, { useState, useEffect } from "react";
import { ArrowRightLeft, Info, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getBatchByIdApi,
  getAdminUsersApi,
  reassignBatchSlotApi,
  type BackendBatch,
  type BackendUserOption,
} from "@/services/batch.service";

interface OperSlotModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batchId: string;
  batchNumber: string;
  filterBuyerId?: string;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

export const OperSlotModal: React.FC<OperSlotModalProps> = ({
  open,
  onOpenChange,
  batchId,
  batchNumber,
  filterBuyerId,
  onSuccess,
  onError,
}) => {
  const [batchDetail, setBatchDetail] = useState<BackendBatch | null>(null);
  const [buyers, setBuyers] = useState<BackendUserOption[]>([]);
  const [selectedItemId, setSelectedItemId] = useState("");
  const [newBuyerId, setNewBuyerId] = useState("");
  const [reason, setReason] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !batchId) return;
    let active = true;
    setIsLoading(true);
    setSelectedItemId("");
    setNewBuyerId("");
    setReason("");

    Promise.all([
      getBatchByIdApi(batchId),
      getAdminUsersApi({ role: "BUYER" }),
    ])
      .then(([detail, userList]) => {
        if (!active) return;
        setBatchDetail(detail);
        setBuyers(userList);
        if (detail.items && detail.items.length > 0) {
          const buyerOwned = filterBuyerId
            ? detail.items.find((it) => it.buyerId === filterBuyerId)
            : undefined;
          setSelectedItemId(buyerOwned?.id ?? detail.items[0].id);
        }
      })
      .catch((err) => {
        if (active) {
          onError(
            err instanceof Error ? err.message : "Gagal memuat item batch untuk oper slot.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, batchId, filterBuyerId, onError]);

  const selectedItem = batchDetail?.items?.find((i) => i.id === selectedItemId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemId || !newBuyerId) return;
    setIsSubmitting(true);
    try {
      const targetBuyer = buyers.find((b) => b.id === newBuyerId);
      await reassignBatchSlotApi(batchId, {
        batchItemId: selectedItemId,
        newBuyerId,
        reason: reason.trim() || undefined,
      });
      onSuccess(
        `Oper Slot berhasil! Item "${selectedItem?.description || "Barang"}" di ${batchNumber} dipindahkan ke ${targetBuyer?.dnLine || targetBuyer?.name || "Buyer Baru"} (tercatat di AuditLog).`,
      );
      onOpenChange(false);
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Gagal melakukan Oper Slot.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-[20px] border-[#FBCFE8]">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-[#18181B] flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-[#EC4899]" />
            <span>Oper Slot &middot; {batchNumber}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-[#71717A]">
            Pindahkan kepemilikan item dari buyer lama ke buyer baru.
          </DialogDescription>
        </DialogHeader>

        <div className="p-3 rounded-[12px] bg-[#FFF5FA] border border-[#FBCFE8]/80 text-[11px] text-[#71717A] flex items-start gap-2">
          <Info className="w-4 h-4 text-[#EC4899] shrink-0 mt-0.5" />
          <p>
            Oper Slot{" "}
            <strong className="text-[#18181B]">tidak mengirim notifikasi</strong>{" "}
            dan tidak menerbitkan tagihan baru, namun tetap tercatat di{" "}
            <strong>Audit Log</strong>.
          </p>
        </div>

        {isLoading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#71717A]">
            <Loader2 className="w-4 h-4 animate-spin text-[#EC4899]" />
            <span>Memuat item batch &amp; daftar buyer...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#18181B]">
                Pilih Item yang Di-Oper Slot *
              </Label>
              <Select value={selectedItemId} onValueChange={setSelectedItemId}>
                <SelectTrigger className="h-10 rounded-[10px] border-[#FBCFE8] text-xs">
                  <SelectValue placeholder="Pilih item dalam batch..." />
                </SelectTrigger>
                <SelectContent>
                  {(batchDetail?.items || []).map((it) => (
                    <SelectItem key={it.id} value={it.id} className="text-xs">
                      {it.description} · Pemilik saat ini: {it.buyerName || it.buyerId}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#18181B]">
                Pindahkan ke Buyer Baru (Member Terverifikasi) *
              </Label>
              <Select value={newBuyerId} onValueChange={setNewBuyerId}>
                <SelectTrigger className="h-10 rounded-[10px] border-[#FBCFE8] text-xs">
                  <SelectValue placeholder="Pilih buyer penerima slot..." />
                </SelectTrigger>
                <SelectContent>
                  {buyers
                    .filter((b) => b.id !== selectedItem?.buyerId)
                    .map((b) => {
                      const dn = b.dnLine || b.name || b.email || b.id;
                      const idL = b.idLine ? ` (@${b.idLine.replace(/^@/, "")})` : "";
                      const grp = b.lineGroup ? ` · ${b.lineGroup.replace("_", " ")}` : "";
                      return (
                        <SelectItem key={b.id} value={b.id} className="text-xs">
                          {dn}
                          {idL}
                          {grp}
                        </SelectItem>
                      );
                    })}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#18181B]">
                Catatan Oper Slot (Opsional)
              </Label>
              <Textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: os dari kak faraa di komen notes LINE"
                className="rounded-[10px] border-[#FBCFE8] text-xs resize-none"
              />
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="h-9 rounded-[10px] text-xs border-[#FBCFE8]"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={!selectedItemId || !newBuyerId || isSubmitting}
                className="h-9 rounded-[10px] bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>{isSubmitting ? "Memproses..." : "Konfirmasi Oper Slot"}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
