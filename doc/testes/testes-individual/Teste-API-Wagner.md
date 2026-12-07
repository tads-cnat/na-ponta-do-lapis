# Scripts do Postman - CDU 01 (Login) e CDU 03 (Cadastro de Usuário)



## 1. CDU 01 - Login (POST /auth/login)

### 1.1 Fluxo principal - login com e-mail e senha válidos

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "email": "{{emailA}}",
  "password": "{{passwordA}}"
}
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 200 OK", function () { pm.response.to.have.status(200); });
pm.test("Content-Type é application/json", function () {
  pm.expect(pm.response.headers.get("Content-Type")).to.include("application/json");
});
pm.test("Resposta é um JSON válido", function () { pm.response.to.have.jsonBody(); });
pm.test("Resposta contém somente o campo token", function () {
  var j = pm.response.json();
  pm.expect(j).to.have.property("token");
  pm.expect(Object.keys(j)).to.eql(["token"]);
});
pm.test("token é um JWT do usuário logado, com expiração futura", function () {
  var t = pm.response.json().token;
  pm.expect(t).to.be.a("string").and.match(/^[\w-]+\.[\w-]+\.[\w-]+$/);
  var payload = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  pm.expect(payload.email).to.eql(pm.environment.get("emailA"));
  pm.expect(payload.exp * 1000).to.be.above(Date.now());
  pm.environment.set("tokenA", t);
});
pm.test("Tempo de resposta aceitável (< 2000ms)", function () {
  pm.expect(pm.response.responseTime).to.be.below(2000);
});
```

### 1.2 Fluxo principal - login por nome de usuário

O CDU 01 permite entrar com e-mail **ou** username. O campo JSON continua se chamando `email`.

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "email": "{{usernameA}}",
  "password": "{{passwordA}}"
}
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 200 OK", function () { pm.response.to.have.status(200); });
pm.test("Resposta traz o campo token (login por username)", function () {
  var j = pm.response.json();
  pm.expect(j.token, "token ausente: confira usernameA no Environment").to.be.a("string").and.not.empty;
});
pm.test("Tempo de resposta aceitável (< 2000ms)", function () {
  pm.expect(pm.response.responseTime).to.be.below(2000);
});
```

### 1.3 Fluxo principal - o token abre uma rota protegida

Prova a pós-condição do CDU: "usuário autenticado com token JWT válido".

- **Método e URL:** `GET {{baseUrl}}/usuario/me`
- **Authorization:** Bearer Token = {{tokenA}}

**Post-response / Tests:**
```javascript
pm.test("Status code é 200 OK", function () { pm.response.to.have.status(200); });
pm.test("Resposta é um JSON válido", function () { pm.response.to.have.jsonBody(); });
pm.test("O token pertence ao usuário que fez login", function () {
  pm.expect(pm.response.json().email).to.eql(pm.environment.get("emailA"));
});
pm.test("Resposta não expõe senha nem hash", function () {
  var j = pm.response.json();
  pm.expect(j).to.not.have.property("senha");
  pm.expect(j).to.not.have.property("password");
});
```

### 1.4 Fluxo principal - e-mail ausente

Na tela: "O e-mail é obrigatório". O `login` não usa `@Valid`; e-mail ausente vira credencial inválida.

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "password": "{{passwordA}}"
}
```

**Post-response / Tests:**
```javascript
pm.test("E-mail ausente é rejeitado com 400 ou 401 (nunca 200 nem 500)", function () {
  pm.expect(pm.response.code).to.be.oneOf([400, 401]);
});
pm.test("Resposta não traz token", function () {
  var j; try { j = pm.response.json(); } catch (e) { j = {}; }
  pm.expect(j).to.not.have.property("token");
});
```

### 1.5 Fluxo principal - senha ausente

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "email": "{{emailA}}"
}
```

**Post-response / Tests:**
```javascript
pm.test("Senha ausente é rejeitada com 400 ou 401 (nunca 200 nem 500)", function () {
  pm.expect(pm.response.code).to.be.oneOf([400, 401]);
});
pm.test("Resposta não traz token", function () {
  var j; try { j = pm.response.json(); } catch (e) { j = {}; }
  pm.expect(j).to.not.have.property("token");
});
```

