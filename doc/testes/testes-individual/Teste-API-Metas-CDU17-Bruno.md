# Scripts do Postman - Teste de API: Metas Financeiras (CDU 17)

**Categoria:** Testes Automatizados | **Módulo:** Backend (Spring Boot) | **Caso de Uso:** CDU 17 — Manter Meta | **Autor:** Bruno Dias

Endpoints (`MetaController`, prefixo `/v1/metas`): `GET /metas/tipos`, `POST /metas`, `GET /metas`, `GET /metas/{id}`, `PUT /metas/{id}`, `DELETE /metas/{id}`, `POST /metas/{id}/aportes`, `GET /metas/{id}/aportes`.

Para cada requisição: crie-a no Postman com o método, URL, body e autenticação indicados (aba **Authorization**), e cole os scripts em **Scripts → Pre-request** e **Post-response** (ou **Tests**). Execute **na ordem**: os passos dependem de variáveis gravadas pelos anteriores.

**Variáveis de environment:** `baseUrl` (`http://localhost:8081/api/v1` via Docker/Nginx ou `http://localhost:8080/api/v1` direto no Spring Boot), `emailA`, `passwordA`, `emailB`, `passwordB` (dois usuários descartáveis, papel `USUARIO`, sem família em comum), `token`, `tokenB`, `contaIdA`, `contaIdB`, `metaId`, `metaComInicialId`, `metaGastoId`, `nomeMeta`, `nomeLongo`, `dataFutura`, `dataPassada` (as demais começam vazias).

**Regras de negócio (`MetaDTO`, `AporteMetaDTO`, `MetaService`):**
- `nome`: obrigatório (`@NotBlank`), entre 3 e 50 caracteres.
- `valor`: obrigatório (`@NotNull`), positivo (`@Positive`).
- `dataLimite`: opcional, mas se informada deve ser no futuro (`@Future`).
- `tipoMeta`: obrigatório (`@NotNull`), valores válidos: `POUPANCA`, `GASTO`, `DIVIDA`.
- `valorInicial`: opcional; em metas `POUPANCA`/`DIVIDA` com `valorInicial > 0`, cria automaticamente um `AporteMeta` inicial (`"Saldo inicial já guardado"`).
- `POST /metas/{id}/aportes`: `valor` obrigatório e positivo; `observacao` ≤ 255 caracteres; bloqueado em metas do tipo `GASTO` (`400 Bad Request`); ao atingir `valorAtual >= valorTotal`, muda o status para `CONCLUIDA`.
- **Isolamento (IDOR):** metas privadas só podem ser acessadas, editadas, excluídas ou receber aportes pelo próprio dono (ou membro da mesma família se `familiar = true`); terceiros recebem `404 Not Found`.

> Os testes verificam o comportamento **esperado pela especificação e pelo contrato da API**. Casos marcados com **(A1–A8)** referenciam a seção **Achados da análise do código** ao final do documento.

---

## 0. Setup (login, datas e contas auxiliares)

### 0.1 Login — Usuário A (dono das metas)

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body (raw, JSON):**

```json
{
  "email": "{{emailA}}",
  "password": "{{passwordA}}"
}
```

**Pre-request:**

```javascript
var futuro = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
var passado = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
pm.environment.set("dataFutura", futuro);
pm.environment.set("dataPassada", passado);
pm.environment.set("nomeMeta", "Meta Postman " + Date.now());
pm.environment.set("nomeLongo", "M".repeat(51));
```

**Post-response / Tests:**

```javascript
pm.test("Status code é 200", function () { pm.response.to.have.status(200); });
pm.test("Resposta traz token válido", function () {
  var j = pm.response.json();
  pm.expect(j.token).to.be.a("string").and.not.empty;
  pm.environment.set("token", j.token);
});
pm.test("Tempo de resposta aceitável (< 2000ms)", function () {
  pm.expect(pm.response.responseTime).to.be.below(2000);
});
```

### 0.2 Login — Usuário B (terceiro, para testes de isolamento/IDOR)

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body (raw, JSON):**

