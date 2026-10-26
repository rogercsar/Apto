# Sistema de Controle de Acesso e Permissões

## Visão Geral

O sistema agora possui uma vinculação automática entre **tipo de usuário** e seu **perfil de acesso**, permitindo controle granular sobre o que cada usuário pode ver e fazer.

## Componentes Principais

### 1. **TipoUsuarioEnum** 
Define os tipos de usuário no sistema:
```python
class TipoUsuarioEnum(Enum):
    SUPERADMIN = "SUPERADMIN"      # Super administrador (acesso a tudo)
    ADMIN = "ADMIN"                # Administrador geral
    ADMINISTRADOR_ATS = "ADMINISTRADOR_ATS"  # Admin específico do ATS
    DECISOR = "DECISOR"            # Decide sobre candidatos
    ANALISTA = "ANALISTA"          # Analisa e edita candidatos
    CONVIDADO = "CONVIDADO"        # Visualização limitada
    PROFISSIONAL = "PROFISSIONAL"  # Profissional (módulo clínico)
    RESPONSAVEL = "RESPONSAVEL"    # Responsável (módulo clínico)
```

### 2. **PerfilAcesso**
Agrupa permissões. Exemplo:
- `ADMIN` → tem todas as permissões
- `ANALISTA` → tem permissões limitadas a vagas e candidatos
- `CONVIDADO` → só visualiza vagas

### 3. **PermissaoAcesso**
Permissões granulares:
```
usuarios.visualizar       # Ver usuários
usuarios.criar           # Criar usuários
usuarios.editar          # Editar usuários
usuarios.excluir         # Excluir usuários

empresas.visualizar      # Ver empresas
empresas.editar         # Editar empresas

vagas.visualizar        # Ver vagas
vagas.criar            # Criar vagas
vagas.editar           # Editar vagas
vagas.excluir          # Excluir vagas

candidatos.visualizar   # Ver candidatos
candidatos.editar      # Editar candidatos

avaliacoes.visualizar  # Ver avaliações
avaliacoes.editar     # Editar avaliações

dashboard.visualizar   # Ver dashboard
acessos.gerenciar     # Gerenciar acessos (admin)
auditoria.visualizar  # Ver auditoria
```

## Fluxo de Login e Auto-Assign de Perfil

1. **Usuário faz login** via `/api/auth/login`
2. **Backend retorna JWT token** contendo `user_id`, `email`, `tipo_usuario`
3. **Frontend envia token** em cada requisição: `Authorization: Bearer <token>`
4. **Middleware valida token** e carrega `g.usuario_autenticado`
5. **Decoradores validam permissões** baseado no perfil do usuário

## Quando Usuário é Criado

```python
POST /api/auth/register
{
    "email": "user@example.com",
    "senha": "...",
    "nome": "João",
    "tipo_usuario": "ANALISTA",  # ← Define tipo
    "empresa_id": 1,
    "unidade_id": 1
}
```

**Automaticamente**:
1. Usuário criado com `tipo_usuario = "ANALISTA"`
2. Perfil `ANALISTA` buscado/criado
3. Usuário atribuído ao perfil (via `assign_profile_by_user_type()`)
4. Permissões do perfil carregadas no cache

## Usando em Rotas

### Exemplo 1: Proteger Rota Simples
```python
@bp.route('/api/vagas', methods=['POST'])
@require_permission('vagas.criar')
def criar_vaga():
    usuario = g.usuario_autenticado  # Aqui sempre tem usuário autenticado
    
    # Seu código...
    return jsonify({'sucesso': True})
```

### Exemplo 2: Múltiplas Permissões (OR logic)
```python
@bp.route('/api/vagas/<int:vaga_id>', methods=['PUT'])
@require_permission('vagas.editar', 'acessos.gerenciar')  # Precisa de QUALQUER uma
def editar_vaga(vaga_id):
    usuario = g.usuario_autenticado
    # Que tenha vagas.editar OU acessos.gerenciar pode chamar
    return jsonify({'sucesso': True})
```

### Exemplo 3: Validar Escopo (Empresa/Unidade)
```python
from src.services.access_control_service import access_control_service

@bp.route('/api/empresas/<int:empresa_id>/vagas')
@require_permission('vagas.visualizar')
def listar_vagas_empresa(empresa_id):
    usuario = g.usuario_autenticado
    
    # Validar se usuário tem acesso a esta empresa
    if not access_control_service.can_access_empresa(usuario, empresa_id):
        return jsonify({'erro': 'Sem acesso a esta empresa'}), 403
    
    # Listar vagas...
    return jsonify({'vagas': [...]})
```