### 1.6 Fluxo principal - e-mail com formato inválido

A API não valida o formato (o campo também aceita username), então `lucasgmail.com` é tratado como um username que não existe.

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "email": "lucasgmail.com",
  "password": "{{passwordA}}"
}
```

**Post-response / Tests:**
```javascript
pm.test("E-mail com formato inválido é rejeitado com 400 ou 401", function () {
  pm.expect(pm.response.code).to.be.oneOf([400, 401]);
});
pm.test("Resposta não traz token", function () {
  var j; try { j = pm.response.json(); } catch (e) { j = {}; }
  pm.expect(j).to.not.have.property("token");
});
```

### 1.7 Fluxo alternativo I - usuário inexistente

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "email": "naoexiste@gmail.com",
  "password": "123456"
}
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 401 Unauthorized", function () { pm.response.to.have.status(401); });
pm.test("Content-Type é application/json", function () {
  pm.expect(pm.response.headers.get("Content-Type")).to.include("application/json");
});
pm.test("Mensagem é 'Email ou senha inválido.'", function () {
  var j = pm.response.json();
  pm.expect(j.message).to.eql("Email ou senha inválido.");
  pm.environment.set("msgLoginInvalido", j.message);
});
pm.test("Resposta não traz token", function () {
  pm.expect(pm.response.json()).to.not.have.property("token");
});
```

### 1.8 Fluxo alternativo I - senha errada

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "email": "{{emailA}}",
  "password": "SenhaErrada1"
}
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 401 Unauthorized", function () { pm.response.to.have.status(401); });
pm.test("Mensagem é 'Email ou senha inválido.'", function () {
  pm.expect(pm.response.json().message).to.eql("Email ou senha inválido.");
});
pm.test("Mensagem é idêntica à de usuário inexistente (1.7)", function () {
  var esperada = pm.environment.get("msgLoginInvalido") || "Email ou senha inválido.";
  pm.expect(pm.response.json().message).to.eql(esperada);
});
pm.test("Resposta não traz token", function () {
  pm.expect(pm.response.json()).to.not.have.property("token");
});
```

### 1.9 Segurança - SQL Injection no login

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "email": "' OR '1'='1",
  "password": "' OR '1'='1"
}
```

**Post-response / Tests:**
```javascript
pm.test("API não quebra com Injeção SQL (não retorna 500)", function () {
  pm.expect(pm.response.code).to.not.eql(500);
  pm.expect(pm.response.code).to.be.oneOf([400, 401]);
});
pm.test("Injeção SQL não autentica (sem token)", function () {
  var j; try { j = pm.response.json(); } catch (e) { j = {}; }
  pm.expect(j).to.not.have.property("token");
});
```

### 1.10 Body ausente

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body:** none (sem body)

**Post-response / Tests:**
```javascript
pm.test("Body ausente retorna 400 (Bad Request)", function () {
  pm.response.to.have.status(400);
});
```

### 1.11 Rota protegida sem token

- **Método e URL:** `GET {{baseUrl}}/usuario/me`
- **Authorization:** No Auth

**Post-response / Tests:**
```javascript
pm.test("Sem token é bloqueado (401 ou 403)", function () {
  pm.expect(pm.response.code).to.be.oneOf([401, 403]);
});
```

### 1.12 Rota protegida com token inválido

- **Método e URL:** `GET {{baseUrl}}/usuario/me`
- **Authorization:** No Auth
- **Header extra:** `Authorization: Bearer token_invalido_123`

**Post-response / Tests:**
```javascript
pm.test("Token inválido é bloqueado (401 ou 403)", function () {
  pm.expect(pm.response.code).to.be.oneOf([401, 403]);
});
```

---

## 2. CDU 03 - Cadastro de Usuário (POST /auth/register)

### Script padrão da pasta (Pre-request da **pasta** "CDU 03", não de cada requisição)

Cole em **Folder → Scripts → Pre-request**. Ele roda antes de toda requisição da pasta: garante o `sufixo` da massa de dados e manda um IP diferente em cada chamada, para os testes de validação não esbarrarem no limite de 5 cadastros por IP.

