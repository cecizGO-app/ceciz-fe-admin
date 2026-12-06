import React, { useState, useEffect } from "react";
import { Plus, Check, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  StaffAccountsCard,
  PermissionMatrixCard,
  AddStaffModal,
  EditStaffModal,
} from "@/components/roles";
import { rolesService } from "@/services/roles.service";
import type { StaffUser, ModulePermissionRow } from "@/types/roles";

export const RolesPermissionsPage: React.FC = () => {
  const [users, setUsers] = useState<StaffUser[]>(() =>
    rolesService.getStaffUsers(),
  );
  const [permissions, setPermissions] = useState<ModulePermissionRow[]>(() =>
    rolesService.getPermissions(),
  );

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<StaffUser | null>(null);

  // Toast state
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isSavingMatrix, setIsSavingMatrix] = useState(false);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToast({ type, text });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      rolesService.fetchStaffUsersApi(),
      rolesService.fetchPermissionsApi(),
    ]).then(([usersRes, permsRes]) => {
      if (!active) return;
      if (usersRes.status === "fulfilled") {
        setUsers(usersRes.value);
      }
      if (permsRes.status === "fulfilled") {
        setPermissions(permsRes.value);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleAddStaff = async (data: {
    name: string;
    email: string;
    role: "Owner" | "Staff";
  }) => {
    try {
      const newUser = await rolesService.addStaffUserAsync(data);
      setUsers(rolesService.getStaffUsers());
      showToast(
        `Akun ${newUser.role} "${newUser.name}" (${newUser.email}) berhasil didaftarkan untuk login Google OAuth!`,
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menambahkan akun staff.",
        "error",
      );
    }
  };

  const handleEditUser = (user: StaffUser) => {
    setEditingUser(user);
  };

  const handleSaveEditUser = async (id: string, patch: Partial<StaffUser>) => {
    try {
      await rolesService.updateStaffUserAsync(id, patch);
      setUsers(rolesService.getStaffUsers());
      showToast("Informasi staff berhasil diperbarui di server!");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal memperbarui informasi staff.",
        "error",
      );
    }
  };

  const handleToggleStatus = async (user: StaffUser) => {
    const nextStatus = user.status === "Active" ? "Disabled" : "Active";
    try {
      await rolesService.updateStaffUserAsync(user.id, { status: nextStatus });
      setUsers(rolesService.getStaffUsers());
      showToast(`Status akun "${user.name}" diubah menjadi ${nextStatus}.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal mengubah status akun staff.",
        "error",
      );
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!window.confirm("Yakin ingin menghapus akun staff ini?")) return;
    try {
      await rolesService.deleteStaffUserAsync(id);
      setUsers(rolesService.getStaffUsers());
      showToast("Akun staff berhasil dihapus dari server.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menghapus akun staff.",
        "error",
      );
    }
  };

  const handleTogglePermission = (
    moduleId: string,
    field: "view" | "create" | "edit" | "delete",
  ) => {
    setPermissions((prev) =>
      prev.map((row) => {
        if (row.moduleId === moduleId && !row.isOwnerOnly) {
          return { ...row, [field]: !row[field] };
        }
        return row;
      }),
    );
  };

  const handleSavePermissions = async () => {
    setIsSavingMatrix(true);
    try {
      const saved = await rolesService.savePermissionsAsync(permissions);
      setPermissions(saved);
      showToast("Permission matrix Staff berhasil disimpan ke server!");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan permission matrix.",
        "error",
      );
    } finally {
      setIsSavingMatrix(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notifikasi Ringkas */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-[12px] shadow-lg text-xs font-semibold animate-in fade-in slide-in-from-bottom-2 duration-150 ${
            toast.type === "error"
              ? "bg-rose-600 text-white"
              : "bg-[#18181B] text-white"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle className="w-4 h-4 text-rose-100 shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <nav className="flex items-center gap-1.5 text-xs text-[#71717A] mb-1">
            <span className="text-[#71717A]">Sistem</span>
            <span>&gt;</span>
            <span className="text-[#EC4899] font-medium">Roles &amp; Permissions</span>
          </nav>
          <h1 className="text-[24px] sm:text-[30px] font-bold text-[#18181B] tracking-tight">
            Roles &amp; Permissions
          </h1>
          <p className="text-xs sm:text-[14px] text-[#71717A] mt-1 leading-relaxed">
            Kelola akun staff (Google OAuth) dan atur hak akses modul operasional tanpa membuka data keuangan Owner.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          size="sm"
          className="h-10 sm:h-11 px-4 sm:px-5 rounded-[12px] bg-[#EC4899] hover:bg-[#DB2777] text-white font-semibold text-xs sm:text-sm shadow-xs cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          Tambah Staff
        </Button>
      </div>

      {/* Card 1: Staff Accounts Table */}
      <StaffAccountsCard
        users={users}
        onEditUser={handleEditUser}
        onToggleStatus={handleToggleStatus}
        onDeleteUser={handleDeleteUser}
      />

      {/* Card 2: Permission Matrix */}
      <PermissionMatrixCard
        permissions={permissions}
        onToggle={handleTogglePermission}
        onSave={handleSavePermissions}
        isSaving={isSavingMatrix}
      />

      {/* Modal: Add Staff Account */}
      <AddStaffModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddStaff={handleAddStaff}
      />

      {/* Modal: Edit Staff Account */}
      <EditStaffModal
        user={editingUser}
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        onSave={handleSaveEditUser}
      />
    </div>
  );
};

export default RolesPermissionsPage;
