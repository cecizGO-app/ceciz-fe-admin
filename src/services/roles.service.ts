import {
  MOCK_STAFF_USERS,
  MOCK_STAFF_PERMISSIONS,
} from "@/mocks/mockRolesData";
import type { StaffUser, ModulePermissionRow } from "@/types/roles";

const BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) ||
  "https://ceciz-backend.vercel.app";

const USERS_STORAGE_KEY = "ceciz_admin_staff_users_v4";
const STAFF_PERMS_KEY = "ceciz_admin_perms_staff_v4";

function toInitials(name: string): string {
  return (
    name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "ST"
  );
}

function mapBackendStaffToFrontend(raw: Record<string, unknown>): StaffUser {
  const name = String(raw.name ?? "Staff");
  const backendRole = String(raw.role ?? "STAFF").toUpperCase();
  const roleLabel: StaffUser["role"] =
    backendRole === "OWNER" ? "Owner" : "Staff";

  const activeTs = raw.lastActiveAt ?? raw.updatedAt ?? raw.createdAt;
  return {
    id: String(raw.id ?? ""),
    name,
    email: String(raw.email ?? ""),
    role: roleLabel,
    status: raw.isActive === false ? "Disabled" : "Active",
    lastActive: activeTs
      ? new Date(String(activeTs)).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "Active",
    avatarInitials: toInitials(name),
  };
}

function sanitizePermissionRow(row: ModulePermissionRow): ModulePermissionRow {
  if (row.isOwnerOnly) {
    return { ...row, view: false, create: false, edit: false, delete: false };
  }
  const locked = new Set(row.lockedFields ?? []);
  return {
    ...row,
    view: locked.has("view") ? false : row.view,
    create: locked.has("create") ? false : row.create,
    edit: locked.has("edit") ? false : row.edit,
    delete: locked.has("delete") ? false : row.delete,
  };
}

function mergeBackendPermissions(
  defaults: ModulePermissionRow[],
  rawPermMap?: Record<string, unknown>,
): ModulePermissionRow[] {
  if (!rawPermMap || typeof rawPermMap !== "object") {
    return defaults.map((r) => sanitizePermissionRow({ ...r }));
  }

  // Backward-compatible alias lookup
  const aliasMap: Record<string, string[]> = {
    paymentVerification: ["paymentVerification", "verification"],
    approvalBuyer: ["approvalBuyer", "approval"],
    poAlbum: ["poAlbum", "poCo", "po_co"],
    invoices: ["invoices", "rekapanJajan"],
    whInvoices: ["whInvoices", "tagihanPc"],
  };

  return defaults.map((row) => {
    if (row.isOwnerOnly) {
      return { ...row, view: false, create: false, edit: false, delete: false };
    }
    const keys = aliasMap[row.moduleId] || [row.moduleId];
    let entry: Record<string, unknown> | undefined;
    for (const k of keys) {
      const candidate = rawPermMap[k];
      if (candidate && typeof candidate === "object") {
        entry = candidate as Record<string, unknown>;
        break;
      }
    }
    if (!entry) return sanitizePermissionRow({ ...row });
    return sanitizePermissionRow({
      ...row,
      view: entry.view !== undefined ? Boolean(entry.view) : row.view,
      create: entry.create !== undefined ? Boolean(entry.create) : row.create,
      edit: entry.edit !== undefined ? Boolean(entry.edit) : row.edit,
      delete: entry.delete !== undefined ? Boolean(entry.delete) : row.delete,
    });
  });
}

class RolesService {
  private users: StaffUser[];
  private staffPermissions: ModulePermissionRow[];

  constructor() {
    this.users = this.loadInitialUsers();
    this.staffPermissions = this.loadInitialStaffPermissions();
  }

  private loadInitialUsers(): StaffUser[] {
    try {
      const stored = localStorage.getItem(USERS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Array<Record<string, unknown>>;
        return parsed.map((u) => ({
          id: String(u.id ?? ""),
          name: String(u.name ?? "Staff"),
          email: String(u.email ?? ""),
          role: u.role === "Owner" ? "Owner" : "Staff",
          status: u.status === "Disabled" ? "Disabled" : "Active",
          lastActive: String(u.lastActive ?? "Active"),
          avatarInitials: String(u.avatarInitials ?? toInitials(String(u.name ?? "ST"))),
        }));
      }
    } catch {
      // Ignore
    }
    return [...MOCK_STAFF_USERS];
  }

  private loadInitialStaffPermissions(): ModulePermissionRow[] {
    try {
      const stored = localStorage.getItem(STAFF_PERMS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as ModulePermissionRow[];
        return MOCK_STAFF_PERMISSIONS.map((def) => {
          if (def.isOwnerOnly) return { ...def };
          const found = parsed.find((p) => p.moduleId === def.moduleId);
          return found
            ? sanitizePermissionRow({
                ...def,
                view: found.view,
                create: found.create,
                edit: found.edit,
                delete: found.delete,
              })
            : sanitizePermissionRow({ ...def });
        });
      }
    } catch {
      // Ignore
    }
    return MOCK_STAFF_PERMISSIONS.map((r) => ({ ...r }));
  }