```javascript
if (!pm.environment.get("sufixo")) {
  pm.environment.set("sufixo", Date.now().toString(36));
}
var ip = [10, 0, Math.floor(Math.random() * 255), 1 + Math.floor(Math.random() * 254)].join(".");
pm.request.headers.upsert({ key: "X-Forwarded-For", value: ip });
```

Corpo-padrão (as requisições abaixo trocam só o campo que cada caso testa):
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "maria{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

### 2.1 Fluxo principal - cadastrar usuário

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão

**Pre-request:**
```javascript
pm.environment.set("sufixo", Date.now().toString(36));
pm.environment.unset("tokenNovo");
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 200 (ou 201)", function () {
  pm.expect(pm.response.code).to.be.oneOf([200, 201]);
});
pm.test("Content-Type é application/json", function () {
  pm.expect(pm.response.headers.get("Content-Type")).to.include("application/json");
});
pm.test("Resposta é um JSON válido", function () { pm.response.to.have.jsonBody(); });
pm.test("Resposta contém message e requiresEmailVerification", function () {
  var j = pm.response.json();
  pm.expect(j.message).to.be.a("string").and.not.empty;
  pm.expect(j.requiresEmailVerification).to.be.a("boolean");
  pm.environment.set("exigeVerificacao", String(j.requiresEmailVerification));
});
pm.test("Resposta não devolve a senha enviada", function () {
  pm.expect(pm.response.text()).to.not.include("Senha1234");
});
pm.test("Tempo de resposta aceitável (< 2000ms)", function () {
  pm.expect(pm.response.responseTime).to.be.below(2000);
});
```

### 2.2 Fluxo principal - a conta nova consegue fazer login (pós-condição)

Se o backend tem `RESEND_API_KEY`, o cadastro exige confirmar o e-mail e o login deve devolver `403`. Sem a chave (ambiente local), o login funciona direto. O teste cobre os dois cenários.

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Senha1234"
}
```

**Post-response / Tests:**
```javascript
var exige = pm.environment.get("exigeVerificacao") === "true";
if (exige) {
  pm.test("E-mail não confirmado: 403 com emailNaoVerificado", function () {
    pm.response.to.have.status(403);
    pm.expect(pm.response.json().emailNaoVerificado).to.be.true;
  });
} else {
  pm.test("Status code é 200 OK", function () { pm.response.to.have.status(200); });
  pm.test("Login da conta recém-criada devolve token", function () {
    var j = pm.response.json();
    pm.expect(j.token).to.be.a("string").and.not.empty;
    pm.environment.set("tokenNovo", j.token);
  });
}
```

### 2.3 Fluxo principal - "Conta Principal" criada automaticamente

- **Método e URL:** `GET {{baseUrl}}/contas/me`
- **Authorization:** Bearer Token = {{tokenNovo}}

**Post-response / Tests:**
```javascript
if (!pm.environment.get("tokenNovo")) {
  pm.test.skip("Conta Principal criada (ignorado: o e-mail precisa ser confirmado antes do login)");
} else {
  pm.test("Status code é 200 OK", function () { pm.response.to.have.status(200); });
  pm.test("Resposta é uma lista com exatamente 1 conta", function () {
    pm.expect(pm.response.json()).to.be.an("array").with.lengthOf(1);
  });
  pm.test("A conta é a 'Conta Principal' em BRL com saldo zero", function () {
    var c = pm.response.json()[0] || {};
    pm.expect(c.nome).to.eql("Conta Principal");
    pm.expect(c.moeda).to.eql("BRL");
    pm.expect(Number(c.saldo)).to.eql(0);
  });
}
```

### 2.4 Fluxo principal - telefone é opcional

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "mariab{{sufixo}}",
  "email": "mariab.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 200 (ou 201)", function () {
  pm.expect(pm.response.code).to.be.oneOf([200, 201]);
});
pm.test("Cadastro sem telefone é aceito", function () {
  pm.expect(pm.response.json().message).to.be.a("string").and.not.empty;
});
```

### 2.5 Fluxo principal - nome ausente

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão **sem** `nomeCompleto`
```json
{
  "username": "maria{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 400 Bad Request", function () { pm.response.to.have.status(400); });
pm.test("Resposta é um JSON válido", function () { pm.response.to.have.jsonBody(); });
pm.test("Erro aponta o campo nomeCompleto", function () {
  pm.expect(pm.response.json()).to.have.property("nomeCompleto");
});
```

