import type { StaffUser, ModulePermissionRow } from "@/types/roles";

export const MOCK_STAFF_USERS: StaffUser[] = [];

/**
 * Matriks Permission Staff sesuai PRD Admin v1.6 §3 & §6.10:
 * - Batch & Kalkulasi Harga: CRU (Create, Read, Update — tanpa Delete & tanpa kolom laba)
 * - Tracking Barang: Read & Update penuh (status 7 tahap, resi, WH, box, checklist CO & Album)
 * - PO Album: Read-only
 * - Rekapan Jajan: Read-only (Oper Slot & Reset Denda khusus Owner)
 * - Persetujuan Akun Buyer: Approve / Reject
 * - Seluruh modul keuangan & sensitif tetap terkunci khusus OWNER (isOwnerOnly: true).
 */
export const MOCK_STAFF_PERMISSIONS: ModulePermissionRow[] = [
  {
    moduleId: "batch",
    moduleName: "Batch & Kalkulasi Harga (CRU — Tanpa Laba)",
    view: true,
    create: true,
    edit: true,
    delete: false,
    lockedFields: ["delete"],
  },
  {
    moduleId: "tracking",
    moduleName: "Tracking & Upload Album",
    view: true,
    create: false,
    edit: true,
    delete: false,
    lockedFields: ["create", "delete"],
  },
  {
    moduleId: "poAlbum",
    moduleName: "PO Album (Read-Only)",
    view: true,
    create: false,
    edit: false,
    delete: false,
    lockedFields: ["create", "edit", "delete"],
  },
  {
    moduleId: "invoices",
    moduleName: "Rekapan Jajan (Read-Only)",
    view: true,
    create: false,
    edit: false,
    delete: false,
    lockedFields: ["create", "edit", "delete"],
  },
  {
    moduleId: "approvalBuyer",
    moduleName: "Persetujuan Akun Buyer (LINE)",
    view: true,
    create: false,
    edit: true,
    delete: false,
    lockedFields: ["create", "delete"],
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
    moduleName: "Tagihan PC (WH)",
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
