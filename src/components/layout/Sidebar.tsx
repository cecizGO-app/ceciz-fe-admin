import React from "react";
import { Button } from "@/components/ui/button";
import {
  LayoutGrid,
  Calculator,
  ClipboardCheck,
  Truck,
  Receipt,
  Package,
  ArrowLeftRight,
  BarChart3,
  Settings,
  ShieldCheck,
  ShieldAlert,
  UserCheck,
  FileText,
  Layers,
  History,
} from "lucide-react";
import { rolesService } from "@/services/roles.service";

interface SidebarProps {
  activeMenu?: string;
  onNavigate?: (menu: string) => void;
  userRole?: "owner" | "staff";
  badges?: Record<string, number>;
}

interface MenuItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
}

interface MenuSection {
  title: string;
  items: MenuItem[];
  roles: ("owner" | "staff")[];
}

const MENU_SECTIONS: MenuSection[] = [
  {
    title: "OVERVIEW",
    roles: ["owner", "staff"],
    items: [
      {
        id: "dashboard",
        label: "Dashboard",
        icon: LayoutGrid,
      },
    ],
  },
  {
    title: "OPERATIONS",
    roles: ["owner", "staff"],
    items: [
      {
        id: "batch",
        label: "Batch & Harga",
        icon: Calculator,
      },
      {
        id: "buyer-approvals",
        label: "Persetujuan Akun Buyer",
        icon: UserCheck,
      },
      {
        id: "verifikasi",
        label: "Verifikasi Pembayaran",
        icon: ClipboardCheck,
      },
      {
        id: "rekapan-jajan",
        label: "Rekapan Jajan",
        icon: FileText,
      },
      {
        id: "tracking",
        label: "Tracking",
        icon: Truck,
      },
      {
        id: "tax",
        label: "Tagihan Tax",
        icon: Receipt,
      },
      {
        id: "tagihan-pc",
        label: "Tagihan PC (WH)",
        icon: Layers,
      },
      {
        id: "po-album",
        label: "PO Album",
        icon: Package,
      },
    ],
  },
  {
    title: "REPORTS",
    roles: ["owner"], // Khusus Owner — PRD RBAC §3 & §6.10 (Staff dilarang keras akses data laba & gaji)
    items: [
      {
        id: "reports",
        label: "Laporan Keuangan",
        icon: BarChart3,
      },
      {
        id: "cashflow",
        label: "Cashflow",
        icon: ArrowLeftRight,
      },
    ],
  },
  {
    title: "SYSTEM",
    roles: ["owner"], // Khusus Owner
    items: [
      {
        id: "settings",
        label: "Settings",
        icon: Settings,
      },
      {
        id: "roles-permissions",
        label: "Roles & Permissions",
        icon: ShieldCheck,
      },
      {
        id: "audit-log",
        label: "Audit Log",
        icon: History,
      },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeMenu = "batch",
  onNavigate,
  userRole = "owner",
  badges,
}) => {
  // Filter menu ketat sesuai PRD Admin v1.6 §3 & §6.10:
  // Staff dapat akses: Batch (CRU), Tracking, PO Album (Read), Rekapan Jajan (Read), Persetujuan Akun Buyer.
  // Owner-only mutlak: verifikasi, tax, tagihan-pc, cashflow, reports, settings, roles-permissions, audit-log
  const staffPerms =
    userRole === "staff" ? rolesService.getPermissions() : [];
  const staffModuleMap: Record<string, string> = {
    batch: "batch",
    "buyer-approvals": "approvalBuyer",
    tracking: "tracking",
    "po-album": "poAlbum",
    "rekapan-jajan": "invoices",
  };
  const ownerOnlyMenus = new Set([
    "verifikasi",
    "tax",
    "tagihan-pc",
    "cashflow",
    "reports",
    "settings",
    "roles-permissions",
    "audit-log",
  ]);

  const visibleSections = MENU_SECTIONS.filter((section) =>
    section.roles.includes(userRole),
  ).map((section) => {
    if (userRole === "staff" && section.title === "OPERATIONS") {
      return {
        ...section,
        items: section.items.filter((item) => {
          if (ownerOnlyMenus.has(item.id)) return false;
          const permKey = staffModuleMap[item.id];
          if (!permKey) return false;
          const row = staffPerms.find((p) => p.moduleId === permKey);
          return row ? row.view && !row.isOwnerOnly : false;
        }),
      };
    }
    return section;
  });

  return (
    <aside className="w-64 bg-white border-r border-[#FBCFE8]/50 flex flex-col shrink-0 min-h-screen sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto select-none transition-all">
      <nav className="flex-1 px-3.5 py-5 space-y-6 text-sm">
        {visibleSections.map((section) => (
          <div key={section.title}>
            {/* Section Header Title */}
            <div className="px-3 mb-2 text-[10px] font-bold text-[#71717A] tracking-wider uppercase">
              {section.title}
            </div>

            {/* Section Items */}
            <div className="space-y-1">
              {section.items.map((item) => {
                const IconComponent = item.icon;
                const isActive =
                  activeMenu === item.id ||
                  (item.id === "reports" &&
                    [
                      "reports",
                      "laba-go",
                      "gaji-admin",
                      "rekap-pembayaran",
                    ].includes(activeMenu));
                const badgeCount = badges?.[item.id] ?? item.badge;
                const showBadge =
                  typeof badgeCount === "number"
                    ? badgeCount > 0
                    : Boolean(badgeCount);

                return (
                  <Button
                    key={item.id}
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onNavigate?.(item.id)}
                    className={`relative w-full flex items-center justify-between px-3.5 py-2.5 h-auto rounded-[12px] text-xs transition-all cursor-pointer group ${
                      isActive
                        ? "bg-[#FFF5FA] text-[#18181B] font-semibold shadow-2xs hover:bg-[#FFF5FA] hover:text-[#18181B]"
                        : "text-[#71717A] hover:bg-[#FFF5FA]/70 hover:text-[#18181B] font-medium"
                    }`}
                  >
                    {/* Left Pink Vertical Accent Bar for Active Item */}
                    {isActive && (
                      <span
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-[#EC4899] rounded-r-full"
                        aria-hidden="true"
                      />
                    )}

                    <div className="flex items-center gap-3 min-w-0">
                      <IconComponent
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive
                            ? "text-[#EC4899]"
                            : "text-[#71717A] group-hover:text-[#EC4899]"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>

                    {/* Optional Badge: hanya muncul jika ada item pending / butuh aksi > 0 */}
                    {showBadge && (
                      <span
                        className="min-w-[20px] h-5 px-1.5 inline-flex items-center justify-center rounded-full text-[11px] font-bold tabular-nums bg-[#FCE7F3] text-[#DC2626] shrink-0"
                        aria-label={`${badgeCount} menunggu tindakan`}
                      >
                        {typeof badgeCount === "number" && badgeCount > 99
                          ? "99+"
                          : badgeCount}
                      </span>
                    )}
                  </Button>
                );
              })}
            </div>
          </div>
        ))}

        {/* Staff Role Restricted Info Box (Hanya muncul ketika login sebagai staff) */}
        {userRole === "staff" && (
          <div className="mx-2 mt-6 p-3 rounded-[12px] bg-[#FFF5FA] border border-[#FBCFE8]/80 text-[11px] text-[#71717A] space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[#EC4899]">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>Akses Terbatas Staff</span>
            </div>
            <p className="leading-relaxed text-[11px]">
              Menu Laporan Keuangan, Cashflow, dan Pengaturan dibatasi oleh
              Owner.
            </p>
          </div>
        )}
      </nav>
    </aside>
  );
};

export default Sidebar;
