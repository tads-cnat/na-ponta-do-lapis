describe('Infraestrutura: HTTPS, Nginx e Proxy Reverso -> Backend (Tomcat)', () => {
  it('serve o frontend SPA com headers de segurança do Nginx', () => {
    cy.request('/').then((response) => {
      expect(response.status).to.eq(200);
      expect(response.headers['content-type']).to.include('text/html');
      expect(response.headers['x-frame-options']).to.eq('SAMEORIGIN');
      expect(response.headers['x-content-type-options']).to.eq('nosniff');
      expect(response.headers['referrer-policy']).to.eq('strict-origin-when-cross-origin');
    });
  });

  it('encaminha /api/actuator/health pelo proxy reverso Nginx até o Spring Boot/Tomcat', () => {
    cy.request('/api/actuator/health').then((response) => {
      expect(response.status).to.eq(200);
      expect(response.body).to.have.property('status', 'UP');
    });
  });

  it('mantém fallback de rotas SPA (/login) sem 404 e respeita HTTPS quando aplicável', () => {
    const baseUrl = Cypress.config('baseUrl') || '';
    cy.visit('/login');

    if (baseUrl.startsWith('https://')) {
      cy.location('protocol').should('eq', 'https:');
    }

    cy.getByTestId('login-titulo').should('be.visible').and('contain.text', 'Entrar');
    cy.getByTestId('login-email').should('be.visible');
    cy.getByTestId('login-password').find('input').should('be.visible');
  });
});