```json
{
  "email": "{{emailB}}",
  "password": "{{passwordB}}"
}
```

**Post-response / Tests:**

```javascript
pm.test("Status code é 200", function () { pm.response.to.have.status(200); });
pm.test("Resposta traz tokenB válido", function () {
  var j = pm.response.json();
  pm.expect(j.token).to.be.a("string").and.not.empty;
  pm.environment.set("tokenB", j.token);
});
```

### 0.3 Capturar ou criar conta auxiliar do Usuário B (para teste de conta alheia)

- **Método e URL:** `POST {{baseUrl}}/contas`
- **Authorization:** Bearer Token = `{{tokenB}}`
- **Body (raw, JSON):**

```json
{
  "nome": "Conta Auxiliar B {{$timestamp}}",
  "saldo": 500.00,
  "cor": "#2563EB",
  "moeda": "BRL"
}
```

**Post-response / Tests:**

```javascript
pm.test("Conta auxiliar de B criada (201)", function () {
  pm.response.to.have.status(201);
  pm.environment.set("contaIdB", pm.response.json().id);
});
```

---

## 1. Catálogo de Tipos de Meta (`GET /metas/tipos`)

### 1.1 Listar tipos de meta disponíveis (sucesso)

- **Método e URL:** `GET {{baseUrl}}/metas/tipos`
- **Authorization:** Bearer Token = `{{token}}`

**Post-response / Tests:**

```javascript
pm.test("Status code é 200", function () { pm.response.to.have.status(200); });
pm.test("Content-Type é application/json", function () {
  pm.expect(pm.response.headers.get("Content-Type")).to.include("application/json");
});
pm.test("Retorna os 3 tipos de meta (POUPANCA, GASTO, DIVIDA)", function () {
  var lista = pm.response.json();
  pm.expect(lista).to.be.an("array").with.lengthOf(3);
  var ids = lista.map(function (item) { return item.id; });
  pm.expect(ids).to.include.members(["POUPANCA", "GASTO", "DIVIDA"]);
  lista.forEach(function (item) {
    pm.expect(item).to.have.property("nome").that.is.a("string").and.not.empty;
  });
});
```

### 1.2 Listar tipos sem autenticação

- **Método e URL:** `GET {{baseUrl}}/metas/tipos`
- **Authorization:** No Auth

**Post-response / Tests:**

```javascript
pm.test("Bloqueado sem token (401 ou 403)", function () {
  pm.expect(pm.response.code).to.be.oneOf([401, 403]);
});
```

---

## 2. Criar Meta (`POST /metas`)

### 2.1 Criar meta do tipo `POUPANCA` (sucesso)

- **Método e URL:** `POST {{baseUrl}}/metas`
- **Authorization:** Bearer Token = `{{token}}`
- **Body (raw, JSON):**

```json
{
  "nome": "{{nomeMeta}}",
  "descricao": "Reserva para imprevistos",
  "valor": 1000.00,
  "fotoUrl": null,
  "dataLimite": "{{dataFutura}}",
  "tipoMeta": "POUPANCA",
  "contaId": null,
  "categoriaId": null,
  "familiar": false,
  "valorInicial": 0.00
}
```

**Post-response / Tests:**

```javascript
pm.test("Status code é 201 Created", function () { pm.response.to.have.status(201); });
pm.test("Retorna campos obrigatórios e valores coerentes", function () {
  var j = pm.response.json();
  pm.expect(j.id).to.be.a("number");
  pm.expect(j.nome).to.eql(pm.environment.get("nomeMeta"));
  pm.expect(j.valorTotal).to.eql(1000);
  pm.expect(j.valorAtual).to.eql(0);
  pm.expect(j.tipoMeta).to.eql("POUPANCA");
  pm.expect(j.status).to.eql("EM_ANDAMENTO");
  pm.expect(j.progresso).to.eql(0);
  pm.expect(j.familiar).to.eql(false);
  pm.environment.set("metaId", j.id);
});
```

