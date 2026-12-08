describe("01 - Auth, Session Guards & Role-Based Access Control", () => {
	it("Redirects unauthenticated user to /login and shows Google OAuth button", () => {
		cy.loginAs(null, "/dashboard");
		cy.location("pathname").should("eq", "/login");
		cy.contains("Ceciz GO Admin").should("be.visible");
		cy.contains("button", "Lanjutkan dengan Google").should("be.visible");
	});

	it("Rejects BUYER role with Akses Ditolak alert on /login", () => {
		cy.loginAs("BUYER", "/dashboard");
		cy.location("pathname").should("eq", "/login");
		cy.get('[role="alert"]')
			.should("be.visible")
			.and("contain.text", "Akses Ditolak");
	});

	it("Allows OWNER session to access /dashboard and OWNER-only routes", () => {
		cy.loginAs("OWNER", "/dashboard");
		cy.location("pathname").should("eq", "/dashboard");
		cy.contains("Aurel (Owner)").should("be.visible");

		cy.visit("/settings");
		cy.location("pathname").should("eq", "/settings");

		cy.visit("/roles-permissions");
		cy.location("pathname").should("eq", "/roles-permissions");

		cy.visit("/audit-log");
		cy.location("pathname").should("eq", "/audit-log");
	});

	it("Enforces RBAC for STAFF: blocks OWNER-only and unpermitted routes", () => {
		cy.loginAs("STAFF", "/dashboard");
		cy.location("pathname").should("eq", "/dashboard");
		cy.wait("@getPermissions");

		// OWNER-only routes should redirect back to /dashboard
		cy.visit("/settings");
		cy.location("pathname").should("eq", "/dashboard");

		cy.visit("/cashflow");
		cy.location("pathname").should("eq", "/dashboard");

		cy.visit("/roles-permissions");
		cy.location("pathname").should("eq", "/dashboard");

		// Permitted route for STAFF (batch.view = true)
		cy.visit("/batches");
		cy.location("pathname").should("eq", "/batches");
	});
});
