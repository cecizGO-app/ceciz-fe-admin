import { type MockRole, setupAdminApiMocks } from "./api-mocks";

declare global {
	namespace Cypress {
		interface Chainable {
			loginAs(role?: MockRole, path?: string): Chainable<void>;
		}
	}
}

Cypress.Commands.add("loginAs", (role: MockRole = "OWNER", path = "/dashboard") => {
	setupAdminApiMocks(role);
	cy.visit(path);
});