### 2.6 Fluxo principal - nome com menos de 3 caracteres

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão com `"nomeCompleto": "Jo"`
```json
{
  "nomeCompleto": "Jo",
  "username": "maria{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 400 Bad Request", function () { pm.response.to.have.status(400); });
pm.test("Erro aponta o campo nomeCompleto", function () {
  pm.expect(pm.response.json()).to.have.property("nomeCompleto");
});
```

### 2.7 Fluxo principal - nome com mais de 100 caracteres

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão com `"nomeCompleto": "{{nomeLongo}}"`
```json
{
  "nomeCompleto": "{{nomeLongo}}",
  "username": "maria{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Pre-request:**
```javascript
pm.environment.set("nomeLongo", "A".repeat(101));
```

**Post-response / Tests:**
```javascript
pm.test("Nome com 101 caracteres não é aceito (400, não 500)", function () {
  pm.expect(pm.response.code).to.not.eql(500);
  pm.response.to.have.status(400);
});
```

### 2.8 Fluxo principal - username ausente

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão **sem** `username`
```json
{
  "nomeCompleto": "Maria Souza",
  "telefone": "(84) 99999-9999",
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 400 Bad Request", function () { pm.response.to.have.status(400); });
pm.test("Erro aponta o campo username", function () {
  pm.expect(pm.response.json()).to.have.property("username");
});
```

### 2.9 Fluxo principal - username com menos de 5 caracteres

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão com `"username": "mari"`
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "mari",
  "telefone": "(84) 99999-9999",
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 400 Bad Request", function () { pm.response.to.have.status(400); });
pm.test("Erro aponta o campo username", function () {
  pm.expect(pm.response.json()).to.have.property("username");
});
```

### 2.10 Fluxo principal - username com mais de 100 caracteres

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão com `"username": "{{usernameLongo}}"`
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "{{usernameLongo}}",
  "telefone": "(84) 99999-9999",
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Pre-request:**
```javascript
pm.environment.set("usernameLongo", "u".repeat(101));
```

**Post-response / Tests:**
```javascript
pm.test("Username com 101 caracteres não é aceito (400, não 500)", function () {
  pm.expect(pm.response.code).to.not.eql(500);
  pm.response.to.have.status(400);
});
```

### 2.11 Fluxo principal - telefone com mais de 20 caracteres

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão com `"telefone": "{{telefoneLongo}}"`
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "maria{{sufixo}}",
  "telefone": "{{telefoneLongo}}",
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Pre-request:**
```javascript
pm.environment.set("telefoneLongo", "1".repeat(21));
```

**Post-response / Tests:**
```javascript
pm.test("Telefone com 21 caracteres não é aceito (400, não 500)", function () {
  pm.expect(pm.response.code).to.not.eql(500);
  pm.response.to.have.status(400);
});
```

### 2.12 Fluxo principal - e-mail ausente

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão **sem** `email`
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "maria{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 400 Bad Request", function () { pm.response.to.have.status(400); });
pm.test("Erro aponta o campo email", function () {
  pm.expect(pm.response.json()).to.have.property("email");
});
```

### 2.13 Fluxo principal - e-mail com formato inválido

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão com `"email": "mariagmail.com"`
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "maria{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "email": "mariagmail.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 400 Bad Request", function () { pm.response.to.have.status(400); });
pm.test("Erro aponta o campo email", function () {
  pm.expect(pm.response.json()).to.have.property("email");
});
```

### 2.14 Fluxo principal - senha ausente

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão **sem** `password` e `passwordConfirmation`
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "maria{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "email": "maria.{{sufixo}}@teste.com",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("Senha ausente NÃO deve retornar 500", function () {
  pm.expect(pm.response.code).to.not.eql(500);
});
pm.test("Senha ausente retorna 400 (Bad Request)", function () {
  pm.response.to.have.status(400);
});
```

### 2.15 Fluxo principal - senha com menos de 8 caracteres

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão com `"password": "Abc123"` e `"passwordConfirmation": "Abc123"`
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "maria{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Abc123",
  "passwordConfirmation": "Abc123",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("Senha com 6 caracteres é rejeitada (400)", function () {
  pm.response.to.have.status(400);
});
```