### Exemplo 4: Validação Manual Completa
```python
@bp.route('/api/candidatos/<int:candidato_id>', methods=['DELETE'])
def deletar_candidato(candidato_id):
    usuario = g.usuario_autenticado
    if not usuario:
        return jsonify({'erro': 'Não autenticado'}), 401
    
    # Validação completa: permissão + escopo
    pode_fazer = access_control_service.validate_user_can_perform_action(
        usuario=usuario,
        permission_codigo='candidatos.editar',
        empresa_id=request.args.get('empresa_id'),
        unidade_id=request.args.get('unidade_id'),
    )
    
    if not pode_fazer:
        return jsonify({'erro': 'Acesso negado'}), 403
    
    # Deletar candidato...
    return jsonify({'sucesso': True})
```

## API de Gestão de Acessos

### Obter Perfil Do Usuário Autenticado
```bash
GET /api/acessos/meu-perfil
Authorization: Bearer <token>
```

Retorna:
```json
{
  "sucesso": true,
  "dados": {
    "usuario": {
      "id": 1,
      "email": "user@example.com",
      "nome": "João",
      "tipo_usuario": "ANALISTA",
      "ativo": true
    },
    "perfis": ["ANALISTA"],
    "permissoes": [
      "usuarios.visualizar",
      "vagas.visualizar",
      "vagas.criar",
      ...
    ],
    "escopo": {
      "all_empresas": false,
      "all_unidades": false,
      "empresa_ids": [1, 2],
      "unidade_ids": [1, 3, 5]
    }
  }
}
```

### Atribuir Perfis a Um Usuário (Admin)
```bash
PUT /api/acessos/usuarios/42/perfis
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "perfil_codes": ["ANALISTA", "DECISOR"]
}
```

### Atribuir Permissões Específicas (Admin)
```bash
PUT /api/acessos/usuarios/42/permissoes
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "permission_codes": ["vagas.criar", "candidatos.editar"]
}
```

### Visualizar Auditoria de Acesso
```bash
GET /api/acessos/auditoria?limit=50
Authorization: Bearer <token>
```

## Bootstrap de Defaults

Quando a aplicação inicia, execute:
```python
from src.services.access_control_service import access_control_service

# Bootstrap todas as permissões e perfis padrão
access_control_service.bootstrap_defaults(actor_usuario_id=1)
```

Isso cria:
- Todas as permissões definidas em `DEFAULT_PERMISSIONS`
- Todos os perfis baseados em `TipoUsuarioEnum`
- Mapeamento de permissões para cada perfil em `DEFAULT_PROFILE_PERMISSIONS`

## Cache

O sistema caching:
- **Permissões**: cached por 60s (configurável via `ACCESS_CONTROL_CACHE_TTL_SECONDS`)
- **Escopo**: cached por 60s
- **Auditoria**: não é cached

Cache é invalidado automaticamente quando perfis/permissões são modificados.

## Variáveis de Ambiente

```bash
# Secret para JWT (importante em produção!)
JWT_SECRET=sua-chave-super-segura-aqui

# Cache TTL em segundos
ACCESS_CONTROL_CACHE_TTL_SECONDS=60
```

## Middleware de Autenticação

O middleware registrado em `src/utils/auth_middleware.py`:
1. Extrai JWT do header `Authorization: Bearer <token>`
2. Valida assinatura e expiração
3. Carrega usuário em `g.usuario_autenticado`
4. Não causa erro se token inválido (apenas não autentica)

Rotas públicas (não precisam token):
- `/health`
- `/api/docs`
- `/api/openapi.json`
- `/api/hello`
- `/api/auth/login`
- `/api/auth/register`

## Integração com Rotas Existentes

Para proteger uma rota existente:

**Antes:**
```python
@bp.route('/api/vagas', methods=['GET'])
def listar_vagas():
    empresa_id = request.args.get('empresa_id')
    # ...
```

**Depois:**
```python
@bp.route('/api/vagas', methods=['GET'])
@require_permission('vagas.visualizar')
def listar_vagas():
    usuario = g.usuario_autenticado  # Sempre existe aqui
    empresa_id = request.args.get('empresa_id')
    
    # Validar escopo
    if empresa_id:
        if not access_control_service.can_access_empresa(usuario, empresa_id):
            return jsonify({'erro': 'Acesso negado'}), 403
    
    # ... resto do código
```

## Troubleshooting

### "Não autenticado" em todas as rotas
→ Middleware não foi registrado. Verifique `setup_auth_middleware(app)` no `main.py`

### Usuário criado mas sem permissões
→ Execute `access_control_service.bootstrap_defaults()` para criar perfis/permissões padrão

### Cache desatualizado
→ Reinicie a aplicação ou aguarde TTL expirar (padrão: 60s)

### Token expirado
→ Frontend deve re-fazer login. JWT tem expiração em 30 minutos (configurável)
