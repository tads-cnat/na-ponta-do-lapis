# Testes E2E (Cypress) — Na Ponta do Lápis

Suíte enxuta para validar a integração ponta a ponta entre **Frontend (Angular) → Proxy Reverso (Nginx) → Backend (Spring Boot / Tomcat)** sob **HTTPS** (ou ambiente Docker local).

## Execução com Docker (zero dependências locais)

### Contra Homologação (HTTPS com CA)
```bash
docker run --rm \
  -v "$PWD/e2e:/e2e" -w /e2e \
  -e CYPRESS_BASE_URL=https://homolog.napontadolapis.app \
  -e CYPRESS_USER_EMAIL=seu-email-de-teste@dominio.com \
  -e CYPRESS_USER_PASSWORD=sua-senha-de-teste \
  cypress/included:14.3.1
```

### Contra Stack Docker Local (`http://localhost:8081`)
```bash
docker run --rm --network host \
  -v "$PWD/e2e:/e2e" -w /e2e \
  -e CYPRESS_BASE_URL=http://localhost:8081 \
  cypress/included:14.3.1
```

## Execução com Node local
```bash
cd e2e
npm install
npm run e2e:homolog
```

> Os testes autenticados rodam automaticamente quando `CYPRESS_USER_EMAIL` e `CYPRESS_USER_PASSWORD` são informados (sem credenciais fixas no repositório).

