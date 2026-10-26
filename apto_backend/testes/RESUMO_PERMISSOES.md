# RESUMO: Sistema de Controle de Acesso e Permissões

## 🎯 Objetivo Alcançado

Implementado sistema completo de vinculação entre **tipo de usuário** e **perfil de acesso**, permitindo controle granular sobre:
- ✅ O que cada tipo de usuário pode VER
- ✅ O que cada tipo de usuário pode FAZER
- ✅ Em qual empresa/unidade pode atuar
- ✅ Auditoria de tudo que ocorre

---

## 📁 Arquivos Criados

### 1. **Decoradores de Permissão**
📄 `src/utils/permission_decorators.py`
- `@require_permission()` - Proteger rotas por permissão
- `@require_scope()` - Validar acesso a empresa/unidade
- `@load_usuario_from_context()` - Carregar usuário do contexto

**Uso:**
```python
@app.route('/api/vagas', methods=['POST'])
@require_permission('vagas.criar')
def criar_vaga():
    usuario = g.usuario_autenticado  # Sempre autenticado aqui
    ...
```

### 2. **Middleware de Autenticação JWT**
📄 `src/utils/auth_middleware.py`
- Valida JWT token em cada requisição
- Carrega usuário em `g.usuario_autenticado`
- Define rotas públicas (não precisa token)

**Função:** `setup_auth_middleware(app)`

### 3. **Documentação Completa**
📄 `CONTROL_ACESSO_PERMISSOES.md`
- Explicação de cada componente
- Como usar em rotas
- API de gestão de acessos
- Troubleshooting

📄 `EXEMPLO_INTEGRACAO_PERMISSOES.md`
- Exemplos reais de vagas, candidatos, dashboard
- Código pronto para copiar/colar
- Padrões de integração

---

## 📝 Arquivos Modificados

### 1. **AccessControlService** (`src/services/access_control_service.py`)
Adicionados 2 novos métodos:

#### `assign_profile_by_user_type(usuario_id)`
Auto-assign perfil baseado no `tipo_usuario`:
```python
# Quando usuário criado com tipo_usuario = "ANALISTA"
# Automaticamente recebe perfil "ANALISTA" com suas permissões
access_control_service.assign_profile_by_user_type(usuario.id)
```

#### `validate_user_can_perform_action(usuario, permission, empresa_id, unidade_id)`
Validação completa: permissão + escopo
```python
pode = access_control_service.validate_user_can_perform_action(
    usuario, 'vagas.criar', empresa_id=1, unidade_id=2
)
```

### 2. **Auth Route** (`src/routes/auth.py`)
Modificado endpoint `/api/auth/register`:
- Adicionado import de `AccessControlService`
- Adicionado auto-assign de perfil ao criar usuário
```python
# Quando usuário criado, automaticamente recebe perfil
access_control_service.assign_profile_by_user_type(usuario.id)
```

### 3. **Main App** (`src/main.py`)
Adicionado:
- Imports de middleware e decoradores
- `setup_auth_middleware(app)` para validar JWT
- 5 novos endpoints de exemplo:
  - `GET /api/acessos/meu-perfil` - Ver seu profile
  - `GET /api/acessos/auditoria` - Ver auditoria
  - `GET /api/acessos/usuarios/<id>/snapshot` - Snapshot de outro usuário
  - `PUT /api/acessos/usuarios/<id>/perfis` - Atribuir perfis
  - `PUT /api/acessos/usuarios/<id>/permissoes` - Atribuir permissões

---

## 🔄 Fluxo Completo

```
1. Usuário faz login
   POST /api/auth/login
   → Retorna JWT token

2. Frontend envia token em requisições
   Authorization: Bearer <token>

3. Middleware valida token
   → Carrega g.usuario_autenticado

4. Decorador @require_permission() valida permissão
   → Se sim: executa rota
   → Se não: retorna 403

5. Dentro da rota, validar escopo (empresa/unidade)
   → access_control_service.can_access_empresa()
```

---

## 📊 Permissões Pré-definidas

```
Usuários
  - usuarios.visualizar
  - usuarios.criar
  - usuarios.editar
  - usuarios.excluir

Empresas
  - empresas.visualizar
  - empresas.editar

Unidades
  - unidades.visualizar
  - unidades.editar

Vagas
  - vagas.visualizar
  - vagas.criar
  - vagas.editar
  - vagas.excluir

Candidatos
  - candidatos.visualizar
  - candidatos.editar

Avaliações
  - avaliacoes.visualizar
  - avaliacoes.editar

Dashboard
  - dashboard.visualizar

Acessos
  - acessos.gerenciar (admin-only)

Auditoria
  - auditoria.visualizar
```

