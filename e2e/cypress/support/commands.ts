declare global {
  namespace Cypress {
    interface Chainable {
      loginUi(email: string, password: string): Chainable<void>;
    }
  }
}

Cypress.Commands.add('loginUi', (email: string, password: string) => {
  cy.intercept('POST', '**/auth/login').as('loginRequest');
  cy.intercept('GET', '**/usuario/me').as('meRequest');

  cy.visit('/login');
  cy.get('app-login #email').should('be.visible').clear().type(email);
  cy.get('app-login #password input').should('be.visible').clear().type(password, { log: false });
  cy.get('app-login button[type="submit"]').should('not.be.disabled').click();

  cy.wait('@loginRequest').its('response.statusCode').should('eq', 200);
  cy.url().should('include', '/app/');
  cy.wait('@meRequest').its('response.statusCode').should('eq', 200);
});

export {};

