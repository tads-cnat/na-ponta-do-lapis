export default {
  e2e: {
    baseUrl: process.env.CYPRESS_BASE_URL || 'https://homolog.napontadolapis.app',
    specPattern: 'cypress/e2e/**/*.cy.ts',
    supportFile: 'cypress/support/e2e.ts',
    viewportWidth: 1280,
    viewportHeight: 800,
    defaultCommandTimeout: 10000,
    requestTimeout: 15000,
    responseTimeout: 20000,
    video: false,
    screenshotOnRunFailure: true,
    retries: {
      runMode: 1,
      openMode: 0,
    },
    env: {
      USER_EMAIL: process.env.CYPRESS_USER_EMAIL || '',
      USER_PASSWORD: process.env.CYPRESS_USER_PASSWORD || '',
    },
  },
};
