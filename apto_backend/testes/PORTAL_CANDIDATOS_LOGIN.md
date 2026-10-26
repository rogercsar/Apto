# Portal de Login de Candidatos - Documentação

## Visão Geral

O sistema agora possui um **portal separado para candidatos** com autenticação independente dos usuários (admin/recrutadores).

- ❌ **NÃO usa** tabela de usuários
- ✅ **USA** nova tabela `credencial_candidato`
- ✅ **Separa completamente** o acesso do candidato do acesso interno
- ✅ **Usa JWT tokens** com expiração

## Arquitetura

```
┌─────────────────────────┐
│  Portal Candidatos      │
│  (Frontend React)       │
└────────────┬────────────┘
             │
             │ /api/candidato/auth/*
             ▼
┌──────────────────────────┐       ┌──────────────────────────┐
│  Candidato Auth Routes   │──────▶│  CandidatoAuthService    │
├──────────────────────────┤       └──────────┬───────────────┘
│ - /registro              │                  │
│ - /login                 │                  ▼
│ - /refresh-token         │       ┌──────────────────────────┐
│ - /solicitar-reset       │       │  JWT Tokens              │
│ - /reset-senha           │       │ - token_acesso (24h)     │
│ - /alterar-senha         │       │ - token_refresh (30d)    │
│ - /perfil                │       └──────────────────────────┘
└──────────────────────────┘
         ▲
         │
┌────────▼──────────────┐       ┌──────────────────────────┐
│ candidato_auth_utils  │       │  Tabela BD               │
│ (middleware/utils)    │───────▶ credencial_candidato     │
└───────────────────────┘       └──────────────────────────┘
```

## Modelos de Dados

### CredencialCandidato
```python
{
    'id': int,
    'candidato_id': int,              # FK para Candidato
    'email_login': str,               # Email para fazer login
    'senha_hash': str,                # Senha com hash
    'ativo': bool,                    # Può desativar candidato
    'email_verificado': bool,         # Verificação de email
    'data_verificacao_email': datetime,
    'token_reset_senha': str,         # Token temporário para reset
    'data_expiracao_reset': datetime,
    'data_criacao': datetime,
    'data_atualizacao': datetime,
    'data_ultimo_login': datetime
}
```

## Endpoints da API

### 1. **Registro de Novo Candidato**
```
POST /api/candidato/auth/registro
```

**Body:**
```json
{
    "nome": "João Silva",
    "email_login": "joao@mycompany.com",
    "email_contato": "joao.silva@email.com",
    "telefone": "11999999999",
    "data_nascimento": "1990-05-15",
    "cpf": "12345678900",
    "senha": "MinhaSenha123",
    "confirmar_senha": "MinhaSenha123"
}
```

**Resposta (201):**
```json
{
    "mensagem": "Candidato registrado com sucesso",
    "candidato": {
        "id": 1,
        "nome": "João Silva",
        "email": "joao.silva@email.com",
        "telefone": "11999999999"
    },
    "tokens": {
        "acesso": "eyJ0eXAiOiJKV1QiLC...",
        "refresh": "eyJ0eXAiOiJKV1QiLC..."
    }
}
```

---

### 2. **Login de Candidato**
```
POST /api/candidato/auth/login
```

**Body:**
```json
{
    "email_login": "joao@mycompany.com",
    "senha": "MinhaSenha123"
}
```

**Resposta (200):**
```json
{
    "mensagem": "Login realizado com sucesso",
    "tokens": {
        "acesso": "eyJ0eXAiOiJKV1QiLC...",
        "refresh": "eyJ0eXAiOiJKV1QiLC...",
        "candidato": {
            "id": 1,
            "nome": "João Silva",
            "email": "joao.silva@email.com",
            "telefone": "11999999999",
            "empresa_id": 1
        }
    },
    "credencial": {
        "id": 1,
        "candidato_id": 1,
        "email_login": "joao@mycompany.com",
        "ativo": true,
        "email_verificado": false
    }
}
```

**Erros:**
- 401: Email ou senha incorretos
- 422: Validação falhou

---

### 3. **Renovar Token de Acesso**
```
POST /api/candidato/auth/refresh-token
```

**Body:**
```json
{
    "refresh_token": "eyJ0eXAiOiJKV1QiLC..."
}
```

**Resposta (200):**
```json
{
    "mensagem": "Token renovado com sucesso",
    "tokens": {
        "acesso": "eyJ0eXAiOiJKV1QiLC..."
    }
}
```

---

### 4. **Solicitar Reset de Senha**
```
POST /api/candidato/auth/solicitar-reset
```

**Body:**
```json
{
    "email_login": "joao@mycompany.com"
}
```

**Resposta (200):**
```json
{
    "mensagem": "Se o email existir, um token de reset será enviado em breve",
    "token": "abc123..."  // REMOVER EM PRODUÇÃO - deve ser enviado por email
}
```

> **Segurança:** Não revela se email existe ou não

---

### 5. **Reset de Senha com Token**
```
POST /api/candidato/auth/reset-senha
```

**Body:**
```json
{
    "token": "abc123...",
    "nova_senha": "NovaSenha456",
    "confirmar_senha": "NovaSenha456"
}
```

**Resposta (200):**
```json
{
    "mensagem": "Senha resetada com sucesso. Faça login novamente."
}
```

**Erros:**
- 400: Token inválido/expirado
- 422: Senhas não correspondem

---

### 6. **Alterar Senha (Autenticado)**
```
POST /api/candidato/auth/alterar-senha
Authorization: Bearer <token_acesso>
```

**Body:**
```json
{
    "senha_atual": "MinhaSenha123",
    "nova_senha": "NovaSenha456",
    "confirmar_senha": "NovaSenha456"
}
```