  private persistUsers() {
    try {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(this.users));
    } catch {
      // Ignore
    }
  }

  getStaffUsers(): StaffUser[] {
    return [...this.users];
  }

  async fetchStaffUsersApi(): Promise<StaffUser[]> {
    const res = await fetch(`${BASE_URL}/api/v1/admin/roles/staff`, {
      method: "GET",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        json?.error?.message || json?.message || `HTTP ${res.status}`,
      );
    }
    const rawList = Array.isArray(json?.data) ? json.data : [];
    this.users = rawList.map(mapBackendStaffToFrontend);
    this.persistUsers();
    return [...this.users];
  }

  async fetchPermissionsApi(): Promise<ModulePermissionRow[]> {
    try {
      const res = await fetch(`${BASE_URL}/api/v1/admin/roles/permissions`, {
        method: "GET",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const rawList: Array<Record<string, unknown>> = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
          ? json
          : [];

      // Prioritaskan roleKey "STAFF", fallback ke "OPERATIONS_STAFF" untuk kompatibilitas DB lama
      const staffEntry =
        rawList.find((item) => String(item.roleKey ?? "").toUpperCase() === "STAFF") ??
        rawList.find(
          (item) => String(item.roleKey ?? "").toUpperCase() === "OPERATIONS_STAFF",
        );

      if (staffEntry) {
        const perms = staffEntry.permissions as Record<string, unknown> | undefined;
        this.staffPermissions = mergeBackendPermissions(
          MOCK_STAFF_PERMISSIONS,
          perms,
        );
        localStorage.setItem(
          STAFF_PERMS_KEY,
          JSON.stringify(this.staffPermissions),
        );
      }
    } catch {
      // Fallback ke cache lokal yang aman (Owner-only tetap terkunci)
    }

    return [...this.staffPermissions];
  }

  async addStaffUserAsync(data: {
    name: string;
    email: string;
    role: "Owner" | "Staff";
  }): Promise<StaffUser> {
    const res = await fetch(`${BASE_URL}/api/v1/admin/roles/staff`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: data.name,
        email: data.email,
        role: data.role === "Owner" ? "OWNER" : "STAFF",
        staffTitle: data.role,
        isActive: true,
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        json?.error?.message ||
          json?.message ||
          `Gagal menambahkan akun (HTTP ${res.status})`,
      );
    }

    const created = json?.data
      ? mapBackendStaffToFrontend(json.data as Record<string, unknown>)
      : {
          id: `user-${Date.now()}`,
          name: data.name,
          email: data.email,
          role: data.role,
          status: "Active" as const,
          lastActive: "Baru didaftarkan",
          avatarInitials: toInitials(data.name),
        };

    this.users = [created, ...this.users];
    this.persistUsers();
    return created;
  }

  async updateStaffUserAsync(
    id: string,
    patch: Partial<StaffUser>,
  ): Promise<StaffUser | undefined> {
    const res = await fetch(`${BASE_URL}/api/v1/admin/roles/staff/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(patch.name ? { name: patch.name } : {}),
        ...(patch.role
          ? {
              role: patch.role === "Owner" ? "OWNER" : "STAFF",
              staffTitle: patch.role,
            }
          : {}),
        ...(patch.status ? { isActive: patch.status === "Active" } : {}),
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        json?.error?.message ||
          json?.message ||
          `Gagal memperbarui akun (HTTP ${res.status})`,
      );
    }

    this.users = this.users.map((u) => (u.id === id ? { ...u, ...patch } : u));
    this.persistUsers();
    return this.users.find((u) => u.id === id);
  }

  async deleteStaffUserAsync(id: string): Promise<void> {
    const res = await fetch(`${BASE_URL}/api/v1/admin/roles/staff/${id}`, {
      method: "DELETE",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        json?.error?.message ||
          json?.message ||
          `Gagal menghapus akun (HTTP ${res.status})`,
      );
    }
    this.users = this.users.filter((u) => u.id !== id);
    this.persistUsers();
  }

  getPermissions(): ModulePermissionRow[] {
    return [...this.staffPermissions];
  }

  hasStaffAccess(
    moduleId: string,
    action: "view" | "create" | "edit" | "delete" = "view",
  ): boolean {
    const row = this.staffPermissions.find((p) => p.moduleId === moduleId);
    if (!row || row.isOwnerOnly) return false;
    return Boolean(row[action]);
  }

  async savePermissionsAsync(
    updated: ModulePermissionRow[],
  ): Promise<ModulePermissionRow[]> {
    // Pastikan modul Owner-Only & kolom terkunci tidak pernah bisa di-enable untuk Staff
    const sanitized = updated.map((row) => sanitizePermissionRow(row));

    const permMap: Record<
      string,
      { view: boolean; create: boolean; edit: boolean; delete: boolean }
    > = {};
    for (const row of sanitized) {
      permMap[row.moduleId] = {
        view: row.view,
        create: row.create,
        edit: row.edit,
        delete: row.delete,
      };
    }

    const res = await fetch(`${BASE_URL}/api/v1/admin/roles/permissions`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roleKey: "STAFF",
        label: "Staff",
        permissions: permMap,
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        json?.error?.message ||
          json?.message ||
          `Gagal menyimpan permission matrix (HTTP ${res.status})`,
      );
    }

    this.staffPermissions = [...sanitized];
    localStorage.setItem(STAFF_PERMS_KEY, JSON.stringify(this.staffPermissions));

    return [...sanitized];
  }
}

export const rolesService = new RolesService();
export default rolesService;
