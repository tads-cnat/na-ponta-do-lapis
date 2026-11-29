declare global {
  namespace Cypress {
    interface Chainable {
      getByTestId(testId: string): Chainable<JQuery<HTMLElement>>;
      loginUi(email: string, password: string): Chainable<void>;
    }
  }
}

Cypress.Commands.add('getByTestId', (testId: string) => {
  return cy.get(`[data-test="${testId}"]`);
});

Cypress.Commands.add('loginUi', (email: string, password: string) => {
  cy.intercept('POST', '**/auth/login').as('loginRequest');
  cy.intercept('GET', '**/usuario/me').as('meRequest');

  cy.visit('/login');
  cy.getByTestId('login-email').should('be.visible').clear().type(email);
  cy.getByTestId('login-password').find('input').should('be.visible').clear().type(password, { log: false });
  cy.getByTestId('login-submit').find('button').should('not.be.disabled').click();

  cy.wait('@loginRequest').its('response.statusCode').should('eq', 200);
  cy.url().should('include', '/app/');
  cy.wait('@meRequest').its('response.statusCode').should('eq', 200);
});

export {};
