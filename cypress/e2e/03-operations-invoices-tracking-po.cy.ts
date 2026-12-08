describe("03 - Verification, Invoices, Tracking, Tax, WH Invoices & PO Album", () => {
	it("Renders Verifikasi Pembayaran (/verification)", () => {
		cy.loginAs("OWNER", "/verification");
		cy.location("pathname").should("eq", "/verification");
		cy.get("main").should("be.visible");
	});

	it("Renders Rekapan Jajan / Invoices (/rekapan-jajan)", () => {
		cy.loginAs("OWNER", "/rekapan-jajan");
		cy.location("pathname").should("eq", "/rekapan-jajan");
		cy.get("main").should("be.visible");
	});

	it("Renders Tracking Barang (/tracking)", () => {
		cy.loginAs("OWNER", "/tracking");
		cy.location("pathname").should("eq", "/tracking");
		cy.get("main").should("be.visible");
	});

	it("Renders Tagihan Tax (/tax)", () => {
		cy.loginAs("OWNER", "/tax");
		cy.location("pathname").should("eq", "/tax");
		cy.get("main").should("be.visible");
	});

	it("Renders Tagihan WH / PC (/tagihan-pc)", () => {
		cy.loginAs("OWNER", "/tagihan-pc");
		cy.location("pathname").should("eq", "/tagihan-pc");
		cy.get("main").should("be.visible");
	});

	it("Renders PO Album / CO Web (/po-album)", () => {
		cy.loginAs("OWNER", "/po-album");
		cy.location("pathname").should("eq", "/po-album");
		cy.get("main").should("be.visible");
	});
});
