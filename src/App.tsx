import { useState, useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router";
import { LoginPage } from "./pages/auth/LoginPage";
import { DashboardPage } from "./pages/dashboard/DashboardPage";
import { BatchDashboardPage } from "./pages/batches/BatchDashboardPage";
import { BatchInputPage } from "./pages/batches/BatchInputPage";
import { TrackingPage } from "./pages/tracking/TrackingPage";
import { PaymentVerificationPage } from "./pages/verification/PaymentVerificationPage";
import { TagihanTaxPage } from "./pages/tax/TagihanTaxPage";
import { PoAlbumPage } from "./pages/po-album/PoAlbumPage";
import { CashflowPage } from "./pages/cashflow/CashflowPage";
import { FinancialReportsPage } from "./pages/reports/FinancialReportsPage";
import { SettingsPage } from "./pages/settings/SettingsPage";
import { RolesPermissionsPage } from "./pages/roles/RolesPermissionsPage";
import { BuyerApprovalPage } from "./pages/buyer-approval/BuyerApprovalPage";
import { InvoiceAdminPage } from "./pages/invoices/InvoiceAdminPage";
import { WhInvoicesPage } from "./pages/wh-invoices/WhInvoicesPage";
import { AuditLogPage } from "./pages/audit-log/AuditLogPage";
import { AdminLayout } from "./components/layout/AdminLayout";
import { rolesService } from "./services/roles.service";
import {
  useSession,
  signOut,
  mapBackendRoleToFrontend,
  isAllowedAdminRole,
  type AuthUser,
} from "./lib/auth-client";
import { useNotificationStore } from "./stores/useNotificationStore";
import { useSidebarBadges } from "./hooks/useSidebarBadges";
import { Loader2 } from "lucide-react";

function AppContent() {
  const { data: sessionData, isPending } = useSession();
  const sessionUser = sessionData?.user as unknown as AuthUser | undefined;

  const navigate = useNavigate();
  const location = useLocation();

  const [roleOverride, setRoleOverride] = useState<"owner" | "staff" | null>(
    null,
  );
  const [demoUser, setDemoUser] = useState<AuthUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const badges = useNotificationStore((state) => state.badges);

  // Validate Google OAuth session: prevent BUYER role from accessing Admin Dashboard
  useEffect(() => {
    if (sessionUser && !isAllowedAdminRole(sessionUser.role)) {
      signOut().catch(() => {});
      setAuthError(
        `Akses Ditolak: Akun Google "${sessionUser.email}" terdaftar dengan role ${sessionUser.role || "BUYER"}. Dashboard Admin hanya diperuntukkan bagi OWNER dan STAFF.`,
      );
      navigate("/login", { replace: true });
    }
  }, [sessionUser, navigate]);

  // Derived user and role from active session or demo login
  const currentUser = demoUser || sessionUser || null;
  const isAuthorizedAdmin =
    isAllowedAdminRole(currentUser?.role) || !!roleOverride;
  const backendRole = mapBackendRoleToFrontend(currentUser?.role);
  const userRole: "owner" | "staff" = roleOverride || backendRole || "owner";

  // Hydrate permission matrix live dari backend untuk RBAC guard & sidebar
  const [, setPermsVersion] = useState(0);
  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    rolesService
      .fetchPermissionsApi()
      .then(() => setPermsVersion((v) => v + 1))
      .catch(() => {});
  }, [isAuthorizedAdmin]);

  // Sinkronisasi global angka pending di Sidebar (RBAC-safe, hanya tampil jika > 0)
  useSidebarBadges({
    enabled: isAuthorizedAdmin,
    isOwner: userRole === "owner",
    canAccessBuyerApprovals:
      userRole === "owner" || rolesService.hasStaffAccess("approvalBuyer", "view"),
  });

  // Helper RBAC Route Guard (PRD Admin §3 & §6.10)
  const renderOwnerOnly = (element: React.ReactElement) =>
    userRole === "owner" ? element : <Navigate to="/dashboard" replace />;

  const renderStaffPermitted = (
    moduleId: string,
    element: React.ReactElement,
    action: "view" | "create" | "edit" | "delete" = "view",
  ) =>
    userRole === "owner" || rolesService.hasStaffAccess(moduleId, action) ? (
      element
    ) : (
      <Navigate to="/dashboard" replace />
    );

  // Handle logout: clear backend Better Auth session & state
  const handleLogout = async () => {
    try {
      await signOut();
    } catch (err) {
      console.warn("Sign out error:", err);
    }
    setDemoUser(null);
    setRoleOverride(null);
    setAuthError(null);
    navigate("/login");
  };

  // Initial session check loading screen
  if (isPending) {
    return (
      <div className="min-h-screen w-full bg-[#FDF2F8] flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3 animate-in fade-in duration-300">
          <div className="w-12 h-12 rounded-2xl bg-white border border-[#FBCFE8] flex items-center justify-center shadow-xs">
            <Loader2 className="w-6 h-6 text-[#EC4899] animate-spin" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-[#18181B]">
              Ceciz GO Admin
            </p>
            <p className="text-xs text-[#71717A] mt-0.5">
              Memeriksa sesi autentikasi...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Active menu derivation based on current pathname
  const getActiveMenu = () => {
    const p = location.pathname;
    if (p.startsWith("/batches")) return "batch";
    if (p.startsWith("/buyer-approvals")) return "buyer-approvals";
    if (p.startsWith("/verification")) return "verifikasi";
    if (p.startsWith("/rekapan-jajan") || p.startsWith("/invoices")) {
      return "rekapan-jajan";
    }
    if (p.startsWith("/tracking")) return "tracking";
    if (p.startsWith("/tax")) return "tax";
    if (p.startsWith("/tagihan-pc")) return "tagihan-pc";
    if (p.startsWith("/po-album")) return "po-album";
    if (p.startsWith("/cashflow")) return "cashflow";
    if (p.startsWith("/reports")) return "reports";
    if (p.startsWith("/settings")) return "settings";
    if (p.startsWith("/roles-permissions")) return "roles-permissions";
    if (p.startsWith("/audit-log")) return "audit-log";
    return "dashboard";
  };

  const handleNavigate = (menu: string) => {
    if (menu === "dashboard") navigate("/dashboard");
    if (menu === "batch") navigate("/batches");
    if (menu === "buyer-approvals") navigate("/buyer-approvals");
    if (menu === "rekapan-jajan" || menu === "invoices") {
      navigate("/rekapan-jajan");
    }
    if (menu === "tracking") navigate("/tracking");
    if (menu === "verifikasi") {
      navigate("/verification");
    }
    if (menu === "tax") navigate("/tax");
    if (menu === "tagihan-pc") navigate("/tagihan-pc");
    if (menu === "po-album") navigate("/po-album");
    if (menu === "cashflow") navigate("/cashflow");
    if (
      menu === "reports" ||
      menu === "laba-go" ||
      menu === "gaji-admin" ||
      menu === "rekap-pembayaran"
    ) {
      navigate("/reports");
    }
    if (menu === "settings") navigate("/settings");
    if (menu === "roles-permissions") navigate("/roles-permissions");
    if (menu === "audit-log") navigate("/audit-log");
  };

  const displayName =
    currentUser?.name ||
    (userRole === "owner" ? "Aurel (Owner)" : "Staff");
  const displayInitial =
    currentUser?.name?.[0]?.toUpperCase() || (userRole === "owner" ? "A" : "S");

  return (
    <Routes>
      {/* Public Login Route */}
      <Route
        path="/login"
        element={
          isAuthorizedAdmin ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <div className="relative">
              {import.meta.env.DEV && (
                <button
                  type="button"
                  onClick={() => {
                    setRoleOverride("owner");
                    navigate("/dashboard");
                  }}
                  className="fixed bottom-4 right-4 z-50 px-3.5 py-1.5 rounded-full bg-white/90 border border-[#FBCFE8] shadow-md text-xs font-semibold text-[#EC4899] hover:bg-[#FFF5FA] transition-all cursor-pointer"
                >
                  Bypass ke Dashboard Admin &rarr;
                </button>
              )}
              <LoginPage
                initialError={authError}
                onClearError={() => setAuthError(null)}
                onLoginSuccess={(role, user) => {
                  setAuthError(null);
                  setRoleOverride(role);
                  if (user) setDemoUser(user);
                  navigate("/dashboard");
                }}
              />
            </div>
          )
        }
      />

      {/* Protected Admin Routes */}
      <Route
        path="/*"
        element={
          !isAuthorizedAdmin ? (
            <Navigate to="/login" replace />
          ) : (
            <div className="relative">
              {import.meta.env.DEV && (
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="fixed bottom-4 right-4 z-50 px-3.5 py-1.5 rounded-full bg-white/90 border border-[#FBCFE8] shadow-md text-xs font-semibold text-[#71717A] hover:text-[#EC4899] hover:bg-[#FFF5FA] transition-all cursor-pointer"
                >
                  &larr; Lihat Login Page
                </button>
              )}

              <AdminLayout
                activeMenu={getActiveMenu()}
                onNavigate={handleNavigate}
                userRole={userRole}
                userName={displayName}
                userInitial={displayInitial}
                onChangeRole={setRoleOverride}
                onLogout={handleLogout}
                badges={badges}
              >
                <Routes>
                  <Route
                    path="/dashboard"
                    element={
                      <DashboardPage
                        isOwner={userRole === "owner"}
                        canAccessBatch={
                          userRole === "owner" ||
                          rolesService.hasStaffAccess("batch", "view")
                        }
                        canCreateBatch={
                          userRole === "owner" ||
                          rolesService.hasStaffAccess("batch", "create")
                        }
                        canAccessBuyerApprovals={
                          userRole === "owner" ||
                          rolesService.hasStaffAccess("approvalBuyer", "view")
                        }
                        canAccessTracking={
                          userRole === "owner" ||
                          rolesService.hasStaffAccess("tracking", "view")
                        }
                        onCreateBatch={() => navigate("/batches/new")}
                        onViewAllBatches={() => navigate("/batches")}
                        onNavigate={handleNavigate}
                        pendingVerificationCount={
                          userRole === "owner"
                            ? (badges.verifikasi ?? undefined)
                            : 0
                        }
                      />
                    }
                  />
                  <Route
                    path="/batches"
                    element={renderStaffPermitted(
                      "batch",
                      <BatchDashboardPage
                        isOwner={userRole === "owner"}
                        onCreateNewBatch={() => navigate("/batches/new")}
                        onEditBatch={(batchId) =>
                          navigate(`/batches/${batchId}/edit`)
                        }
                      />,
                    )}
                  />
                  <Route
                    path="/batches/new"
                    element={renderStaffPermitted(
                      "batch",
                      <BatchInputPage
                        isOwner={userRole === "owner"}
                        onBackToList={() => navigate("/batches")}
                      />,
                      "create",
                    )}
                  />
                  <Route
                    path="/batches/:batchId/edit"
                    element={renderStaffPermitted(
                      "batch",
                      <BatchInputPage
                        isOwner={userRole === "owner"}
                        onBackToList={() => navigate("/batches")}
                      />,
                      "edit",
                    )}
                  />
                  <Route
                    path="/buyer-approvals"
                    element={renderStaffPermitted(
                      "approvalBuyer",
                      <BuyerApprovalPage currentAdminName={displayName} />,
                    )}
                  />
                  <Route
                    path="/verification"
                    element={renderOwnerOnly(<PaymentVerificationPage />)}
                  />
                  <Route
                    path="/rekapan-jajan"
                    element={renderStaffPermitted(
                      "invoices",
                      <InvoiceAdminPage readOnly={userRole !== "owner"} />,
                    )}
                  />
                  <Route
                    path="/invoices"
                    element={<Navigate to="/rekapan-jajan" replace />}
                  />
                  <Route
                    path="/tracking"
                    element={renderStaffPermitted(
                      "tracking",
                      <TrackingPage
                        onNavigateToBatch={() => navigate("/batches")}
                      />,
                    )}
                  />
                  <Route
                    path="/tax"
                    element={renderOwnerOnly(<TagihanTaxPage />)}
                  />
                  <Route
                    path="/tagihan-pc"
                    element={renderOwnerOnly(<WhInvoicesPage />)}
                  />
                  <Route
                    path="/po-album"
                    element={renderStaffPermitted(
                      "poAlbum",
                      <PoAlbumPage readOnly={userRole !== "owner"} />,
                    )}
                  />
                  <Route
                    path="/cashflow"
                    element={renderOwnerOnly(<CashflowPage />)}
                  />
                  <Route
                    path="/reports"
                    element={renderOwnerOnly(<FinancialReportsPage />)}
                  />
                  <Route
                    path="/settings"
                    element={renderOwnerOnly(<SettingsPage />)}
                  />
                  <Route
                    path="/roles-permissions"
                    element={renderOwnerOnly(<RolesPermissionsPage />)}
                  />
                  <Route
                    path="/audit-log"
                    element={renderOwnerOnly(<AuditLogPage />)}
                  />
                  <Route
                    path="/"
                    element={<Navigate to="/dashboard" replace />}
                  />
                  <Route
                    path="*"
                    element={<Navigate to="/dashboard" replace />}
                  />
                </Routes>
              </AdminLayout>
            </div>
          )
        }
      />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
export default App;