### 2.16 Fluxo principal - confirmação de senha diferente

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão com `"passwordConfirmation": "Senha4321"`
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "maria{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha4321",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("Confirmação diferente NÃO deve retornar 500", function () {
  pm.expect(pm.response.code).to.not.eql(500);
});
pm.test("Confirmação diferente retorna 400 (Bad Request)", function () {
  pm.response.to.have.status(400);
});
pm.test("Mensagem informa que as senhas não são iguais", function () {
  pm.expect(pm.response.text()).to.match(/senhas n[aã]o s[aã]o iguais/i);
});
```

### 2.17 Fluxo principal - termos de uso recusados

O CDU 03 exige o aceite dos Termos de Uso (LGPD). Na tela o botão fica desabilitado; na API o campo `termosAceitos` precisa ser respeitado.

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão com `"termosAceitos": false`
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "maria{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": false
}
```

**Post-response / Tests:**
```javascript
pm.test("Status code é 400 Bad Request", function () { pm.response.to.have.status(400); });
pm.test("Mensagem cita os Termos de Uso", function () {
  pm.expect(pm.response.text()).to.match(/termos/i);
});
```

### 2.18 Fluxo principal - termos de uso ausentes

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):** corpo-padrão **sem** `termosAceitos`
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "maria{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "email": "maria.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234"
}
```

**Post-response / Tests:**
```javascript
pm.test("Cadastro sem o aceite dos termos é rejeitado (400)", function () {
  pm.response.to.have.status(400);
});
```

### 2.19 Fluxo alternativo I - e-mail já cadastrado

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "maria{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "email": "{{emailA}}",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("E-mail duplicado NÃO deve retornar 500", function () {
  pm.expect(pm.response.code).to.not.eql(500);
});
pm.test("E-mail duplicado retorna erro de cliente (400 ou 409)", function () {
  pm.expect(pm.response.code).to.be.oneOf([400, 409]);
});
pm.test("Mensagem informa que o e-mail já existe", function () {
  pm.expect(pm.response.text()).to.match(/e-?mail/i);
});
```

### 2.20 Fluxo alternativo I - username já cadastrado

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "nomeCompleto": "Maria Souza",
  "username": "{{usernameA}}",
  "telefone": "(84) 99999-9999",
  "email": "dup.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("Username duplicado retorna erro de cliente (400 ou 409)", function () {
  pm.expect(pm.response.code).to.be.oneOf([400, 409]);
});
pm.test("Mensagem informa que o username já está em uso", function () {
  pm.expect(pm.response.text()).to.match(/usu[aá]rio/i);
});
```

### 2.21 Fluxo alternativo I - nenhum usuário duplicado foi criado

Tenta entrar com o e-mail usado no 2.20. Se o cadastro rejeitado tivesse gravado algo, o login funcionaria.

- **Método e URL:** `POST {{baseUrl}}/auth/login`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "email": "dup.{{sufixo}}@teste.com",
  "password": "Senha1234"
}
```

**Post-response / Tests:**
```javascript
pm.test("Cadastro rejeitado não criou usuário (login retorna 401)", function () {
  pm.response.to.have.status(401);
});
```

### 2.22 Segurança - SQL Injection no nome

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "nomeCompleto": "'; DROP TABLE usuario; --",
  "username": "sqli{{sufixo}}",
  "telefone": "(84) 99999-9999",
  "email": "sqli.{{sufixo}}@teste.com",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Post-response / Tests:**
```javascript
pm.test("API não quebra com Injeção SQL (não retorna 500)", function () {
  pm.expect(pm.response.code).to.not.eql(500);
  pm.expect(pm.response.code).to.be.oneOf([200, 201, 400]);
});
```

### 2.23 Segurança - limite de cadastros por IP (429)

O `Pre-request` dispara 5 cadastros com o mesmo IP (e-mail duplicado, então nenhuma conta é criada, mas cada um consome o limite). A requisição em si é a 6ª.

- **Método e URL:** `POST {{baseUrl}}/auth/register`
- **Authorization:** No Auth
- **Body (raw, JSON):**
```json
{
  "nomeCompleto": "Teste Limite",
  "username": "limite{{sufixo}}",
  "email": "{{emailA}}",
  "password": "Senha1234",
  "passwordConfirmation": "Senha1234",
  "termosAceitos": true
}
```

