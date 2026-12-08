import "./commands";

afterEach(function () {
	const testTitle =
		this.currentTest?.title
			?.replace(/[^a-zA-Z0-9_-]+/g, "_")
			.slice(0, 60) || "test";
	const state = this.currentTest?.state || "done";
	cy.screenshot(`${state}-${testTitle}`);
});
