import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import { Bell, Check, X, RefreshCw } from "lucide-react";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverClose,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { getPaymentStatsApi } from "@/services/payment.service";
import { getBuyerRequestsApi } from "@/services/buyer-approval.service";
import { getAdminInvoiceStatsApi } from "@/services/invoice.service";
import { getTaxStatsApi } from "@/services/tax.service";
import type { AdminNotification } from "@/types/notifications";

const READ_STORAGE_KEY = "ceciz_admin_read_notif_ids_v1";

function getReadIds(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_STORAGE_KEY);
    if (raw) return new Set(JSON.parse(raw) as string[]);
  } catch {
    // Ignore
  }
  return new Set();
}

function saveReadIds(ids: Set<string>) {
  try {
    localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore
  }
}

export const NotificationDropdown: React.FC = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const loadLiveNotifications = useCallback(async () => {
    setIsLoading(true);
    try {
      const readIds = getReadIds();
      const [payRes, buyerRes, invRes, taxRes] = await Promise.allSettled([
        getPaymentStatsApi(),
        getBuyerRequestsApi({ status: "PENDING" }),
        getAdminInvoiceStatsApi(),
        getTaxStatsApi(),
      ]);

      const next: AdminNotification[] = [];

      if (payRes.status === "fulfilled") {
        const pendingPay = payRes.value.menungguVerifikasi?.count ?? 0;
        if (pendingPay > 0) {
          const id = `live-pay-${pendingPay}`;
          next.push({
            id,
            title: `${pendingPay} bukti pembayaran menunggu verifikasi`,
            subtitle: "Klik untuk review & approve/reject",
            createdAt: "Live",
            category: "payment",
            targetPath: "/verification",
            isRead: readIds.has(id),
          });
        }
      }

      if (buyerRes.status === "fulfilled") {
        const pendingBuyers = buyerRes.value.stats.pendingCount ?? buyerRes.value.items.length;
        if (pendingBuyers > 0) {
          const id = `live-buyer-${pendingBuyers}`;
          next.push({
            id,
            title: `${pendingBuyers} pengajuan akun buyer LINE menunggu ACC`,
            subtitle: "Cek DN LINE, ID LINE & Grup GO 1/GO 2",
            createdAt: "Live",
            category: "buyer",
            targetPath: "/buyer-approvals",
            isRead: readIds.has(id),
          });
        }
      }

      if (invRes.status === "fulfilled") {
        const overdue = invRes.value.overdueCount ?? 0;
        if (overdue > 0) {
          const id = `live-overdue-${overdue}`;
          next.push({
            id,
            title: `${overdue} invoice batch melewati deadline (Overdue)`,
            subtitle: `Total denda berjalan Rp ${invRes.value.totalPenaltyAmount.toLocaleString("id-ID")}`,
            createdAt: "Live",
            category: "payment",
            targetPath: "/invoices",
            isRead: readIds.has(id),
          });
        }
      }

      if (taxRes.status === "fulfilled") {
        const pendingTax = taxRes.value.pendingCount ?? 0;
        if (pendingTax > 0) {
          const id = `live-tax-${pendingTax}`;
          next.push({
            id,
            title: `${pendingTax} bukti pembayaran tax menunggu verifikasi`,
            subtitle: taxRes.value.activePeriodName,
            createdAt: "Live",
            category: "tax",
            targetPath: "/tax",
            isRead: readIds.has(id),
          });
        }
      }

      setNotifications(next);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLiveNotifications();
  }, [loadLiveNotifications]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllRead = () => {
    const readIds = getReadIds();
    notifications.forEach((n) => readIds.add(n.id));
    saveReadIds(readIds);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleNotificationClick = (item: AdminNotification) => {
    const readIds = getReadIds();
    readIds.add(item.id);
    saveReadIds(readIds);
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
    );
    setOpen(false);
    if (item.targetPath) {
      navigate(item.targetPath);
    }
  };

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) loadLiveNotifications();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="relative size-9 rounded-[10px] text-[#71717A] hover:text-[#18181B] hover:bg-[#FFF5FA] transition-colors cursor-pointer"
          aria-label="Buka Notifikasi"
        >
          <Bell className="w-4.5 h-4.5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold shadow-xs border border-white leading-none">
              {unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[330px] sm:w-[360px] p-4 rounded-[18px] border-[#FBCFE8]/60 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between pb-3">
          <div>
            <h3 className="text-[17px] font-bold text-[#18181B] tracking-tight">
              Notifikasi Live
            </h3>
            <p className="text-xs text-[#71717A] mt-0.5">
              {unreadCount > 0
                ? `${unreadCount} antrean perlu ditinjau`
                : "Semua antrean sudah dibaca"}
            </p>
          </div>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={loadLiveNotifications}
              className="size-7 rounded-full text-[#71717A] hover:text-[#EC4899] hover:bg-[#FFF5FA] cursor-pointer"
              aria-label="Refresh Notifikasi"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
            <PopoverClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="size-7 rounded-full text-[#71717A] hover:text-[#18181B] hover:bg-zinc-100 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </Button>
            </PopoverClose>
          </div>
        </div>

        <div className="pb-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="w-full h-8.5 rounded-[10px] border-[#E4E4E7] bg-white text-xs font-semibold text-[#18181B] hover:bg-[#FFF5FA] hover:text-[#EC4899] hover:border-[#FBCFE8] transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Check className="w-3.5 h-3.5" />
            Tandai semua dibaca
          </Button>
        </div>

        <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-0.5">
          {notifications.length === 0 ? (
            <div className="text-center py-8 text-xs text-[#71717A]">
              Tidak ada antrean tertunda saat ini 🎉
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                onClick={() => handleNotificationClick(item)}
                className={`p-3 rounded-[12px] transition-all cursor-pointer select-none ${
                  !item.isRead
                    ? "bg-[#FFF5FA] border border-[#FBCFE8]/80 hover:bg-[#FCE7F3]/50"
                    : "bg-white hover:bg-[#FFF5FA]/40 border border-transparent"
                }`}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    handleNotificationClick(item);
                  }
                }}
              >
                <p
                  className={`text-xs leading-snug tracking-tight ${
                    !item.isRead
                      ? "font-semibold text-[#18181B]"
                      : "font-normal text-[#52525B]"
                  }`}
                >
                  {item.title}
                </p>
                <div className="flex items-center justify-between mt-1 text-[11px] text-[#71717A]">
                  <span className="truncate pr-2">{item.subtitle}</span>
                  <span className="text-[10px] text-[#EC4899] font-semibold shrink-0">
                    {item.createdAt}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default NotificationDropdown;