### 2.2 Criar meta `POUPANCA` com `valorInicial > 0` (gera aporte inicial automático)

- **Método e URL:** `POST {{baseUrl}}/metas`
- **Authorization:** Bearer Token = `{{token}}`
- **Body (raw, JSON):**

```json
{
  "nome": "Viagem Férias",
  "descricao": "Já com saldo inicial",
  "valor": 2000.00,
  "dataLimite": "{{dataFutura}}",
  "tipoMeta": "POUPANCA",
  "familiar": false,
  "valorInicial": 500.00
}
```

**Post-response / Tests:**

```javascript
pm.test("Status code é 201 Created", function () { pm.response.to.have.status(201); });
pm.test("Valor atual inicia em 500 e progresso em 25%", function () {
  var j = pm.response.json();
  pm.expect(j.valorAtual).to.eql(500);
  pm.expect(j.progresso).to.eql(25);
  pm.expect(j.status).to.eql("EM_ANDAMENTO");
  pm.environment.set("metaComInicialId", j.id);
});
```

### 2.3 Criar meta do tipo `GASTO` (teto de gastos)

- **Método e URL:** `POST {{baseUrl}}/metas`
- **Authorization:** Bearer Token = `{{token}}`
- **Body (raw, JSON):**

```json
{
  "nome": "Teto Alimentação",
  "descricao": "Limite mensal",
  "valor": 800.00,
  "dataLimite": "{{dataFutura}}",
  "tipoMeta": "GASTO",
  "familiar": false,
  "valorInicial": 200.00
}
```

**Post-response / Tests:**

```javascript
pm.test("Status code é 201 Created", function () { pm.response.to.have.status(201); });
pm.test("Meta GASTO ignora valorInicial e calcula despesas reais", function () {
  var j = pm.response.json();
  pm.expect(j.tipoMeta).to.eql("GASTO");
  pm.expect(j.valorTotal).to.eql(800);
  pm.environment.set("metaGastoId", j.id);
});
```

### 2.4 Criar meta sem autenticação / token inválido

- **Método e URL:** `POST {{baseUrl}}/metas`
- **Authorization:** No Auth *(na 2ª variação, usar `Authorization: Bearer token_invalido_123`)*
- **Body:** `{ "nome": "Teste Auth", "valor": 100, "tipoMeta": "POUPANCA" }`

**Post-response / Tests:**

```javascript
pm.test("Bloqueado (401 ou 403)", function () {
  pm.expect(pm.response.code).to.be.oneOf([401, 403]);
});
```

### 2.5 Validações de entrada (`POST /metas` — uma requisição por linha)

- **Authorization:** Bearer Token = `{{token}}`

| Caso | Body | Esperado |
| :--- | :--- | :--- |
| Nome vazio | `{ "nome": "", "valor": 100, "tipoMeta": "POUPANCA" }` | `400` |
| Nome muito curto (< 3 chars) | `{ "nome": "AB", "valor": 100, "tipoMeta": "POUPANCA" }` | `400` |
| Nome muito longo (> 50 chars) | `{ "nome": "{{nomeLongo}}", "valor": 100, "tipoMeta": "POUPANCA" }` | `400` |
| Valor ausente | `{ "nome": "Sem Valor", "tipoMeta": "POUPANCA" }` | `400` |
| Valor zero | `{ "nome": "Valor Zero", "valor": 0, "tipoMeta": "POUPANCA" }` | `400` |
| Valor negativo | `{ "nome": "Valor Negativo", "valor": -50, "tipoMeta": "POUPANCA" }` | `400` |
| `tipoMeta` ausente | `{ "nome": "Sem Tipo", "valor": 100 }` | `400` |
| `tipoMeta` inválido | `{ "nome": "Tipo Invalido", "valor": 100, "tipoMeta": "CRYPTO" }` | `400` |
| `dataLimite` no passado | `{ "nome": "Prazo Passado", "valor": 100, "tipoMeta": "POUPANCA", "dataLimite": "{{dataPassada}}" }` | `400` |
| `valorInicial` negativo | `{ "nome": "Inicial Negativo", "valor": 100, "tipoMeta": "POUPANCA", "valorInicial": -10 }` | `400` *(A2)* |
| Sem body | *(vazio)* | `400` |

