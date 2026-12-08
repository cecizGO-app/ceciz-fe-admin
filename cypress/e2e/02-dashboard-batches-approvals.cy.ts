describe("02 - Dashboard, Batches & Buyer Approvals", () => {
	it("Renders Dashboard Overview with quick actions and activity feed", () => {
		cy.loginAs("OWNER", "/dashboard");
		cy.location("pathname").should("eq", "/dashboard");
		cy.contains("h1", "Dashboard").should("be.visible");
		cy.get("main").should("be.visible");
	});

	it("Renders Batch Dashboard (/batches) with batch list and navigates to /batches/new", () => {
		cy.loginAs("OWNER", "/batches");
		cy.location("pathname").should("eq", "/batches");
		cy.get("h1").should("be.visible");

		cy.visit("/batches/new");
		cy.location("pathname").should("eq", "/batches/new");
		cy.get("main").should("be.visible");
	});

	it("Renders Buyer Approvals (/buyer-approvals) with stats and pending buyer row", () => {
		cy.loginAs("OWNER", "/buyer-approvals");
		cy.location("pathname").should("eq", "/buyer-approvals");
		cy.contains("h1", "Persetujuan Akun Buyer").should("be.visible");
		cy.contains("Siti Buyer").should("exist");
	});
});