**Pre-request:**
```javascript
var ip = "198.51.100." + (1 + Math.floor(Math.random() * 254));
pm.environment.set("ipRateLimit", ip);
for (var i = 0; i < 5; i++) {
  pm.sendRequest({
    url: pm.environment.get("baseUrl") + "/auth/register",
    method: "POST",
    header: { "Content-Type": "application/json", "X-Forwarded-For": ip },
    body: {
      mode: "raw",
      raw: JSON.stringify({
        nomeCompleto: "Teste Limite",
        username: "limite" + i,
        email: pm.environment.get("emailA"),
        password: "Senha1234",
        passwordConfirmation: "Senha1234",
        termosAceitos: true
      })
    }
  }, function () {});
}
pm.request.headers.upsert({ key: "X-Forwarded-For", value: ip });
```

**Post-response / Tests:**
```javascript
pm.test("6º cadastro do mesmo IP é bloqueado (429 Too Many Requests)", function () {
  pm.response.to.have.status(429);
});
pm.test("Resposta é um JSON válido com message", function () {
  pm.expect(pm.response.json().message).to.be.a("string").and.not.empty;
});
```

---

## Achados (falhas esperadas ao rodar a coleção)

Derivados da leitura de `AuthController`, `AuthServiceImpl`, `RegisterRequestDTO` e `ApiExceptionHandler`. Ainda não foram confirmados por execução.

| ID | Achado | Onde | Teste | Correção sugerida |
| -- | ------ | ---- | ----- | ----------------- |
| A1 | `EmailJaCadastradoException` não tem `@ExceptionHandler` e cai no `handleGeneric`: **500** em vez de 409 | `ApiExceptionHandler` | 2.19 | Handler com `HttpStatus.CONFLICT` |
| A2 | Confirmação de senha diferente lança `RuntimeException` genérica: **500** | `AuthServiceImpl.signup` | 2.16 | Lançar `IllegalArgumentException` (vira 400) ou validar no DTO |
| A3 | `password` nulo gera `NullPointerException` em `password().equals(...)`: **500** | `AuthServiceImpl.signup` | 2.14 | `@NotBlank` em `password` e `passwordConfirmation` no DTO |
| A4 | Nenhuma validação de tamanho de senha na API (o mínimo de 8 é só da tela): senha de 6 caracteres cria a conta | `RegisterRequestDTO` | 2.15 | `@Size(min = 8)` em `password` |
| A5 | `termosAceitos` ausente passa; só `false` é rejeitado (LGPD) | `AuthServiceImpl.signup` | 2.18 | `@NotNull`/`@AssertTrue` em `termosAceitos` ou checar `!TRUE.equals(...)` |
| A6 | Body ausente ou JSON malformado (`HttpMessageNotReadableException`) cai no `handleGeneric`: **500** em vez de 400. Vale também para 405 e 415 | `ApiExceptionHandler.handleGeneric(Exception)` | 1.10 | Handler específico para essas exceções, ou herdar de `ResponseEntityExceptionHandler` |
| A7 | Limites de tamanho de nome, username e telefone dependem do banco; a resposta é a mensagem genérica "Erro de integridade de dados." | `RegisterRequestDTO` | 2.7, 2.10, 2.11 | `@Size(max = ...)` nos três campos |

Observações sem teste próprio:

- **Formatos de erro inconsistentes:** o login responde `{ "message" }`, o `ApiExceptionHandler` responde `{ "error" }`, a validação responde `{ "campo": "mensagem" }` e `NotFoundException`/`BusinessException` respondem texto puro. Por isso as asserções acima conferem `oneOf` de status ou regex no texto, em vez de um formato único.
- **`X-Forwarded-For` confiável:** `resolverClientIp` usa o primeiro IP do header sem validar a origem. Qualquer cliente burla o limite do 2.23 trocando o header (é o que a pasta do CDU 03 faz de propósito). Em produção, o ideal é só confiar nesse header quando vem do proxy.
- **Login de e-mail não confirmado (403):** só ocorre com `RESEND_API_KEY` configurada. O 2.2 cobre o caso quando o backend devolve `requiresEmailVerification = true`.