**Post-response / Tests (para todas as variações da tabela):**

```javascript
pm.test("Status code é 400 Bad Request", function () { pm.response.to.have.status(400); });
pm.test("Resposta é JSON válido", function () { pm.response.to.have.jsonBody(); });
```

### 2.6 Criar meta vinculada à conta de outro usuário ou conta inexistente

- **Método e URL:** `POST {{baseUrl}}/metas`
- **Authorization:** Bearer Token = `{{token}}`
- **Body (variação 1 — conta do Usuário B):** `{ "nome": "Meta Conta Alheia", "valor": 300, "tipoMeta": "POUPANCA", "contaId": {{contaIdB}} }`
- **Body (variação 2 — conta inexistente):** `{ "nome": "Meta Conta Inexistente", "valor": 300, "tipoMeta": "POUPANCA", "contaId": 999999 }`

**Post-response / Tests:**

```javascript
pm.test("Rejeita conta inexistente ou de terceiro com 404", function () {
  pm.response.to.have.status(404);
});
```

---

## 3. Consultar Metas (`GET /metas` e `GET /metas/{id}`)

### 3.1 Listar metas do Usuário A

- **Método e URL:** `GET {{baseUrl}}/metas`
- **Authorization:** Bearer Token = `{{token}}`

**Post-response / Tests:**

```javascript
pm.test("Status code é 200", function () { pm.response.to.have.status(200); });
pm.test("Lista contém as metas criadas pelo Usuário A", function () {
  var lista = pm.response.json();
  pm.expect(lista).to.be.an("array");
  var ids = lista.map(function (m) { return m.id; });
  pm.expect(ids).to.include(pm.environment.get("metaId"));
  pm.expect(ids).to.include(pm.environment.get("metaComInicialId"));
  pm.expect(ids).to.include(pm.environment.get("metaGastoId"));
});
```

### 3.2 Buscar meta por ID (dono)

- **Método e URL:** `GET {{baseUrl}}/metas/{{metaId}}`
- **Authorization:** Bearer Token = `{{token}}`

**Post-response / Tests:**

```javascript
pm.test("Status code é 200", function () { pm.response.to.have.status(200); });
pm.test("Retorna a meta solicitada", function () {
  var j = pm.response.json();
  pm.expect(j.id).to.eql(pm.environment.get("metaId"));
  pm.expect(j.nome).to.eql(pm.environment.get("nomeMeta"));
});
```

### 3.3 Buscar meta inexistente

- **Método e URL:** `GET {{baseUrl}}/metas/999999`
- **Authorization:** Bearer Token = `{{token}}`

**Post-response / Tests:**

```javascript
pm.test("Status code é 404 Not Found", function () { pm.response.to.have.status(404); });
```

### 3.4 Isolamento (IDOR) — Usuário B tenta consultar meta privada do Usuário A

- **Método e URL:** `GET {{baseUrl}}/metas/{{metaId}}`
- **Authorization:** Bearer Token = `{{tokenB}}`

**Post-response / Tests:**

```javascript
pm.test("Usuário B não consegue visualizar meta privada de A (404)", function () {
  pm.response.to.have.status(404);
});
```

---

## 4. Atualizar Meta (`PUT /metas/{id}`)

### 4.1 Atualizar meta do Usuário A (sucesso)

- **Método e URL:** `PUT {{baseUrl}}/metas/{{metaId}}`
- **Authorization:** Bearer Token = `{{token}}`
- **Body (raw, JSON):**

```json
{
  "nome": "Reserva Atualizada",
  "descricao": "Descrição atualizada via Postman",
  "valor": 1000.00,
  "fotoUrl": null,
  "dataLimite": "{{dataFutura}}",
  "tipoMeta": "POUPANCA",
  "contaId": null,
  "categoriaId": null,
  "familiar": false
}
```

