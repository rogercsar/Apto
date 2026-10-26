import os
import threading
import time

from src.models import (
    db,
    Empresa,
    PermissaoAcesso,
    PerfilAcesso,
    PerfilPermissao,
    TipoUsuarioEnum,
    Usuario,
    UsuarioEmpresaAcesso,
    UsuarioPerfil,
    UsuarioPermissao,
    AuditoriaAcesso,
)


CACHE_TTL_SECONDS = int(os.environ.get('ACCESS_CONTROL_CACHE_TTL_SECONDS', '60'))


class AccessControlService:
    DEFAULT_PERMISSIONS = {
        'usuarios.visualizar': 'Visualizar usuarios',
        'usuarios.criar': 'Criar usuarios',
        'usuarios.editar': 'Editar usuarios',
        'usuarios.excluir': 'Excluir usuarios',
        'empresas.visualizar': 'Visualizar empresas',
        'empresas.criar': 'Criar empresas',
        'empresas.editar': 'Editar empresas',
        'empresas.excluir': 'Excluir empresas',
        'unidades.visualizar': 'Visualizar unidades',
        'unidades.criar': 'Criar unidades',
        'unidades.editar': 'Editar unidades',
        'unidades.excluir': 'Excluir unidades',
        'vagas.visualizar': 'Visualizar vagas',
        'vagas.criar': 'Criar vagas',
        'vagas.editar': 'Editar vagas',
        'vagas.excluir': 'Excluir vagas',
        'modelos_mensagens.visualizar': 'Visualizar modelos de mensagens',
        'modelos_mensagens.criar': 'Criar modelos de mensagens',
        'modelos_mensagens.editar': 'Editar modelos de mensagens',
        'modelos_mensagens.excluir': 'Excluir modelos de mensagens',
        'candidatos.visualizar': 'Visualizar candidatos',
        'candidatos.criar': 'Criar candidatos',
        'candidatos.editar': 'Editar candidatos',
        'candidatos.excluir': 'Excluir candidatos',
        'avaliacoes.visualizar': 'Visualizar avaliacoes',
        'avaliacoes.editar': 'Editar avaliacoes',
        'dashboard.visualizar': 'Visualizar dashboard',
        'tags.visualizar': 'Visualizar tags de ranqueamento',
        'tags.gerenciar': 'Gerenciar tags de ranqueamento (criar, editar, excluir)',
        'fluxo_etapas.visualizar': 'Visualizar fluxo de etapas',
        'fluxo_etapas.gerenciar': 'Gerenciar fluxo de etapas (criar, editar, excluir)',
        'perfis.gerenciar': 'Gerenciar perfis de acesso',
        'acessos.gerenciar': 'Gerenciar perfis, permissoes e escopos',
        'auditoria.visualizar': 'Visualizar auditoria de acesso',
        'whatsapp.visualizar': 'Visualizar instancias WhatsApp',
        'whatsapp.gerenciar': 'Gerenciar instancias WhatsApp (criar, conectar, deletar)',
    }

    DEFAULT_PROFILE_PERMISSIONS = {
        'ADMIN': [
            'usuarios.visualizar', 'usuarios.criar', 'usuarios.editar',
            'empresas.visualizar', 'empresas.criar', 'empresas.editar', 'empresas.excluir',
            'unidades.visualizar', 'unidades.criar', 'unidades.editar', 'unidades.excluir',
            'vagas.visualizar', 'vagas.criar', 'vagas.editar', 'vagas.excluir',
            'tags.visualizar', 'tags.gerenciar',
            'fluxo_etapas.visualizar', 'fluxo_etapas.gerenciar',
            'modelos_mensagens.visualizar', 'modelos_mensagens.criar', 'modelos_mensagens.editar', 'modelos_mensagens.excluir',
            'candidatos.visualizar', 'candidatos.criar', 'candidatos.editar', 'candidatos.excluir',
            'avaliacoes.visualizar', 'avaliacoes.editar',
            'dashboard.visualizar', 'perfis.gerenciar', 'acessos.gerenciar', 'auditoria.visualizar',
            'whatsapp.visualizar', 'whatsapp.gerenciar',
        ],
        'ADMINISTRADOR_ATS': [
            'usuarios.visualizar', 'usuarios.criar', 'usuarios.editar',
            'empresas.visualizar', 'empresas.criar', 'empresas.editar',
            'unidades.visualizar', 'unidades.criar', 'unidades.editar',
            'vagas.visualizar', 'vagas.criar', 'vagas.editar',
            'tags.visualizar', 'tags.gerenciar',
            'fluxo_etapas.visualizar', 'fluxo_etapas.gerenciar',
            'modelos_mensagens.visualizar', 'modelos_mensagens.criar', 'modelos_mensagens.editar', 'modelos_mensagens.excluir',
            'candidatos.visualizar', 'candidatos.criar', 'candidatos.editar',
            'avaliacoes.visualizar', 'avaliacoes.editar',
            'dashboard.visualizar', 'perfis.gerenciar', 'acessos.gerenciar',
            'whatsapp.visualizar', 'whatsapp.gerenciar',
        ],
        'DECISOR': [
            'usuarios.visualizar',
            'empresas.visualizar',
            'unidades.visualizar',
            'vagas.visualizar',
            'tags.visualizar',
            'fluxo_etapas.visualizar',
            'modelos_mensagens.visualizar',
            'candidatos.visualizar',
            'avaliacoes.visualizar',
            'dashboard.visualizar',
            'whatsapp.visualizar',
        ],
        'ANALISTA': [
            'usuarios.visualizar',
            'empresas.visualizar',
            'unidades.visualizar',
            'vagas.visualizar', 'vagas.criar', 'vagas.editar',
            'tags.visualizar', 'tags.gerenciar',
            'fluxo_etapas.visualizar', 'fluxo_etapas.gerenciar',
            'modelos_mensagens.visualizar', 'modelos_mensagens.criar', 'modelos_mensagens.editar',
            'candidatos.visualizar', 'candidatos.criar', 'candidatos.editar',
            'avaliacoes.visualizar', 'avaliacoes.editar',
            'dashboard.visualizar',
        ],
        'CONVIDADO': [
            'vagas.visualizar',
            'modelos_mensagens.visualizar',
            'candidatos.visualizar',
            'dashboard.visualizar',
        ],
        'PROFISSIONAL': [],
        'RESPONSAVEL': [],
    }

    def __init__(self):
        self._permission_cache = {}
        self._scope_cache = {}
        self._lock = threading.Lock()

    def _now(self):
        return time.time()

    def _invalidate_cache(self, usuario_id):
        with self._lock:
            self._permission_cache.pop(usuario_id, None)
            self._scope_cache.pop(usuario_id, None)

    def _set_cache(self, cache_dict, key, value):
        with self._lock:
            cache_dict[key] = {
                'expires_at': self._now() + CACHE_TTL_SECONDS,
                'value': value,
            }

    def _get_cache(self, cache_dict, key):
        with self._lock:
            item = cache_dict.get(key)
            if not item:
                return None
            if item['expires_at'] <= self._now():
                cache_dict.pop(key, None)
                return None
            return item['value']

    def bootstrap_defaults(self, actor_usuario_id=None):
        created_profile_codes = set()

        for codigo, descricao in self.DEFAULT_PERMISSIONS.items():
            modulo = codigo.split('.')[0]
            permissao = PermissaoAcesso.query.filter_by(codigo=codigo).first()
            if not permissao:
                db.session.add(PermissaoAcesso(codigo=codigo, descricao=descricao, modulo=modulo, ativo=True))

        for tipo in TipoUsuarioEnum:
            codigo = tipo.value
            perfil = PerfilAcesso.query.filter_by(codigo=codigo).first()
            if not perfil:
                created_profile_codes.add(codigo)
                db.session.add(
                    PerfilAcesso(
                        codigo=codigo,
                        nome=codigo.replace('_', ' ').title(),
                        descricao=f'Perfil base do tipo {codigo}',
                        ativo=True,
                    )
                )

        db.session.flush()

        for perfil_codigo, permission_codes in self.DEFAULT_PROFILE_PERMISSIONS.items():
            perfil = PerfilAcesso.query.filter_by(codigo=perfil_codigo).first()
            if not perfil:
                continue

            # Nao sobrescreve customizacoes de perfis existentes.
            # Permissoes padrao sao aplicadas apenas no momento de criacao do perfil.
            if perfil_codigo not in created_profile_codes:
                continue

            permission_ids = set()
            for code in permission_codes:
                permissao = PermissaoAcesso.query.filter_by(codigo=code).first()
                if permissao:
                    permission_ids.add(permissao.id)

            existing = PerfilPermissao.query.filter_by(perfil_id=perfil.id).all()
            existing_ids = {item.permissao_id for item in existing}

            for permissao_id in permission_ids - existing_ids:
                db.session.add(PerfilPermissao(perfil_id=perfil.id, permissao_id=permissao_id))

        db.session.commit()

        if actor_usuario_id:
            self._registrar_auditoria(
                ator_usuario_id=actor_usuario_id,
                alvo_usuario_id=actor_usuario_id,
                acao='acessos.bootstrap_defaults',
                detalhes={'status': 'ok'},
            )

    def invalidate_users_by_profile(self, perfil_id):
        """Invalida cache de permissao/escopo para usuarios vinculados a um perfil."""
        if not perfil_id:
            return 0

        rows = (
            db.session.query(UsuarioPerfil.usuario_id)
            .filter(UsuarioPerfil.perfil_id == perfil_id)
            .all()
        )
        usuario_ids = {row[0] for row in rows}
        for usuario_id in usuario_ids:
            self._invalidate_cache(usuario_id)
        return len(usuario_ids)

    def _registrar_auditoria(self, ator_usuario_id, alvo_usuario_id, acao, detalhes=None, ip_origem=None, user_agent=None):
        db.session.add(
            AuditoriaAcesso(
                ator_usuario_id=ator_usuario_id,
                alvo_usuario_id=alvo_usuario_id,
                acao=acao,
                detalhes=detalhes,
                ip_origem=ip_origem,
                user_agent=user_agent,
            )
        )

    def get_user_profile_codes(self, usuario_id):
        rows = (
            db.session.query(PerfilAcesso.codigo)
            .join(UsuarioPerfil, UsuarioPerfil.perfil_id == PerfilAcesso.id)
            .filter(UsuarioPerfil.usuario_id == usuario_id, PerfilAcesso.ativo.is_(True))
            .all()
        )
        return {row[0] for row in rows}

    def get_user_permission_codes(self, usuario):
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
            return {'*'}

        cached = self._get_cache(self._permission_cache, usuario.id)
        if cached is not None:
            return cached

        profile_permissions = (
            db.session.query(PermissaoAcesso.codigo)
            .join(PerfilPermissao, PerfilPermissao.permissao_id == PermissaoAcesso.id)
            .join(UsuarioPerfil, UsuarioPerfil.perfil_id == PerfilPermissao.perfil_id)
            .filter(
                UsuarioPerfil.usuario_id == usuario.id,
                PermissaoAcesso.ativo.is_(True),
            )
            .all()
        )

        user_permissions = (
            db.session.query(PermissaoAcesso.codigo)
            .join(UsuarioPermissao, UsuarioPermissao.permissao_id == PermissaoAcesso.id)
            .filter(
                UsuarioPermissao.usuario_id == usuario.id,
                PermissaoAcesso.ativo.is_(True),
            )
            .all()
        )

        permission_codes = {row[0] for row in profile_permissions}
        permission_codes.update(row[0] for row in user_permissions)

        # Se o usuário não possui permissões explícitas no banco, aplicar permissões padrão do tipo_usuario
        if not permission_codes and usuario.tipo_usuario:
            tipo_str = usuario.tipo_usuario.value if hasattr(usuario.tipo_usuario, 'value') else str(usuario.tipo_usuario)
            default_codes = self.DEFAULT_PROFILE_PERMISSIONS.get(tipo_str, [])
            permission_codes.update(default_codes)

        self._set_cache(self._permission_cache, usuario.id, permission_codes)
        return permission_codes

    def has_permission(self, usuario, codigo_permissao):
        permission_codes = self.get_user_permission_codes(usuario)
        if '*' in permission_codes:
            return True
        if codigo_permissao in permission_codes:
            return True

        modulo = codigo_permissao.split('.')[0]
        return f'{modulo}.*' in permission_codes

    def obter_descendentes_empresa(self, empresa_id):
        """
        Retorna uma lista com o id fornecido e todos os ids das empresas descendentes
        (filiais, unidades, etc.) recursivamente.
        """
        if not empresa_id:
            return []
        return self.obter_descendentes_empresas([empresa_id])

    def obter_empresas_do_grupo(self, empresa_id):
        """
        Retorna uma lista contendo os IDs de todas as empresas do grupo
        (Matriz e todos os seus descendentes/filiais/unidades).
        """
        if not empresa_id:
            return []
        
        # Encontra a raiz (Matriz) da hierarquia
        atual = Empresa.query.get(empresa_id)
        if not atual:
            return [int(empresa_id)]
            
        visited = {atual.id}
        while getattr(atual, 'empresa_pai_id', None) is not None:
            pai_id = atual.empresa_pai_id
            if pai_id in visited:
                break
            pai = Empresa.query.get(pai_id)
            if not pai:
                break
            atual = pai
            visited.add(atual.id)
            
        # Retorna todos os descendentes a partir da Matriz
        return self.obter_descendentes_empresa(atual.id)

    def obter_descendentes_empresas(self, empresa_ids):
        """
        Retorna uma lista com os ids fornecidos e todos os ids das empresas descendentes
        (filiais, unidades, etc.) recursivamente.
        """
        if not empresa_ids:
            return []
        
        ids = set(int(eid) for eid in empresa_ids)
        queue = list(ids)
        while queue:
            current_batch = queue[:]
            queue = []
            
            filhas = [row[0] for row in db.session.query(Empresa.id).filter(Empresa.empresa_pai_id.in_(current_batch)).all()]
            
            for f_id in filhas:
                if f_id not in ids:
                    ids.add(f_id)
                    queue.append(f_id)
        return sorted(list(ids))

    def get_user_scope(self, usuario):
        if usuario.tipo_usuario == TipoUsuarioEnum.SUPERADMIN:
            return {
                'all_empresas': True,
                'empresa_ids': [],
            }

        cached = self._get_cache(self._scope_cache, usuario.id)
        if cached is not None:
            return cached

        # 1. Verificar acessos explicitamente atribuídos ao usuário
        empresa_ids = [
            row[0]
            for row in db.session.query(UsuarioEmpresaAcesso.empresa_id)
            .filter(UsuarioEmpresaAcesso.usuario_id == usuario.id)
            .all()
        ]

        base_ids = set(empresa_ids)
        
        # Apenas se NÃO tiver registros em UsuarioEmpresaAcesso, recorrer ao empresa_filial_id ou empresa_id do cadastro
        if not base_ids:
            if usuario.empresa_filial_id:
                base_ids.add(usuario.empresa_filial_id)
            elif usuario.empresa_id:
                base_ids.add(usuario.empresa_id)

        # Perfis administrativos ATS podem expandir filiais descendentes
        if usuario.tipo_usuario in [TipoUsuarioEnum.ADMIN, TipoUsuarioEnum.ADMINISTRADOR_ATS]:
            final_ids = self.obter_descendentes_empresas(base_ids)
        else:
            # Usuários CONVIDADO, DECISOR, ANALISTA, etc. têm escopo estrito às empresas/filiais permitidas
            final_ids = sorted(list(base_ids))

        scope = {
            'all_empresas': False,
            'empresa_ids': final_ids,
        }

        self._set_cache(self._scope_cache, usuario.id, scope)
        return scope

    def can_access_empresa(self, usuario, empresa_id):
        if empresa_id is None:
            return True
        scope = self.get_user_scope(usuario)
        if scope['all_empresas']:
            return True
        return int(empresa_id) in scope['empresa_ids']

    def can_access_unidade(self, usuario, unidade_id):
        """Verifica se usuario pode acessar uma filial/unidade (consolidadas em Empresa)."""
        if unidade_id is None:
            return True
        # Unidades agora sao empresas com tipo FILIAL/UNIDADE, usar can_access_empresa
        return self.can_access_empresa(usuario, unidade_id)

    def assign_user_profiles(self, ator_usuario_id, alvo_usuario_id, profile_codes, ip_origem=None, user_agent=None):
        target_user = Usuario.query.get(alvo_usuario_id)
        if not target_user:
            raise ValueError('Usuario alvo nao encontrado')

        normalized_codes = sorted(set(profile_codes or []))
        profiles = PerfilAcesso.query.filter(PerfilAcesso.codigo.in_(normalized_codes), PerfilAcesso.ativo.is_(True)).all()
        found_codes = {p.codigo for p in profiles}
        missing = sorted(set(normalized_codes) - found_codes)
        if missing:
            raise ValueError(f'Perfis nao encontrados: {missing}')

        UsuarioPerfil.query.filter_by(usuario_id=alvo_usuario_id).delete()
        for profile in profiles:
            db.session.add(UsuarioPerfil(usuario_id=alvo_usuario_id, perfil_id=profile.id))

        self._registrar_auditoria(
            ator_usuario_id=ator_usuario_id,
            alvo_usuario_id=alvo_usuario_id,
            acao='acessos.assign_profiles',
            detalhes={'profile_codes': normalized_codes},
            ip_origem=ip_origem,
            user_agent=user_agent,
        )
        db.session.commit()
        self._invalidate_cache(alvo_usuario_id)

    def assign_user_permissions(self, ator_usuario_id, alvo_usuario_id, permission_codes, ip_origem=None, user_agent=None):
        target_user = Usuario.query.get(alvo_usuario_id)
        if not target_user:
            raise ValueError('Usuario alvo nao encontrado')

        normalized_codes = sorted(set(permission_codes or []))
        permissions = PermissaoAcesso.query.filter(
            PermissaoAcesso.codigo.in_(normalized_codes),
            PermissaoAcesso.ativo.is_(True),
        ).all()
        found_codes = {p.codigo for p in permissions}
        missing = sorted(set(normalized_codes) - found_codes)
        if missing:
            raise ValueError(f'Permissoes nao encontradas: {missing}')

        UsuarioPermissao.query.filter_by(usuario_id=alvo_usuario_id).delete()
        for permission in permissions:
            db.session.add(UsuarioPermissao(usuario_id=alvo_usuario_id, permissao_id=permission.id))

        self._registrar_auditoria(
            ator_usuario_id=ator_usuario_id,
            alvo_usuario_id=alvo_usuario_id,
            acao='acessos.assign_permissions',
            detalhes={'permission_codes': normalized_codes},
            ip_origem=ip_origem,
            user_agent=user_agent,
        )
        db.session.commit()
        self._invalidate_cache(alvo_usuario_id)

    def assign_user_scope(self, ator_usuario_id, alvo_usuario_id, empresa_ids=None, unidade_ids=None, ip_origem=None, user_agent=None):
        from flask import current_app
        
        target_user = Usuario.query.get(alvo_usuario_id)
        if not target_user:
            raise ValueError('Usuario alvo nao encontrado')

        current_app.logger.info(f'[ASSIGN_SCOPE] Entrada: ator={ator_usuario_id}, alvo={alvo_usuario_id}')
        current_app.logger.info(f'[ASSIGN_SCOPE] empresa_ids recebidos: {empresa_ids} (tipo: {type(empresa_ids).__name__})')
        current_app.logger.info(f'[ASSIGN_SCOPE] unidade_ids recebidos: {unidade_ids}')

        normalized_empresa_ids = sorted({int(item) for item in (empresa_ids or [])})
        current_app.logger.info(f'[ASSIGN_SCOPE] Empresas normalizadas: {normalized_empresa_ids}')
        
        # Se unidade_ids foi passado (legado), converter para empresa_ids
        if unidade_ids:
            filiais_unidades = db.session.query(Empresa.id).filter(
                Empresa.id.in_(unidade_ids),
                Empresa.tipo.in_(['FILIAL', 'UNIDADE'])
            ).all()
            filial_unidade_ids = {row[0] for row in filiais_unidades}
            normalized_empresa_ids = sorted(set(normalized_empresa_ids) | filial_unidade_ids)
            current_app.logger.info(f'[ASSIGN_SCOPE] Após merge com unidades: {normalized_empresa_ids}')

        if normalized_empresa_ids:
            empresas_validas = db.session.query(Empresa.id).filter(Empresa.id.in_(normalized_empresa_ids)).all()
            empresas_validas_ids = {row[0] for row in empresas_validas}
            missing_empresas = sorted(set(normalized_empresa_ids) - empresas_validas_ids)
            current_app.logger.info(f'[ASSIGN_SCOPE] Empresas válidas no BD: {sorted(empresas_validas_ids)}')
            if missing_empresas:
                current_app.logger.error(f'[ASSIGN_SCOPE] ✗ Empresas não encontradas: {missing_empresas}')
                raise ValueError(f'Empresas nao encontradas: {missing_empresas}')

        # Deletar acessos antigos
        old_count = UsuarioEmpresaAcesso.query.filter_by(usuario_id=alvo_usuario_id).count()
        current_app.logger.info(f'[ASSIGN_SCOPE] Deletando {old_count} acessos antigos para usuário {alvo_usuario_id}')
        UsuarioEmpresaAcesso.query.filter_by(usuario_id=alvo_usuario_id).delete()

        # Adicionar novos acessos
        current_app.logger.info(f'[ASSIGN_SCOPE] ✓ Adicionando {len(normalized_empresa_ids)} novos acessos')
        for idx, empresa_id in enumerate(normalized_empresa_ids):
            current_app.logger.info(f'[ASSIGN_SCOPE]   [{idx+1}] Adicionando usuário {alvo_usuario_id} → empresa {empresa_id}')
            db.session.add(UsuarioEmpresaAcesso(usuario_id=alvo_usuario_id, empresa_id=empresa_id))

        self._registrar_auditoria(
            ator_usuario_id=ator_usuario_id,
            alvo_usuario_id=alvo_usuario_id,
            acao='acessos.assign_scope',
            detalhes={
                'empresa_ids': normalized_empresa_ids,
            },
            ip_origem=ip_origem,
            user_agent=user_agent,
        )
        db.session.commit()
        current_app.logger.info(f'[ASSIGN_SCOPE] ✓ Commit concluído. {len(normalized_empresa_ids)} empresas associadas.')
        self._invalidate_cache(alvo_usuario_id)

    def get_user_access_snapshot(self, usuario_id):
        usuario = Usuario.query.get(usuario_id)
        if not usuario:
            raise ValueError('Usuario nao encontrado')

        profile_codes = sorted(self.get_user_profile_codes(usuario_id))
        permission_codes = sorted(self.get_user_permission_codes(usuario))
        scope = self.get_user_scope(usuario)

        return {
            'usuario': {
                'id': usuario.id,
                'email': usuario.email,
                'nome': usuario.nome,
                'tipo_usuario': usuario.tipo_usuario.value if usuario.tipo_usuario else None,
                'empresa_id_base': usuario.empresa_id,
                'empresa_filial_id': usuario.empresa_filial_id,
                'ativo': usuario.ativo,
            },
            'perfis': profile_codes,
            'permissoes': permission_codes,
            'escopo': scope,
        }

    def list_auditoria(self, alvo_usuario_id=None, limit=100):
        query = AuditoriaAcesso.query
        if alvo_usuario_id:
            query = query.filter_by(alvo_usuario_id=alvo_usuario_id)

        rows = query.order_by(AuditoriaAcesso.data_evento.desc()).limit(limit).all()
        return [
            {
                'id': row.id,
                'ator_usuario_id': row.ator_usuario_id,
                'alvo_usuario_id': row.alvo_usuario_id,
                'acao': row.acao,
                'detalhes': row.detalhes,
                'ip_origem': row.ip_origem,
                'user_agent': row.user_agent,
                'data_evento': row.data_evento.isoformat() if row.data_evento else None,
            }
            for row in rows
        ]


access_control_service = AccessControlService()