**Resposta (200):**
```json
{
    "mensagem": "Senha alterada com sucesso"
}
```

---

### 7. **Obter Perfil (Autenticado)**
```
GET /api/candidato/auth/perfil
Authorization: Bearer <token_acesso>
```

**Resposta (200):**
```json
{
    "candidato": {
        "id": 1,
        "nome": "João Silva",
        "email": "joao.silva@email.com",
        "telefone": "11999999999",
        ...
    },
    "credencial": {
        "id": 1,
        "candidato_id": 1,
        "email_login": "joao@mycompany.com",
        "ativo": true,
        "email_verificado": false
    }
}
```

---

## JWT Tokens

### Token de Acesso
```json
{
    "credencial_id": 1,
    "tipo": "candidato",
    "exp": 1710748800,
    "iat": 1710662400
}
```
- Válido por **24 horas**
- Usado para acessar rotas protegidas
- Enviado no header: `Authorization: Bearer <token>`

### Token de Refresh
```json
{
    "credencial_id": 1,
    "tipo": "refresh_candidato",
    "exp": 1713254400,
    "iat": 1710662400
}
```
- Válido por **30 dias**
- Usado apenas para renovar token de acesso
- Jamais expires até a data de expiração

---

## Segurança

### Implementado
✅ **Hashing de Senha** - PBKDF2 com salt  
✅ **JWT Tokens** - HS256 HMAC-SHA256  
✅ **Expiração de Tokens** - 24h (acesso) e 30d (refresh)  
✅ **Tokens de Reset com Expiração** - 24h  
✅ **Validação de Email** - Estrutura pronta (não enviado por email ainda)  
✅ **Isolamento de Dados** - Candidatos acessam apenas seus próprios dados  
✅ **Headers CORS** - Já configurado no Flask  

### A Implementar (Opcional)
- [ ] Envio de tokens por email (Mailgun/SendGrid)
- [ ] Verificação de email obrigatória
- [ ] Rate limiting em endpoints de autenticação
- [ ] 2FA (autenticação de dois fatores)
- [ ] Revogação de tokens
- [ ] Logs de auditoria

---

## Exemplos de Uso (Cliente JavaScript)

### Registro
```javascript
const registro = async () => {
    const response = await fetch('/api/candidato/auth/registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            nome: 'João Silva',
            email_login: 'joao@company.com',
            email_contato: 'joao.silva@email.com',
            telefone: '11999999999',
            data_nascimento: '1990-05-15',
            cpf: '12345678900',
            senha: 'senha123',
            confirmar_senha: 'senha123'
        })
    });
    
    const data = await response.json();
    if (response.ok) {
        localStorage.setItem('token_acesso', data.tokens.acesso);
        localStorage.setItem('token_refresh', data.tokens.refresh);
        console.log('Registrado! ID:', data.candidato.id);
    }
};
```

### Login
```javascript
const login = async () => {
    const response = await fetch('/api/candidato/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email_login: 'joao@company.com',
            senha: 'senha123'
        })
    });
    
    const data = await response.json();
    if (response.ok) {
        localStorage.setItem('token_acesso', data.tokens.acesso);
        localStorage.setItem('token_refresh', data.tokens.refresh);
        console.log('Login realizado!');
    } else {
        console.error('Erro:', data.erro);
    }
};
```

### Chamada com Autenticação
```javascript
const obterPerfil = async () => {
    const token = localStorage.getItem('token_acesso');
    const response = await fetch('/api/candidato/auth/perfil', {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });
    
    const data = await response.json();
    console.log('Candidato:', data.candidato);
};
```

### Renovar Token
```javascript
const renovarToken = async () => {
    const refreshToken = localStorage.getItem('token_refresh');
    const response = await fetch('/api/candidato/auth/refresh-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken })
    });
    
    const data = await response.json();
    if (response.ok) {
        localStorage.setItem('token_acesso', data.tokens.acesso);
    }
};
```

---

## Migração do Banco de Dados

Execute a migração:
```bash
cd backend
flask db upgrade
```

Isso criará a tabela `credencial_candidato` com os campos necessários.

---

## Fluxo Completo

1. **Candidato se registra**  
   → Cria Candidato + CredencialCandidato  
   → Recebe token_acesso e token_refresh  

2. **Candidato faz login**  
   → Valida email/senha  
   → Retorna novos tokens  

3. **Candidato acessa portal**  
   → Envia token_acesso no header  
   → Middleware valida JWT  
   → Acesso liberado  

4. **Token expira (24h)**  
   → Usa token_refresh para renovar  
   → Obtém novo token_acesso  

5. **Candidato esqueceu senha**  
   → Solicita reset  
   → Recebe token via email (a implementar)  
   → Reseta senha com token  
   → Pode fazer novo login  

---

## Relacionamento com Sistema Existente

```
┌──────────────┐
│   Candidato  │           ┌──────────────────────┐
│   (modelo)   │──1:1─────▶│ CredencialCandidato  │
│              │           │ (nova tabela)        │
└──────────────┘           └──────────────────────┘
       │                            ▲
       │                            │
       │ candidaturas               │ relacionamento
       │                            │
       ▼                   ┌────────┴────────┐
┌──────────────────┐      │ Nova Rota Auth  │
│ CandidatoVaga    │      │ /api/candidato/ │
│ (candidaturas)   │      │     auth/*      │
└──────────────────┘      └─────────────────┘
```

- ✅ Candidato continua relacionado a Vagas via CandidatoVaga
- ✅ CredencialCandidato é apenas para autenticação
- ✅ Recrutadores continuam usando tabela Usuario
- ✅ Dois portais completamente separados

