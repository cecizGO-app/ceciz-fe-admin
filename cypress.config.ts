import { defineConfig } from "cypress";

export default defineConfig({
	e2e: {
		baseUrl: process.env.CYPRESS_BASE_URL || "http://localhost:5173",
		specPattern: "cypress/e2e/**/*.cy.ts",
		supportFile: "cypress/support/e2e.ts",
		video: false,
		screenshotOnRunFailure: true,
		viewportWidth: 1440,
		viewportHeight: 900,
		defaultCommandTimeout: 10000,
		requestTimeout: 15000,
	},
});
