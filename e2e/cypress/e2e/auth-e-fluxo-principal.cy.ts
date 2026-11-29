describe('Fluxo E2E: Autenticação e Navegação Frontend <-> Backend', () => {
  it('rejeita credenciais inválidas via proxy /api/v1/auth/login sem liberar acesso interno', () => {
    cy.intercept('POST', '**/auth/login').as('loginInvalido');

    cy.visit('/login');
    cy.getByTestId('login-email').should('be.visible').type('usuario.inexistente@napontadolapis.test');
    cy.getByTestId('login-password').find('input').should('be.visible').type('SenhaInvalida123!', { log: false });
    cy.getByTestId('login-submit').find('button').should('not.be.disabled').click();

    cy.wait('@loginInvalido').its('response.statusCode').should('be.oneOf', [401, 403]);
    cy.url().should('include', '/login');
  });

  it('autentica via UI e consome endpoints protegidos (dashboard, contas e transações)', function () {
    const email = Cypress.env('USER_EMAIL') as string;
    const password = Cypress.env('USER_PASSWORD') as string;

    if (!email || !password) {
      this.skip();
    }

    cy.intercept('GET', '**/categorias').as('categoriasRequest');
    cy.loginUi(email, password);

    cy.visit('/app/contas');
    cy.url().should('include', '/app/contas');

    cy.visit('/app/transacoes');
    cy.url().should('include', '/app/transacoes');
    cy.wait('@categoriasRequest').its('response.statusCode').should('eq', 200);
  });
});