**Post-response / Tests:**

```javascript
pm.test("Status code é 200", function () { pm.response.to.have.status(200); });
pm.test("Campos atualizados corretamente", function () {
  var j = pm.response.json();
  pm.expect(j.id).to.eql(pm.environment.get("metaId"));
  pm.expect(j.nome).to.eql("Reserva Atualizada");
  pm.expect(j.descricao).to.eql("Descrição atualizada via Postman");
});
```

### 4.2 Atualizar meta com dados inválidos (nome < 3 chars ou valor <= 0)

- **Método e URL:** `PUT {{baseUrl}}/metas/{{metaId}}`
- **Authorization:** Bearer Token = `{{token}}`
- **Body:** `{ "nome": "Ok", "valor": -10, "tipoMeta": "POUPANCA" }`

**Post-response / Tests:**

```javascript
pm.test("Status code é 400 Bad Request", function () { pm.response.to.have.status(400); });
```

### 4.3 Isolamento (IDOR) — Usuário B tenta editar meta privada do Usuário A

- **Método e URL:** `PUT {{baseUrl}}/metas/{{metaId}}`
- **Authorization:** Bearer Token = `{{tokenB}}`
- **Body:** `{ "nome": "Tentativa B", "valor": 500, "tipoMeta": "POUPANCA" }`

**Post-response / Tests:**

```javascript
pm.test("Usuário B não pode editar meta de A (404)", function () {
  pm.response.to.have.status(404);
});
```

---

## 5. Aportes em Metas (`POST /metas/{id}/aportes` e `GET /metas/{id}/aportes`)

### 5.1 Registrar 1º aporte de 50% (R$ 500,00 na meta de R$ 1.000,00)

- **Método e URL:** `POST {{baseUrl}}/metas/{{metaId}}/aportes`
- **Authorization:** Bearer Token = `{{token}}`
- **Body (raw, JSON):**

```json
{
  "valor": 500.00,
  "contaOrigemId": null,
  "observacao": "Primeiro aporte - marco 50%"
}
```

**Post-response / Tests:**

```javascript
pm.test("Status code é 201 Created", function () { pm.response.to.have.status(201); });
pm.test("Dados do aporte corretos", function () {
  var j = pm.response.json();
  pm.expect(j.id).to.be.a("number");
  pm.expect(j.metaId).to.eql(pm.environment.get("metaId"));
  pm.expect(j.valor).to.eql(500);
  pm.expect(j.observacao).to.eql("Primeiro aporte - marco 50%");
  pm.expect(j.dataAporte).to.be.a("string").and.not.empty;
});
```

### 5.2 Registrar 2º aporte completando 100% (R$ 500,00) e validar conclusão

- **Método e URL:** `POST {{baseUrl}}/metas/{{metaId}}/aportes`
- **Authorization:** Bearer Token = `{{token}}`
- **Body (raw, JSON):**

```json
{
  "valor": 500.00,
  "contaOrigemId": null,
  "observacao": "Aporte final - conclusão"
}
```

**Post-response / Tests:**

```javascript
pm.test("Status code é 201 Created", function () { pm.response.to.have.status(201); });
```

### 5.3 Conferir que a meta atingiu `CONCLUIDA` e `progresso = 100`

- **Método e URL:** `GET {{baseUrl}}/metas/{{metaId}}`
- **Authorization:** Bearer Token = `{{token}}`

**Post-response / Tests:**

```javascript
pm.test("Status code é 200", function () { pm.response.to.have.status(200); });
pm.test("Meta atualizada para valorAtual = 1000, progresso = 100 e status CONCLUIDA", function () {
  var j = pm.response.json();
  pm.expect(j.valorAtual).to.eql(1000);
  pm.expect(j.progresso).to.eql(100);
  pm.expect(j.status).to.eql("CONCLUIDA");
});
```

### 5.4 Listar histórico de aportes da meta (`GET /metas/{id}/aportes`)

