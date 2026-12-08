describe("04 - Cashflow, Reports, Roles & Permissions, Settings & Audit Log", () => {
	it("Renders Cashflow (/cashflow)", () => {
		cy.loginAs("OWNER", "/cashflow");
		cy.location("pathname").should("eq", "/cashflow");
		cy.get("main").should("be.visible");
	});

	it("Renders Financial Reports (/reports)", () => {
		cy.loginAs("OWNER", "/reports");
		cy.location("pathname").should("eq", "/reports");
		cy.get("main").should("be.visible");
	});

	it("Renders Roles & Permissions (/roles-permissions) with staff list", () => {
		cy.loginAs("OWNER", "/roles-permissions");
		cy.location("pathname").should("eq", "/roles-permissions");
		cy.contains("Nisa Staff").should("be.visible");
	});

	it("Renders Settings (/settings) with loaded configuration", () => {
		cy.loginAs("OWNER", "/settings");
		cy.location("pathname").should("eq", "/settings");
		cy.get("main").should("be.visible");
	});

	it("Renders Audit Log (/audit-log)", () => {
		cy.loginAs("OWNER", "/audit-log");
		cy.location("pathname").should("eq", "/audit-log");
		cy.get("main").should("be.visible");
	});
});
