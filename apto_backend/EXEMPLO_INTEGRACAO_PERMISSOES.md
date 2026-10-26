# EXEMPLO: Integrando Controle de Acesso em Rotas ATS

Este arquivo mostra exemplos reais de como integrar o sistema de permissões nas rotas ATS existentes.

## Exemplo 1: Listar Vagas (GET com Escopo)

**Arquivo**: `src/routes/vaga.py`

```python
from flask import Blueprint, request, jsonify, g
from src.models import db, Vaga
from src.utils.permission_decorators import require_permission
from src.services.access_control_service import access_control_service

vaga_bp = Blueprint('vaga', __name__)

# ANTES: sem validação
# @vaga_bp.route('/vagas', methods=['GET'])
# def listar_vagas():
#     vagas = Vaga.query.all()
#     return jsonify(vagas)

# DEPOIS: com validação
@vaga_bp.route('/vagas', methods=['GET'])
@require_permission('vagas.visualizar')  # ← Proteger rota
def listar_vagas():
    usuario = g.usuario_autenticado  # ← Sempre tem usuário autenticado
    
    # Filtrar por empresa se fornecido
    empresa_id = request.args.get('empresa_id', type=int)
    
    # Validar escopo: usuário tem acesso a esta empresa?
    if empresa_id:
        if not access_control_service.can_access_empresa(usuario, empresa_id):
            return jsonify({'erro': 'Acesso negado a esta empresa'}), 403
        
        vagas = Vaga.query.filter_by(empresa_id=empresa_id).all()
    else:
        # Se não especificar empresa, retornar apenas vagas que usuário tem acesso
        scope = access_control_service.get_user_scope(usuario)
        if scope['all_empresas']:
            vagas = Vaga.query.all()
        else:
            vagas = Vaga.query.filter(Vaga.empresa_id.in_(scope['empresa_ids'])).all()
    
    return jsonify([v.to_dict() for v in vagas])
```

## Exemplo 2: Criar Vaga (POST com Validação de Escopo)

```python
@vaga_bp.route('/vagas', methods=['POST'])
@require_permission('vagas.criar')  # ← Requer permissão
def criar_vaga():
    usuario = g.usuario_autenticado
    dados = request.get_json() or {}
    
    empresa_id = dados.get('empresa_id')
    
    # Validar: usuário tem acesso a esta empresa?
    if not access_control_service.can_access_empresa(usuario, empresa_id):
        return jsonify({'erro': 'Sem acesso a esta empresa'}), 403
    
    # Criar vaga
    vaga = Vaga(
        titulo=dados.get('titulo'),
        descricao=dados.get('descricao'),
        empresa_id=empresa_id,
        criado_por=usuario.id,  # ← Rastrear quem criou
        # ... outros campos
    )
    
    db.session.add(vaga)
    db.session.commit()
    
    # Log auditoria - opcional, já é feito no access_control_service
    access_control_service._registrar_auditoria(
        ator_usuario_id=usuario.id,
        alvo_usuario_id=usuario.id,
        acao='vagas.criar',
        detalhes={'vaga_id': vaga.id, 'empresa_id': empresa_id},
        ip_origem=request.remote_addr,
        user_agent=request.headers.get('User-Agent'),
    )
    
    return jsonify({
        'sucesso': True,
        'mensagem': 'Vaga criada com sucesso',
        'vaga': vaga.to_dict()
    }), 201
```

## Exemplo 3: Editar Vaga (PUT com Múltiplas Permissões)

```python
@vaga_bp.route('/vagas/<int:vaga_id>', methods=['PUT'])
@require_permission('vagas.editar', 'acessos.gerenciar')  # ← OR logic: qualquer uma
def editar_vaga(vaga_id):
    usuario = g.usuario_autenticado
    dados = request.get_json() or {}
    
    vaga = Vaga.query.get(vaga_id)
    if not vaga:
        return jsonify({'erro': 'Vaga não encontrada'}), 404
    
    # Validar escopo: usuário tipo em acesso?
    if not access_control_service.can_access_empresa(usuario, vaga.empresa_id):
        return jsonify({'erro': 'Sem acesso a esta vaga'}), 403
    
    # Atualizar campos
    vaga.titulo = dados.get('titulo', vaga.titulo)
    vaga.descricao = dados.get('descricao', vaga.descricao)
    vaga.data_atualizacao = datetime.utcnow()
    
    db.session.commit()
    
    return jsonify({
        'sucesso': True,
        'vaga': vaga.to_dict()
    })
```

