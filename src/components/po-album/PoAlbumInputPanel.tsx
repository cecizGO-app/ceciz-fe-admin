import React, { useState, useEffect } from "react";
import { Plus, X, Check, Trash2, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getAdminUsersApi, type BackendUserOption } from "@/services/batch.service";
import type {
  PoAlbumOrder,
  PoAlbumDraft,
  PaymentMethodType,
} from "@/types/po-album";

interface PoAlbumInputPanelProps {
  onClose: () => void;
  onSave: (rows: Omit<PoAlbumOrder, "id">[]) => Promise<void> | void;
}

const METHODS: PaymentMethodType[] = ["BCA", "QRIS", "SeaBank", "ShopeePay"];

let draftKeyCounter = 1;
const blankDraft = (): PoAlbumDraft => ({
  key: draftKeyCounter++,
  member: "",
  qty: "1",
  price: "",
  buyerId: "",
  buyer: "",
  dp: "",
  dpMethod: "BCA",
  dpDone: false,
  fp: "",
  fpMethod: "BCA",
  fpDone: false,
  note: "",
});

const money = (v: string) => v.replace(/\D/g, "");
const fmtMoney = (v: string) => (v ? Number(v).toLocaleString("id-ID") : "");
const rp = (n: number) => "Rp " + n.toLocaleString("id-ID");