- **Método e URL:** `GET {{baseUrl}}/metas/{{metaId}}/aportes`
- **Authorization:** Bearer Token = `{{token}}`

**Post-response / Tests:**

```javascript
pm.test("Status code é 200", function () { pm.response.to.have.status(200); });
pm.test("Retorna os 2 aportes registrados em ordem decrescente", function () {
  var lista = pm.response.json();
  pm.expect(lista).to.be.an("array").with.lengthOf(2);
  pm.expect(lista[0].observacao).to.eql("Aporte final - conclusão");
  pm.expect(lista[1].observacao).to.eql("Primeiro aporte - marco 50%");
});
```

### 5.5 Conferir aporte inicial automático na meta criada com `valorInicial > 0`

- **Método e URL:** `GET {{baseUrl}}/metas/{{metaComInicialId}}/aportes`
- **Authorization:** Bearer Token = `{{token}}`

**Post-response / Tests:**

```javascript
pm.test("Status code é 200", function () { pm.response.to.have.status(200); });
pm.test("Contém 1 aporte automático de R$ 500,00", function () {
  var lista = pm.response.json();
  pm.expect(lista).to.be.an("array").with.lengthOf(1);
  pm.expect(lista[0].valor).to.eql(500);
  pm.expect(lista[0].observacao).to.eql("Saldo inicial já guardado");
});
```

### 5.6 Tentar registrar aporte em meta do tipo `GASTO` (regra de negócio)

- **Método e URL:** `POST {{baseUrl}}/metas/{{metaGastoId}}/aportes`
- **Authorization:** Bearer Token = `{{token}}`
- **Body:** `{ "valor": 100.00, "observacao": "Não deve ser aceito" }`

**Post-response / Tests:**

```javascript
pm.test("Status code é 400 Bad Request (BusinessException)", function () {
  pm.response.to.have.status(400);
});
pm.test("Mensagem informa que metas de teto de gasto não aceitam aportes manuais", function () {
  pm.expect(pm.response.text().toLowerCase()).to.include("teto de gasto");
});
```

### 5.7 Validações de aporte (`POST /metas/{{metaId}}/aportes`)

| Caso | Body | Esperado |
| :--- | :--- | :--- |
| Valor ausente | `{ "observacao": "Sem valor" }` | `400` |
| Valor zero | `{ "valor": 0 }` | `400` |
| Valor negativo | `{ "valor": -25.00 }` | `400` |
| `contaOrigemId` de outro usuário (`{{contaIdB}}`) | `{ "valor": 10.00, "contaOrigemId": {{contaIdB}} }` | `404` |
| `contaOrigemId` inexistente | `{ "valor": 10.00, "contaOrigemId": 999999 }` | `404` |

**Post-response / Tests:** ajustar o status esperado (`400` ou `404`) conforme a linha da tabela.

### 5.8 Isolamento (IDOR) — Usuário B tenta aportar ou listar aportes da meta de A

- **Requisição 1:** `POST {{baseUrl}}/metas/{{metaId}}/aportes` | Bearer `{{tokenB}}` | Body: `{ "valor": 10.00 }`
- **Requisição 2:** `GET {{baseUrl}}/metas/{{metaId}}/aportes` | Bearer `{{tokenB}}`

**Post-response / Tests (ambas):**

```javascript
pm.test("Usuário B bloqueado com 404", function () {
  pm.response.to.have.status(404);
});
```

---

## 6. Excluir Meta (`DELETE /metas/{id}`) e Limpeza

### 6.1 Isolamento (IDOR) — Usuário B tenta excluir meta privada do Usuário A

- **Método e URL:** `DELETE {{baseUrl}}/metas/{{metaId}}`
- **Authorization:** Bearer Token = `{{tokenB}}`

**Post-response / Tests:**

```javascript
pm.test("Usuário B não pode excluir meta de A (404)", function () {
  pm.response.to.have.status(404);
});
```

### 6.2 Excluir meta sem aportes (`metaGastoId`)