## Exemplo 4: Deletar Vaga (DELETE com Admin-Only)

```python
@vaga_bp.route('/vagas/<int:vaga_id>', methods=['DELETE'])
@require_permission('vagas.excluir')  # ← Apenas quem tem esta permissão
def deletar_vaga(vaga_id):
    usuario = g.usuario_autenticado
    
    vaga = Vaga.query.get(vaga_id)
    if not vaga:
        return jsonify({'erro': 'Vaga não encontrada'}), 404
    
    # Validar escopo
    if not access_control_service.can_access_empresa(usuario, vaga.empresa_id):
        return jsonify({'erro': 'Sem acesso'}), 403
    
    db.session.delete(vaga)
    db.session.commit()
    
    return jsonify({'sucesso': True, 'mensagem': 'Vaga deletada'})
```

## Exemplo 5: Candidato - Gerenciar com Diferentes Níveis

```python
# Arquivo: src/routes/candidato.py

@candidato_bp.route('/candidatos', methods=['GET'])
@require_permission('candidatos.visualizar')  # Qualquer um com esta permissão
def listar_candidatos():
    usuario = g.usuario_autenticado
    
    # Filtrar por empresa/unidade se fornecido
    empresa_id = request.args.get('empresa_id', type=int)
    unidade_id = request.args.get('unidade_id', type=int)
    
    # Validar escopo
    if empresa_id and not access_control_service.can_access_empresa(usuario, empresa_id):
        return jsonify({'erro': 'Sem acesso'}), 403
    
    if unidade_id and not access_control_service.can_access_unidade(usuario, unidade_id):
        return jsonify({'erro': 'Sem acesso'}), 403
    
    # Montar query baseado em permissões
    query = Candidato.query
    
    if empresa_id:
        query = query.filter_by(empresa_id=empresa_id)
    else:
        scope = access_control_service.get_user_scope(usuario)
        if not scope['all_empresas']:
            query = query.filter(Candidato.empresa_id.in_(scope['empresa_ids']))
    
    if unidade_id:
        query = query.filter_by(unidade_id=unidade_id)
    
    candidatos = query.all()
    return jsonify([c.to_dict() for c in candidatos])


@candidato_bp.route('/candidatos/<int:candidato_id>', methods=['PUT'])
@require_permission('candidatos.editar')
def editar_candidato(candidato_id):
    usuario = g.usuario_autenticado
    dados = request.get_json() or {}
    
    candidato = Candidato.query.get(candidato_id)
    if not candidato:
        return jsonify({'erro': 'Candidato não encontrado'}), 404
    
    # Validar escopo
    if not access_control_service.can_access_empresa(usuario, candidato.empresa_id):
        return jsonify({'erro': 'Sem acesso'}), 403
    
    # CONVIDADO não pode editar, apenas visualizar
    if not access_control_service.has_permission(usuario, 'candidatos.editar'):
        return jsonify({'erro': 'Sem permissão para editar'}), 403
    
    # Atualizar
    candidato.nome = dados.get('nome', candidato.nome)
    # ... outros campos
    
    db.session.commit()
    return jsonify({'sucesso': True, 'candidato': candidato.to_dict()})
```

## Exemplo 6: Dashboard - Dados Filtrados por Escopo