---

## 👥 Tipos de Usuário Mapeados

```
TipoUsuarioEnum          → PerfilAcesso
SUPERADMIN               → Acesso total
ADMIN                    → Admin geral
ADMINISTRADOR_ATS        → Admin do ATS
DECISOR                  → Visualiza e decide
ANALISTA                 → Cria/edita vagas e candidatos
CONVIDADO                → Apenas visualiza
PROFISSIONAL             → Módulo clínico
RESPONSAVEL              → Módulo clínico
```

---

## 🚀 Como Começar

### Step 1: Bootstrap das Permissões
```bash
# Terminal da Backend
python
>>> from src.services.access_control_service import access_control_service
>>> access_control_service.bootstrap_defaults(actor_usuario_id=1)
```

### Step 2: Criar Usuário de Teste
```bash
# POST /api/auth/register
{
  "email": "analista@test.com",
  "senha": "senha123",
  "nome": "João Analista",
  "tipo_usuario": "ANALISTA",
  "empresa_id": 1
}
```
→ Automaticamente recebe perfil ANALISTA com permissões

### Step 3: Fazer Login
```bash
# POST /api/auth/login
{
  "email": "analista@test.com",
  "senha": "senha123"
}
```
→ Retorna JWT token

### Step 4: Usar Token em Requisições
```bash
GET /api/acessos/meu-perfil
Authorization: Bearer <token-do-passo-3>
```
→ Retorna perfil e permissões do usuário

---

## ✅ Testes Recomendados

```bash
# 1. Criar usuário CONVIDADO
POST /api/auth/register
  tipo_usuario: "CONVIDADO"

# 2. Login como CONVIDADO
POST /api/auth/login

# 3. Tentar criar vaga (deve dar 403)
POST /api/vagas (vai dar 403 - CONVIDADO não tem vagas.criar)

# 4. Tentar listar vagas (deve funcionar - 200)
GET /api/vagas (vai funcionar - CONVIDADO tem vagas.visualizar)

# 5. Login como ADMIN
POST /api/auth/login (admin@...)

# 6. Atribuir perfil ANALISTA ao CONVIDADO
PUT /api/acessos/usuarios/1/perfis
  perfil_codes: ["ANALISTA"]

# 7. Tentar criar vaga de novo (agora deve funcionar - 201)
POST /api/vagas
```

---

## 🔐 Segurança

- ✅ JWT com expiração (30 min)
- ✅ Validação em cada requisição
- ✅ Proteção de escopo (empresa/unidade)
- ✅ Auditoria de acessos
- ✅ Cache com TTL (evita db query em cada requisição)

---

## 🔧 Integração com Rotas Existentes

Para proteger uma rota existente, adicione apenas:

```python
@require_permission('vagas.criar')  # ← Adicionar isto
def criar_vaga():
    usuario = g.usuario_autenticado  # ← Usar isto
    # ... resto do código igual
```

Exemplos detalhados em `EXEMPLO_INTEGRACAO_PERMISSOES.md`

---

## 📚 Documentação

1. **CONTROL_ACESSO_PERMISSOES.md** - Guia completo do sistema
2. **EXEMPLO_INTEGRACAO_PERMISSOES.md** - Exemplos práticos para cada rota
3. **Docstrings** em cada função/classe

---

## ⚠️ Próximos Passos (Opcional)

1. Integrar decoradores em todas as rotas ATS (vagas, candidatos, etc)
2. Adicionar testes unitários para permissões
3. Dashboard de auditoria no frontend
4. Geração de relatórios de acesso

---

## 📞 Suporte

Se precisar ajustar permissões:

```python
# Adicionar nova permissão
perm = PermissaoAcesso(codigo='novo.acesso', descricao='...')
db.session.add(perm)
db.session.commit()

# Atribuir a um perfil
perfil = PerfilAcesso.query.filter_by(codigo='ADMIN').first()
pp = PerfilPermissao(perfil_id=perfil.id, permissao_id=perm.id)
db.session.add(pp)
db.session.commit()
```

---

## ✨ Recursos Utilizados

- **Flask**: Framework web
- **JWT**: Autenticação stateless
- **SQLAlchemy**: ORM
- **Threading Lock**: Cache thread-safe
- **Decoradores Python**: Para proteção de rotas