- **Método e URL:** `DELETE {{baseUrl}}/metas/{{metaGastoId}}`
- **Authorization:** Bearer Token = `{{token}}`

**Post-response / Tests:**

```javascript
pm.test("Status code é 204 No Content", function () { pm.response.to.have.status(204); });
```

### 6.3 Confirmar que a meta excluída não existe mais

- **Método e URL:** `GET {{baseUrl}}/metas/{{metaGastoId}}`
- **Authorization:** Bearer Token = `{{token}}`

**Post-response / Tests:**

```javascript
pm.test("Status code é 404 Not Found após exclusão", function () {
  pm.response.to.have.status(404);
});
```

### 6.4 Excluir meta com aportes registrados (`metaId` e `metaComInicialId`)

- **Método e URL:** `DELETE {{baseUrl}}/metas/{{metaId}}` *(repetir para `{{metaComInicialId}}`)*
- **Authorization:** Bearer Token = `{{token}}`

**Post-response / Tests:**

```javascript
// Ver Achado A7: se a FK de aporte_meta no banco não tiver ON DELETE CASCADE,
// esta requisição pode falhar com 409/500 em vez de 204.
pm.test("Status code é 204 No Content", function () { pm.response.to.have.status(204); });
```

---

## Achados da análise do código

Análise realizada diretamente sobre `MetaController`, `MetaService`, `MetaDTO`, `AporteMetaDTO`, `Meta` e `ApiExceptionHandler`.

| # | Achado | Localização | Impacto nos testes / API |
| :--- | :--- | :--- | :--- |
| **A1** | **`categoriaId` inexistente é ignorado silenciosamente.** | `MetaService.java` (L101 e L155) | `tipoCategoriaRepository.findById(...).orElse(null)` grava `categoria = null` e devolve `201/200` em vez de `404/400`. |
| **A2** | **`valorInicial` negativo não é validado.** | `MetaDTO.java` (L53 e L68–72) | Falta `@PositiveOrZero` em `valorInicial`. Enviar `-10` retorna `201` zerando `valorAtual = 0.00` em vez de `400`. |
| **A3** | **`valorInicial >= valor` já nasce concluída só em memória.** | `MetaService.java` (L111 e L414–415) | `criar()` persiste `EM_ANDAMENTO`, mas `montarResponseComProgresso()` retorna `CONCLUIDA` sem disparar notificação de meta atingida nem persistir o status. |
| **A4** | **Aporte permitido em meta já `CONCLUIDA`, `EXPIRADA` ou `CANCELADA`.** | `MetaService.java` (L193–196) | `registrarAporte()` bloqueia apenas `TipoMeta.GASTO`, permitindo ultrapassar 100% em metas encerradas. |
| **A5** | **Aporte com `contaOrigemId` não verifica saldo suficiente.** | `MetaService.java` (L211–213) | Debita `contaOrigem.getSaldo().subtract(dto.valor())` diretamente, podendo deixar a conta de origem negativa sem lançar `SaldoInsuficienteException`. |
| **A6** | **`familiar: true` sem família é ignorado silenciosamente.** | `MetaService.java` (L113–115) | Quando `usuario.getFamilia() == null`, a meta é salva como individual (`familiar: false`) com `201` sem erro ou aviso. |
| **A7** | **Exclusão de meta com aportes depende de cascata no banco.** | `Meta.java` e `MetaService.java` (L183) | `Meta` não possui mapeamento `@OneToMany(..., cascade = CascadeType.ALL, orphanRemoval = true)` para `AporteMeta`; caso o schema não tenha `ON DELETE CASCADE`, o `DELETE` em meta com aportes pode falhar com erro de integridade. |
| **A8** | **Isolamento entre usuários (IDOR) bem protegido.** | `MetaService.java` (L369–377) | `validarAcessoMeta()` lança `MetaNaoEncontradaException` (`404`) em todos os endpoints (`GET`, `PUT`, `DELETE`, `POST/GET aportes`), evitando vazamento de existência de IDs de terceiros. |