```python
# Arquivo: src/routes/dashboard_ats.py

@dashboard_ats_bp.route('/dashboard/resumo', methods=['GET'])
@require_permission('dashboard.visualizar')
def get_resumo_dashboard():
    usuario = g.usuario_autenticado
    
    # Obter escopo do usuário
    scope = access_control_service.get_user_scope(usuario)
    
    # Montar queries apenas com dados que usuário tem acesso
    if scope['all_empresas']:
        total_vagas = Vaga.query.count()
        total_candidatos = Candidato.query.count()
    else:
        total_vagas = Vaga.query.filter(
            Vaga.empresa_id.in_(scope['empresa_ids'])
        ).count()
        total_candidatos = Candidato.query.filter(
            Candidato.empresa_id.in_(scope['empresa_ids'])
        ).count()
    
    return jsonify({
        'sucesso': True,
        'resumo': {
            'total_vagas': total_vagas,
            'total_candidatos': total_candidatos,
            'vagas_abertas': 0,
            'candidatos_em_analise': 0,
        }
    })
```

## Exemplo 7: Acesso - Gerenciar Perfis (Admin-Only)

```python
# Arquivo: src/routes/acesso.py

@acesso_bp.route('/acessos/usuarios/<int:usuario_id>/perfis', methods=['PUT'])
@require_permission('acessos.gerenciar')  # ← Apenas admins
def atribuir_perfis(usuario_id):
    usuario_autenticado = g.usuario_autenticado
    dados = request.get_json() or {}
    
    perfis = dados.get('perfil_codes', [])
    
    try:
        access_control_service.assign_user_profiles(
            ator_usuario_id=usuario_autenticado.id,
            alvo_usuario_id=usuario_id,
            profile_codes=perfis,
            ip_origem=request.remote_addr,
            user_agent=request.headers.get('User-Agent'),
        )
        return jsonify({'sucesso': True, 'mensagem': 'Perfis atribuídos'})
    except ValueError as e:
        return jsonify({'erro': str(e)}), 400


@acesso_bp.route('/acessos/usuarios/<int:usuario_id>/escopo', methods=['PUT'])
@require_permission('acessos.gerenciar')
def atribuir_escopo(usuario_id):
    usuario_autenticado = g.usuario_autenticado
    dados = request.get_json() or {}
    
    empresa_ids = dados.get('empresa_ids', [])
    unidade_ids = dados.get('unidade_ids', [])
    
    try:
        access_control_service.assign_user_scope(
            ator_usuario_id=usuario_autenticado.id,
            alvo_usuario_id=usuario_id,
            empresa_ids=empresa_ids,
            unidade_ids=unidade_ids,
            ip_origem=request.remote_addr,
            user_agent=request.headers.get('User-Agent'),
        )
        return jsonify({'sucesso': True, 'mensagem': 'Escopo atribuído'})
    except ValueError as e:
        return jsonify({'erro': str(e)}), 400
```

## Checklist de Integração

Para cada rota que você quer proteger:

- [ ] Adicionar `@require_permission('codigo.x')` decorator
- [ ] Obter usuário com `usuario = g.usuario_autenticado`
- [ ] Validar escopo (empresa/unidade) se relevante
- [ ] Registrar auditoria se ação importante
- [ ] Testar com diferentes tipos de usuário
- [ ] Testar negação de acesso (403)

## Testando no Frontend

```javascript
// 1. Login
const res = await fetch('/api/auth/login', {
  method: 'POST',
  body: JSON.stringify({
    email: 'analista@example.com',
    senha: '...'
  })
});
const { token } = await res.json();

// 2. Usar token em requisições
const vagasRes = await fetch('/api/vagas', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

// 3. Se 403, usuário não tem permissão
// Se 401, token inválido
// Se 404, rota não existe
```

## Diferenças Entre Níveis

| Ação | Convidado | Analista | Admin |
|------|-----------|----------|-------|
| Ver vagas | ✅ | ✅ | ✅ |
| Criar vaga | ❌ | ✅ | ✅ |
| Editar vaga | ❌ | ✅ | ✅ |
| Deletar vaga | ❌ | ❌ | ✅ |
| Ver candidatos | ✅ | ✅ | ✅ |
| Editar candidato | ❌ | ✅ | ✅ |
| Ver dashboard | ✅ | ✅ | ✅ |
| Gerenciar acessos | ❌ | ❌ | ✅ |