export const PoAlbumInputPanel: React.FC<PoAlbumInputPanelProps> = ({
  onClose,
  onSave,
}) => {
  const [batch, setBatch] = useState("");
  const [album, setAlbum] = useState("");
  const [registeredBuyers, setRegisteredBuyers] = useState<BackendUserOption[]>([]);
  const [rows, setRows] = useState<PoAlbumDraft[]>([
    blankDraft(),
    blankDraft(),
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    getAdminUsersApi({ role: "BUYER" })
      .then((users) => {
        if (Array.isArray(users) && users.length > 0) {
          setRegisteredBuyers(users);
        }
      })
      .catch(() => {});
  }, []);

  const setRow = (k: number, patch: Partial<PoAlbumDraft>) =>
    setRows((rs) => rs.map((r) => (r.key === k ? { ...r, ...patch } : r)));

  const valid = rows.filter((r) => r.buyer.trim() && Number(r.dp) > 0);
  const ok = Boolean(batch.trim() && album.trim() && valid.length > 0);

  const handleSave = async () => {
    if (!ok || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onSave(
        valid.map((r) => {
          const qtyVal = Math.max(1, Number(r.qty) || 1);
          const dpVal = Number(r.dp) || 0;
          const fpVal = Number(r.fp || 0) || 0;
          const unitPrice =
            Number(r.price || 0) > 0
              ? Number(r.price)
              : Math.round((dpVal + fpVal) / qtyVal);

          return {
            batch: batch.trim().toUpperCase(),
            buyerId: r.buyerId || undefined,
            buyer: r.buyer.trim(),
            buyerName: r.buyer.trim(),
            album: album.trim(),
            member: r.member.trim() || "All Member",
            qty: qtyVal,
            harga: unitPrice,
            dp: dpVal,
            dpDone: r.dpDone,
            dpMethod: r.dpMethod,
            fp: fpVal,
            fpDone: r.fpDone,
            fpMethod: r.fpMethod,
            trackingStatus: "PO",
            note: r.note.trim(),
          };
        }),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatBuyerOptionLabel = (u: BackendUserOption) => {
    const displayName = (u.dnLine || u.name || u.email || u.id).trim();
    const cleanIdLine = u.idLine?.replace(/^@/, "").trim();
    const isPhone =
      cleanIdLine &&
      /^(?:\+?62|0)?\d{8,15}$/.test(cleanIdLine.replace(/[\s\-()]/g, ""));
    const handlePart = cleanIdLine && !isPhone ? ` (@${cleanIdLine})` : "";
    const groupPart = u.lineGroup ? ` · ${u.lineGroup.replace("_", " ")}` : "";
    return `${displayName}${handlePart}${groupPart}`;
  };

  const getBuyerStoredName = (u: BackendUserOption) =>
    (u.dnLine || u.name || u.idLine || u.email || u.id).trim();

  const headClass =
    "py-3 pr-2 text-left text-[11px] uppercase tracking-wider text-ink-2 font-bold whitespace-nowrap";

  return (
    <Card
      size="sm"
      className="p-0 rounded-panel bg-surface border border-border shadow-xs overflow-hidden"
    >
      <div className="flex items-start justify-between gap-3 border-b border-divider px-6 py-4 bg-subpanel/50">
        <div>
          <h2 className="text-[17px] font-bold text-[#18181B] tracking-tight">
            Input PO Album Baru
          </h2>
          <p className="mt-0.5 text-xs text-ink-2">
            Catat pesanan PO Album dengan jumlah, harga satuan, skema DP &amp; FP, serta metode bayar masing-masing. Status awal otomatis <strong>PO</strong>.
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Tutup panel"
          className="text-ink-2 hover:text-ink hover:bg-subpanel rounded-control cursor-pointer"
        >
          <X className="w-5 h-5" />
        </Button>
      </div>

      {/* Top Batch Metadata */}
      <div className="grid grid-cols-1 gap-3 px-6 pt-5 sm:grid-cols-2">
        <div>
          <label className="text-[11px] font-bold text-ink-2 tracking-wider uppercase block mb-1.5">
            Nomor Batch *
          </label>
          <Input
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
            placeholder="Contoh: KR-ALB-07"
            className="font-mono h-10 rounded-control border-border bg-surface text-xs font-semibold text-ink"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold text-ink-2 tracking-wider uppercase block mb-1.5">
            Item / Judul Album *
          </label>
          <Input
            value={album}
            onChange={(e) => setAlbum(e.target.value)}
            placeholder="Contoh: RIIZE Odyssey Photobook Ver."
            className="h-10 rounded-control border-border bg-surface text-xs font-semibold text-ink"
          />
        </div>
      </div>

      {/* Desktop Spreadsheet Table */}
      <div className="mx-6 mt-5 hidden overflow-x-auto rounded-control border border-border/80 lg:block">
        <table className="w-full min-w-[920px] table-fixed">
          <colgroup>
            <col className="w-[12%]" />
            <col className="w-[17%]" />
            <col className="w-[17%]" />
            <col className="w-[18%]" />
            <col className="w-[18%]" />
            <col className="w-[13%]" />
            <col className="w-[5%]" />
          </colgroup>
          <thead>
            <tr className="border-b border-divider bg-subpanel">
              <th className={`${headClass} pl-4`}>Fix Member</th>
              <th className={headClass}>Nama Buyer *</th>
              <th className={headClass}>Qty &amp; Harga Satuan</th>
              <th className={headClass}>Skema DP *</th>
              <th className={headClass}>Skema FP (Opsional)</th>
              <th className={headClass}>Catatan</th>
              <th className={`${headClass} pr-3`}>
                <span className="sr-only">Aksi</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const qtyNum = Math.max(1, Number(r.qty) || 1);
              const priceNum = Number(r.price) || 0;
              const autoTotal =
                priceNum > 0
                  ? priceNum * qtyNum
                  : (Number(r.dp) || 0) + (Number(r.fp) || 0);

              return (
                <tr
                  key={r.key}
                  className="border-b border-divider/70 last:border-b-0 hover:bg-subpanel/30 transition-colors align-top"
                >
                  {/* Fix Member */}
                  <td className="py-3 pl-4 pr-2">
                    <Input
                      value={r.member}
                      onChange={(e) => setRow(r.key, { member: e.target.value })}
                      placeholder="Shotaro"
                      className="h-9 rounded-[8px] border-border/70 bg-surface text-xs text-ink"
                    />
                  </td>

                  {/* Buyer */}
                  <td className="py-3 pr-2">
                    {registeredBuyers.length > 0 ? (
                      <Select
                        value={r.buyerId || r.buyer}
                        onValueChange={(val) => {
                          const found = registeredBuyers.find((u) => u.id === val);
                          setRow(r.key, {
                            buyerId: found?.id || val,
                            buyer: found ? getBuyerStoredName(found) : val,
                          });
                        }}
                      >
                        <SelectTrigger className="h-9 rounded-[8px] border-[#FCE7F3] hover:border-[#FBCFE8] bg-white text-xs text-[#18181B]">
                          <SelectValue placeholder="Pilih Buyer" />
                        </SelectTrigger>
                        <SelectContent className="rounded-[12px] border-[#FBCFE8]">
                          {registeredBuyers.map((u) => (
                            <SelectItem key={u.id} value={u.id} className="text-xs">
                              {formatBuyerOptionLabel(u)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        value={r.buyer}
                        onChange={(e) => setRow(r.key, { buyer: e.target.value })}
                        placeholder="Nama Buyer (DN LINE)"
                        className="h-9 rounded-[8px] border-border/70 bg-surface text-xs text-ink"
                      />
                    )}
                  </td>

                  {/* Qty + Harga Satuan + Auto Total */}
                  <td className="py-3 pr-2 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Input
                        inputMode="numeric"
                        value={r.qty}
                        onChange={(e) =>
                          setRow(r.key, { qty: money(e.target.value) })
                        }
                        placeholder="1"
                        title="Jumlah (Qty)"
                        className="w-12 h-9 px-2 text-center rounded-[8px] border-border/70 bg-surface text-xs font-semibold text-ink tabular-nums shrink-0"
                      />
                      <Input
                        inputMode="numeric"
                        value={fmtMoney(r.price)}
                        onChange={(e) =>
                          setRow(r.key, { price: money(e.target.value) })
                        }
                        placeholder="305.000"
                        title="Harga Satuan"
                        className="h-9 rounded-[8px] border-border/70 bg-surface text-xs text-ink tabular-nums"
                      />
                    </div>
                    <p className="text-[11px] text-ink-2 tabular-nums">
                      Total:{" "}
                      <strong className="text-ink">
                        {autoTotal > 0 ? rp(autoTotal) : "-"}
                      </strong>
                    </p>
                  </td>

                  {/* DP: Nominal + Metode + Lunas */}
                  <td className="py-3 pr-2 space-y-1.5">
                    <Input
                      inputMode="numeric"
                      value={fmtMoney(r.dp)}
                      onChange={(e) =>
                        setRow(r.key, { dp: money(e.target.value) })
                      }
                      placeholder="Nominal DP"
                      className="h-9 rounded-[8px] border-border/70 bg-surface text-xs text-ink tabular-nums"
                    />
                    <div className="flex items-center gap-1.5">
                      <Select
                        value={r.dpMethod}
                        onValueChange={(val) =>
                          setRow(r.key, { dpMethod: val as PaymentMethodType })
                        }
                      >
                        <SelectTrigger className="h-8 rounded-[8px] border-[#FCE7F3] bg-white text-[11px] text-[#18181B]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-[12px] border-[#FBCFE8]">
                          {METHODS.map((m) => (
                            <SelectItem key={m} value={m} className="text-xs">
                              {m}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <label className="inline-flex items-center gap-1 text-[11px] font-medium text-ink cursor-pointer shrink-0">
                        <Checkbox
                          checked={r.dpDone}
                          onCheckedChange={(checked) =>
                            setRow(r.key, { dpDone: !!checked })
                          }
                          aria-label={`DP lunas baris ${i + 1}`}
                        />
                        <span>Lunas</span>
                      </label>
                    </div>
                  </td>

                  {/* FP: Nominal + Metode + Lunas */}
                  <td className="py-3 pr-2 space-y-1.5">
                    <Input
                      inputMode="numeric"
                      value={fmtMoney(r.fp)}
                      onChange={(e) =>
                        setRow(r.key, { fp: money(e.target.value) })
                      }
                      placeholder="Nominal FP"
                      className="h-9 rounded-[8px] border-border/70 bg-surface text-xs text-ink tabular-nums"
                    />
                    <div className="flex items-center gap-1.5">
                      <Select
                        value={r.fpMethod}
                        onValueChange={(val) =>
                          setRow(r.key, { fpMethod: val as PaymentMethodType })
                        }
                      >
                        <SelectTrigger className="h-8 rounded-[8px] border-[#FCE7F3] bg-white text-[11px] text-[#18181B]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-[12px] border-[#FBCFE8]">
                          {METHODS.map((m) => (
                            <SelectItem key={m} value={m} className="text-xs">
                              {m}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <label className="inline-flex items-center gap-1 text-[11px] font-medium text-ink cursor-pointer shrink-0">
                        <Checkbox
                          checked={r.fpDone}
                          onCheckedChange={(checked) =>
                            setRow(r.key, { fpDone: !!checked })
                          }
                          aria-label={`FP lunas baris ${i + 1}`}
                        />
                        <span>Lunas</span>
                      </label>
                    </div>
                  </td>

                  {/* Catatan */}
                  <td className="py-3 pr-2">
                    <Input
                      value={r.note}
                      onChange={(e) => setRow(r.key, { note: e.target.value })}
                      placeholder="titip sealed"
                      className="h-9 rounded-[8px] border-border/70 bg-surface text-xs text-ink"
                    />
                  </td>

                  {/* Hapus Baris */}
                  <td className="py-3 pr-3">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      disabled={rows.length === 1 || isSubmitting}
                      onClick={() =>
                        setRows((rs) => rs.filter((x) => x.key !== r.key))
                      }
                      className="w-8 h-8 rounded-[8px] text-ink-3 hover:bg-rose-50 hover:text-error cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Rows List */}
      <ul className="mt-5 flex flex-col gap-3 px-6 lg:hidden">
        {rows.map((r, i) => {
          const qtyNum = Math.max(1, Number(r.qty) || 1);
          const priceNum = Number(r.price) || 0;
          const autoTotal =
            priceNum > 0
              ? priceNum * qtyNum
              : (Number(r.dp) || 0) + (Number(r.fp) || 0);

          return (
            <li
              key={r.key}
              className="rounded-control border border-border bg-subpanel/40 p-3.5"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
                  Baris {i + 1} · Total: {autoTotal > 0 ? rp(autoTotal) : "-"}
                </span>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  disabled={rows.length === 1 || isSubmitting}
                  onClick={() =>
                    setRows((rs) => rs.filter((x) => x.key !== r.key))
                  }
                  className="w-7 h-7 text-ink-2 hover:text-error"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {registeredBuyers.length > 0 ? (
                  <div className="col-span-2">
                    <Select
                      value={r.buyerId || r.buyer}
                      onValueChange={(val) => {
                        const found = registeredBuyers.find((u) => u.id === val);
                        setRow(r.key, {
                          buyerId: found?.id || val,
                          buyer: found ? getBuyerStoredName(found) : val,
                        });
                      }}
                    >
                      <SelectTrigger className="h-9 rounded-[8px] border-[#FCE7F3] hover:border-[#FBCFE8] bg-white text-xs text-[#18181B]">
                        <SelectValue placeholder="Pilih Buyer" />
                      </SelectTrigger>
                      <SelectContent className="rounded-[12px] border-[#FBCFE8]">
                        {registeredBuyers.map((u) => (
                          <SelectItem key={u.id} value={u.id} className="text-xs">
                            {formatBuyerOptionLabel(u)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <Input
                    value={r.buyer}
                    onChange={(e) => setRow(r.key, { buyer: e.target.value })}
                    placeholder="Nama Buyer (DN LINE)"
                    className="col-span-2 h-9 text-xs"
                  />
                )}
                <Input
                  value={r.member}
                  onChange={(e) => setRow(r.key, { member: e.target.value })}
                  placeholder="Fix member"
                  className="h-9 text-xs"
                />
                <div className="flex items-center gap-1.5">
                  <Input
                    inputMode="numeric"
                    value={r.qty}
                    onChange={(e) => setRow(r.key, { qty: money(e.target.value) })}
                    placeholder="Qty"
                    className="w-14 h-9 text-center text-xs tabular-nums shrink-0"
                  />
                  <Input
                    inputMode="numeric"
                    value={fmtMoney(r.price)}
                    onChange={(e) =>
                      setRow(r.key, { price: money(e.target.value) })
                    }
                    placeholder="Harga satuan"
                    className="h-9 text-xs tabular-nums"
                  />
                </div>
                <Input
                  inputMode="numeric"
                  value={fmtMoney(r.dp)}
                  onChange={(e) => setRow(r.key, { dp: money(e.target.value) })}
                  placeholder="Nominal DP *"
                  className="h-9 text-xs tabular-nums"
                />
                <Select
                  value={r.dpMethod}
                  onValueChange={(val) =>
                    setRow(r.key, { dpMethod: val as PaymentMethodType })
                  }
                >
                  <SelectTrigger className="h-9 rounded-[8px] border-[#FCE7F3] bg-white text-xs">
                    <SelectValue placeholder="Metode DP" />
                  </SelectTrigger>
                  <SelectContent className="rounded-[12px] border-[#FBCFE8]">
                    {METHODS.map((m) => (
                      <SelectItem key={m} value={m} className="text-xs">
                        DP: {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  inputMode="numeric"
                  value={fmtMoney(r.fp)}
                  onChange={(e) => setRow(r.key, { fp: money(e.target.value) })}
                  placeholder="Nominal FP"
                  className="h-9 text-xs tabular-nums"
                />
                <Select
                  value={r.fpMethod}
                  onValueChange={(val) =>
                    setRow(r.key, { fpMethod: val as PaymentMethodType })
                  }
                >
                  <SelectTrigger className="h-9 rounded-[8px] border-[#FCE7F3] bg-white text-xs">
                    <SelectValue placeholder="Metode FP" />
                  </SelectTrigger>
                  <SelectContent className="rounded-[12px] border-[#FBCFE8]">
                    {METHODS.map((m) => (
                      <SelectItem key={m} value={m} className="text-xs">
                        FP: {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                  <Checkbox
                    checked={r.dpDone}
                    onCheckedChange={(checked) =>
                      setRow(r.key, { dpDone: !!checked })
                    }
                  />
                  DP lunas
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                  <Checkbox
                    checked={r.fpDone}
                    onCheckedChange={(checked) =>
                      setRow(r.key, { fpDone: !!checked })
                    }
                  />
                  FP lunas
                </label>
                <Input
                  value={r.note}
                  onChange={(e) => setRow(r.key, { note: e.target.value })}
                  placeholder="Catatan"
                  className="col-span-2 h-9 text-xs"
                />
              </div>
            </li>
          );
        })}
      </ul>

      {/* Footer Controls */}
      <div className="mt-5 flex flex-col gap-3 border-t border-divider px-6 py-4 sm:flex-row sm:items-center bg-surface">
        <Button
          variant="outline"
          size="sm"
          disabled={isSubmitting}
          onClick={() => setRows((rs) => [...rs, blankDraft()])}
          className="h-10 px-3.5 rounded-control text-ink hover:text-primary sm:mr-auto cursor-pointer"
        >
          <Plus className="w-4 h-4 text-primary" />
          <span>Tambah Baris</span>
        </Button>
        <span className="text-[11px] text-ink-2 font-medium sm:mr-2">
          {valid.length} baris siap disimpan (buyer &amp; DP wajib)
        </span>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button
            variant="ghost"
            size="sm"
            disabled={isSubmitting}
            onClick={onClose}
            className="h-10 px-4 rounded-control text-ink-2 hover:text-ink cursor-pointer"
          >
            Batal / Tutup
          </Button>
          <Button
            variant="default"
            size="sm"
            disabled={!ok || isSubmitting}
            onClick={handleSave}
            className="h-10 px-5 rounded-control text-white cursor-pointer gap-1.5"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Simpan Pesanan PO Album</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </Card>
  );
};
