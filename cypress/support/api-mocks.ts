export type MockRole = "OWNER" | "STAFF" | "BUYER" | null;

export function setupAdminApiMocks(role: MockRole = "OWNER") {
	// Catch-all fallback for any unmocked /api/v1/* GET calls so UI never hangs or hits prod
	cy.intercept("GET", "**/api/v1/**", {
		statusCode: 200,
		body: {
			success: true,
			data: [],
			meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
		},
	});

	// Better Auth session
	if (role === null) {
		cy.intercept("GET", "**/api/auth/get-session*", {
			statusCode: 200,
			body: null,
		}).as("getSession");
	} else {
		cy.intercept("GET", "**/api/auth/get-session*", {
			statusCode: 200,
			body: {
				user: {
					id: `cy_${role.toLowerCase()}_1`,
					name:
						role === "OWNER"
							? "Aurel (Owner)"
							: role === "STAFF"
								? "Nisa (Staff)"
								: "Buyer Biasa",
					email: `cy_${role.toLowerCase()}@ceciz.test`,
					emailVerified: true,
					role,
					isActive: true,
				},
				session: {
					id: "cy_sess_1",
					userId: `cy_${role.toLowerCase()}_1`,
					token: "cy_mock_token",
					expiresAt: new Date(Date.now() + 86400_000).toISOString(),
				},
			},
		}).as("getSession");
	}

	cy.intercept("POST", "**/api/auth/sign-out*", {
		statusCode: 200,
		body: { success: true },
	}).as("signOut");

	// Roles & Permissions matrix
	cy.intercept("GET", "**/api/v1/admin/roles/permissions*", {
		statusCode: 200,
		body: {
			success: true,
			data: [
				{
					roleKey: "STAFF",
					label: "Staff",
					permissions: {
						batch: { view: true, create: true, edit: true, delete: false },
						approvalBuyer: {
							view: true,
							create: true,
							edit: true,
							delete: false,
						},
						tracking: { view: true, create: true, edit: true, delete: false },
						invoices: { view: true, create: false, edit: false, delete: false },
						poAlbum: { view: false, create: false, edit: false, delete: false },
					},
				},
			],
		},
	}).as("getPermissions");

	cy.intercept("GET", "**/api/v1/admin/roles/staff*", {
		statusCode: 200,
		body: {
			success: true,
			data: [
				{
					id: "staff-1",
					name: "Nisa Staff",
					email: "nisa@ceciz.id",
					role: "STAFF",
					staffTitle: "Admin Nyelem",
					isActive: true,
					createdAt: "2026-12-01T00:00:00.000Z",
				},
			],
		},
	}).as("getStaffList");

	// Sidebar Badge Stats
	cy.intercept("GET", "**/api/v1/admin/buyer-approvals/stats*", {
		statusCode: 200,
		body: {
			success: true,
			data: {
				totalCount: 12,
				pendingCount: 3,
				approvedCount: 8,
				rejectedCount: 1,
			},
		},
	});

	cy.intercept("GET", "**/api/v1/admin/payments/stats*", {
		statusCode: 200,
		body: {
			success: true,
			data: {
				menungguVerifikasi: { count: 2, totalAmount: 450000 },
				disetujuiHariIni: { count: 5, totalAmount: 1200000 },
				ditolak: { count: 1, totalAmount: 150000 },
				totalTerverifikasi: { count: 40, totalAmount: 15000000 },
			},
		},
	});

	cy.intercept("GET", "**/api/v1/admin/batches/stats*", {
		statusCode: 200,
		body: {
			success: true,
			data: {
				totalBatches: 14,
				openBatches: 4,
				closedBatches: 8,
				archivedBatches: 2,
				waitingCalculation: 1,
			},
		},
	});

	cy.intercept("GET", "**/api/v1/admin/invoices/stats*", {
		statusCode: 200,
		body: {
			success: true,
			data: {
				totalInvoices: 25,
				unpaidCount: 4,
				awaitingVerificationCount: 2,
				paidCount: 18,
				overdueCount: 1,
			},
		},
	});

	cy.intercept("GET", "**/api/v1/admin/taxes/stats*", {
		statusCode: 200,
		body: {
			success: true,
			data: {
				totalInvoices: 10,
				unpaidCount: 2,
				paidCount: 7,
				overdueCount: 1,
			},
		},
	});

	// Dashboard Activities
	cy.intercept("GET", "**/api/v1/admin/dashboard/activities*", {
		statusCode: 200,
		body: {
			success: true,
			data: [
				{
					id: "act-1",
					action: "VERIFY_PAYMENT",
					actorName: "Aurel (Owner)",
					entityType: "PAYMENT",
					createdAt: new Date().toISOString(),
					description: "Menyetujui pembayaran BCA Rp 250.000",
				},
			],
		},
	});

	// Batches list
	cy.intercept("GET", "**/api/v1/admin/batches?*", {
		statusCode: 200,
		body: {
			success: true,
			data: [
				{
					id: "batch-kr-101",
					countryCode: "KR",
					batchNumber: 101,
					batchDate: "2026-12-01T00:00:00.000Z",
					title: "KR Aespa Whiplash PO",
					status: "OPEN",
					totalPcs: 12,
					hargaTotal: 2500000,
					labaBersih: 350000,
					doneLaba: false,
					_count: { items: 4 },
				},
			],
			meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
		},
	});

	cy.intercept("GET", "**/api/v1/admin/batches/form-options*", {
		statusCode: 200,
		body: {
			success: true,
			data: {
				buyers: [
					{ id: "b-1", name: "Naya", email: "naya@test.com" },
					{ id: "b-2", name: "Rani", email: "rani@test.com" },
				],
				admins: [{ id: "a-1", name: "Aurel", email: "aurel@ceciz.id" }],
				settings: {
					defaultFeeNyelem: 2000,
					dailyRate: { CH: 2250, KR: 11.8, TH: 450, JP: 108 },
				},
			},
		},
	});

	cy.intercept("GET", "**/api/v1/admin/batches/next-number*", {
		statusCode: 200,
		body: { success: true, data: { nextBatchNumber: 102 } },
	});

	// Buyer Approvals list
	cy.intercept("GET", "**/api/v1/admin/buyer-approvals?*", {
		statusCode: 200,
		body: {
			success: true,
			data: [
				{
					id: "buyer-pending-1",
					name: "Siti Buyer",
					email: "siti@test.com",
					idLine: "siti_kpop",
					lineGroup: "GO_1",
					contact: "08123456789",
					approvalStatus: "PENDING",
					createdAt: "2026-12-05T00:00:00.000Z",
				},
			],
			meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
		},
	});

	// Tracking list & stats
	cy.intercept("GET", "**/api/v1/admin/tracking/stats*", {
		statusCode: 200,
		body: {
			success: true,
			data: { total: 5, active: 3, done: 1, archived: 1 },
		},
	});
	cy.intercept("GET", "**/api/v1/admin/tracking?*", {
		statusCode: 200,
		body: {
			success: true,
			data: [],
			meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
		},
	});

	// Settings
	cy.intercept("GET", "**/api/v1/admin/settings*", {
		statusCode: 200,
		body: {
			success: true,
			data: {
				defaultFeeNyelem: 2000,
				dailyRate: { CH: 2250, KR: 12, TH: 450, JP: 110 },
				penaltyPerDay: 2000,
				deadlineBatchHours: 24,
				deadlineTaxHours: 72,
				taxRatePcChThJp: 7000,
				taxRatePcKr: 6000,
				maxStorageDays: 60,
				csContact: "WA 0812-3456-7890",
				feeRekapTiers: [{ min_pcs: 1, max_pcs: 1, fee: 2000, label: "1 pc" }],
			},
		},
	});
}
