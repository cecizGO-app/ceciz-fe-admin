import type { StaffUser, ModulePermissionRow } from "@/types/roles";

export const MOCK_STAFF_USERS: StaffUser[] = [];

/**
 * Matriks Permission Staff sesuai PRD Admin v1.5 §3 & §6.10:
 * Staff hanya dapat diberi akses ke: Tracking, Upnote/Share Batch (Read), Upload Album, & Persetujuan Akun Buyer.
 * Seluruh modul keuangan & sensitif terkunci khusus OWNER (isOwnerOnly: true).
 */
export const MOCK_STAFF_PERMISSIONS: ModulePermissionRow[] = [
  {
    moduleId: "batch",
    moduleName: "Batch (Read & Upnote JP / Share)",
    view: true,
    create: false,
    edit: true,
    delete: false,
  },
  {
    moduleId: "tracking",
    moduleName: "Tracking & Upload Album",
    view: true,
    create: false,
    edit: true,
    delete: false,
  },
  {
    moduleId: "approvalBuyer",
    moduleName: "Persetujuan Akun Buyer (LINE)",
    view: true,
    create: false,
    edit: true,
    delete: false,
  },
  {
    moduleId: "paymentVerification",
    moduleName: "Verifikasi Pembayaran",
    view: false,
    create: false,
    edit: false,
    delete: false,
    isOwnerOnly: true,
  },
  {
    moduleId: "invoices",
    moduleName: "Invoice Admin",
    view: false,
    create: false,
    edit: false,
    delete: false,
    isOwnerOnly: true,
  },
  {
    moduleId: "tax",
    moduleName: "Tagihan Tax",
    view: false,
    create: false,
    edit: false,
    delete: false,
    isOwnerOnly: true,
  },
  {
    moduleId: "whInvoices",
    moduleName: "Tagihan PC Multi-Batch",
    view: false,
    create: false,
    edit: false,
    delete: false,
    isOwnerOnly: true,
  },
  {
    moduleId: "poAlbum",
    moduleName: "PO Album",
    view: false,
    create: false,
    edit: false,
    delete: false,
    isOwnerOnly: true,
  },
  {
    moduleId: "cashflow",
    moduleName: "Cashflow Manual",
    view: false,
    create: false,
    edit: false,
    delete: false,
    isOwnerOnly: true,
  },
  {
    moduleId: "reports",
    moduleName: "Laporan Keuangan",
    view: false,
    create: false,
    edit: false,
    delete: false,
    isOwnerOnly: true,
  },
  {
    moduleId: "settings",
    moduleName: "Settings & Roles",
    view: false,
    create: false,
    edit: false,
    delete: false,
    isOwnerOnly: true,
  },
  {
    moduleId: "auditLog",
    moduleName: "Audit Log",
    view: false,
    create: false,
    edit: false,
    delete: false,
    isOwnerOnly: true,
  },
];
