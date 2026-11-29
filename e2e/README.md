# Testes E2E (Cypress) — Na Ponta do Lápis

Suíte enxuta para validar a integração ponta a ponta entre **Frontend (Angular) → Proxy Reverso (Nginx) → Backend (Spring Boot / Tomcat)** sob **HTTPS** (ou ambiente Docker local).

## 1. Configurar credenciais de teste (arquivo local ignorado pelo Git)

Copie o arquivo de exemplo e preencha com uma conta válida do ambiente que vai testar:

```bash
cp e2e/cypress.env.json.example e2e/cypress.env.json
```

Edite `e2e/cypress.env.json`:
```json
{
  "USER_EMAIL": "seu-email-de-teste@dominio.com",
  "USER_PASSWORD": "sua-senha-de-teste"
}
```

> `e2e/cypress.env.json` está no `.gitignore` e é lido automaticamente pelo Cypress.

## 2. Executar com Docker (zero dependências locais)

### Contra Homologação (HTTPS com CA)
```bash
docker run --rm \
  -v "$PWD/e2e:/e2e" -w /e2e \
  -e CYPRESS_BASE_URL=https://homolog.napontadolapis.app \
  cypress/included:14.3.1
```

### Contra Stack Docker Local (`http://localhost:8081`)
```bash
docker run --rm --network host \
  -v "$PWD/e2e:/e2e" -w /e2e \
  -e CYPRESS_BASE_URL=http://localhost:8081 \
  cypress/included:14.3.1
```

## 3. Executar com Node local
```bash
cd e2e
npm install
npm run e2e:homolog
```
