"""
Utilitário para validar acesso a empresas e filiais/unidades
Garante isolamento de dados por empresa hierarquicamente
"""
import logging
from sqlalchemy import and_, func
from src.models import db, UsuarioEmpresaAcesso, Empresa

logger = logging.getLogger(__name__)



def validar_email_disponivel(email, empresa_id_excluir=None):
    """
    Valida se um email está disponível (não duplicado).
    Comparação case-insensitive usando LOWER() do BD.
    
    Args:
        email: Email a validar
        empresa_id_excluir: ID da empresa a excluir da busca (para updates)
    
    Returns:
        Tupla (sucesso: bool, mensagem_erro: str)
    """
    if not email or not email.strip():
        logger.debug("[VALIDACAO] Email vazio/None - considerado válido")
        return True, None
    
    email = email.strip().lower()
    logger.debug(f"[VALIDACAO EMAIL] Buscando por email: '{email}'")
    
    # Usar func.lower() para comparação case-insensitive segura no PostgreSQL
    query = Empresa.query.filter(
        func.lower(Empresa.email) == email
    )
    
    if empresa_id_excluir:
        query = query.filter(Empresa.id != empresa_id_excluir)
    
    existe = query.first()
    if existe:
        logger.warning(f"[VALIDACAO EMAIL] Email '{email}' já existe! ID: {existe.id}")
        return False, f"Este email '{email}' já está em uso por outra empresa."
    
    logger.debug(f"[VALIDACAO EMAIL] Email '{email}' disponível")
    return True, None


def validar_cnpj_disponivel(cnpj, empresa_id_excluir=None):
    """
    Valida se um CNPJ está disponível (não duplicado).
    Comparação case-insensitive usando LOWER() do BD.
    
    Args:
        cnpj: CNPJ a validar
        empresa_id_excluir: ID da empresa a excluir da busca (para updates)
    
    Returns:
        Tupla (sucesso: bool, mensagem_erro: str)
    """
    if not cnpj or not cnpj.strip():
        logger.debug("[VALIDACAO] CNPJ vazio/None - considerado válido")
        return True, None
    
    cnpj = cnpj.strip().lower()
    logger.debug(f"[VALIDACAO CNPJ] Buscando por CNPJ: '{cnpj}'")
    
    # Usar func.lower() para comparação case-insensitive segura no PostgreSQL
    query = Empresa.query.filter(
        func.lower(Empresa.cnpj) == cnpj
    )
    
    if empresa_id_excluir:
        query = query.filter(Empresa.id != empresa_id_excluir)
    
    existe = query.first()
    if existe:
        logger.warning(f"[VALIDACAO CNPJ] CNPJ '{cnpj}' já existe! ID: {existe.id}")
        return False, f"Este CNPJ '{cnpj}' já está em uso por outra empresa."
    
    logger.debug(f"[VALIDACAO CNPJ] CNPJ '{cnpj}' disponível")
    return True, None


def validar_nome_disponivel(nome, empresa_id_excluir=None):
    """
    Valida se um nome está disponível (não duplicado).
    Comparação case-insensitive usando LOWER() do BD.
    
    Args:
        nome: Nome a validar
        empresa_id_excluir: ID da empresa a excluir da busca (para updates)
    
    Returns:
        Tupla (sucesso: bool, mensagem_erro: str)
    """
    if not nome or not nome.strip():
        logger.debug("[VALIDACAO] Nome vazio/None")
        return False, "Nome é obrigatório."
    
    nome = nome.strip().lower()
    logger.debug(f"[VALIDACAO NOME] Buscando por nome: '{nome}'")
    
    # Usar func.lower() para comparação case-insensitive segura no PostgreSQL
    query = Empresa.query.filter(
        func.lower(Empresa.nome) == nome
    )
    
    if empresa_id_excluir:
        query = query.filter(Empresa.id != empresa_id_excluir)
    
    existe = query.first()
    if existe:
        logger.warning(f"[VALIDACAO NOME] Nome '{nome}' já existe! ID: {existe.id}")
        return False, f"Já existe uma empresa com o nome '{nome}'."
    
    logger.debug(f"[VALIDACAO NOME] Nome '{nome}' disponível")
    return True, None


def validar_campos_empresa_criacao(dados):
    """
    Valida todos os campos únicos para criação de empresa.
    
    Args:
        dados: Dicionário com dados da empresa
    
    Returns:
        Tupla (sucesso: bool, mensagem_erro: str ou None)
    """
    logger.info(f"[VALIDACAO CRIACAO] Iniciando validação com: nome='{dados.get('nome')}', email='{dados.get('email')}', cnpj='{dados.get('cnpj')}'")
    
    # Validar nome (obrigatório)
    sucesso, msg = validar_nome_disponivel(dados.get('nome'))
    if not sucesso:
        logger.warning(f"[VALIDACAO CRIACAO] Falhou na validação de nome: {msg}")
        return False, msg
    
    # Validar email
    sucesso, msg = validar_email_disponivel(dados.get('email'))
    if not sucesso:
        logger.warning(f"[VALIDACAO CRIACAO] Falhou na validação de email: {msg}")
        return False, msg
    
    # Validar CNPJ
    sucesso, msg = validar_cnpj_disponivel(dados.get('cnpj'))
    if not sucesso:
        logger.warning(f"[VALIDACAO CRIACAO] Falhou na validação de CNPJ: {msg}")
        return False, msg
    
    logger.info("[VALIDACAO CRIACAO] ✓ Todos os campos são válidos")
    return True, None


def validar_campos_empresa_atualizacao(dados, empresa_id):
    """
    Valida todos os campos únicos para atualização de empresa.
    
    Args:
        dados: Dicionário com dados a atualizar
        empresa_id: ID da empresa sendo atualizada
    
    Returns:
        Tupla (sucesso: bool, mensagem_erro: str ou None)
    """
    logger.info(f"[VALIDACAO UPDATE] Iniciando validação para empresa {empresa_id} com dados: {list(dados.keys())}")
    
    # Validar nome
    if 'nome' in dados:
        sucesso, msg = validar_nome_disponivel(dados.get('nome'), empresa_id_excluir=empresa_id)
        if not sucesso:
            logger.warning(f"[VALIDACAO UPDATE] Falhou na validação de nome: {msg}")
            return False, msg
    
    # Validar email
    if 'email' in dados:
        sucesso, msg = validar_email_disponivel(dados.get('email'), empresa_id_excluir=empresa_id)
        if not sucesso:
            logger.warning(f"[VALIDACAO UPDATE] Falhou na validação de email: {msg}")
            return False, msg
    
    # Validar CNPJ
    if 'cnpj' in dados:
        sucesso, msg = validar_cnpj_disponivel(dados.get('cnpj'), empresa_id_excluir=empresa_id)
        if not sucesso:
            logger.warning(f"[VALIDACAO UPDATE] Falhou na validação de CNPJ: {msg}")
            return False, msg
            
    # Evitar loop hierárquico
    if 'empresa_pai_id' in dados:
        empresa_pai_id_val = dados.get('empresa_pai_id')
        if empresa_pai_id_val is not None and empresa_pai_id_val != 0 and empresa_pai_id_val != '':
            try:
                empresa_pai_id = int(empresa_pai_id_val)
            except (ValueError, TypeError):
                empresa_pai_id = None
            
            if empresa_pai_id:
                if empresa_pai_id == empresa_id:
                    return False, "Uma empresa/unidade não pode ser pai de si mesma."
                
                # O pai não pode ser um descendente da empresa atual
                from src.services.access_control_service import access_control_service
                descendentes = access_control_service.obter_descendentes_empresa(empresa_id)
                if empresa_pai_id in descendentes:
                    return False, "Loop hierárquico detectado: a empresa pai não pode ser ela mesma ou um de seus descendentes."
    
    logger.info(f"[VALIDACAO UPDATE] ✓ Todos os campos da empresa {empresa_id} são válidos")
    return True, None


def validar_acesso_empresa(usuario_id, empresa_id):
    """
    Valida se o usuário tem acesso à empresa
    
    Args:
        usuario_id: ID do usuário
        empresa_id: ID da empresa a ser acessada
    
    Returns:
        True se tem acesso, False caso contrário
    """
    if not empresa_id:
        return False
    
    acesso = db.session.query(UsuarioEmpresaAcesso).filter(
        and_(
            UsuarioEmpresaAcesso.usuario_id == usuario_id,
            UsuarioEmpresaAcesso.empresa_id == empresa_id
        )
    ).first()
    
    return acesso is not None


def validar_acesso_unidade(usuario_id, unidade_id):
    """
    Valida se o usuário tem acesso à filial/unidade (agora é empresa com tipo FILIAL ou UNIDADE)
    
    Args:
        usuario_id: ID do usuário
        unidade_id: ID da filial/unidade (agora referencia empresa.id)
    
    Returns:
        True se tem acesso, False caso contrário
    """
    if not unidade_id:
        return False
    
    # Filiais e unidades agora são empresas, validar via UsuarioEmpresaAcesso
    acesso = db.session.query(UsuarioEmpresaAcesso).filter(
        and_(
            UsuarioEmpresaAcesso.usuario_id == usuario_id,
            UsuarioEmpresaAcesso.empresa_id == unidade_id
        )
    ).first()
    
    return acesso is not None


def obter_empresas_usuario(usuario_id):
    """
    Retorna lista de IDs de empresas que o usuário tem acesso
    
    Args:
        usuario_id: ID do usuário
    
    Returns:
        Lista de IDs de empresas
    """
    acessos = db.session.query(UsuarioEmpresaAcesso).filter(
        UsuarioEmpresaAcesso.usuario_id == usuario_id
    ).all()
    
    return [acesso.empresa_id for acesso in acessos]


def obter_unidades_usuario(usuario_id):
    """
    Retorna lista de IDs de filiais/unidades (agora resumidas como empresas) que o usuário tem acesso
    Filtra apenas empresas com tipo='FILIAL' ou 'UNIDADE'
    
    Args:
        usuario_id: ID do usuário
    
    Returns:
        Lista de IDs de filiais/unidades
    """
    from src.models.empresa import Empresa
    
    acessos = db.session.query(UsuarioEmpresaAcesso).filter(
        UsuarioEmpresaAcesso.usuario_id == usuario_id
    ).all()
    
    unidade_ids = []
    for acesso in acessos:
        empresa = db.session.query(Empresa).get(acesso.empresa_id)
        if empresa and empresa.tipo.value in ['FILIAL', 'UNIDADE']:
            unidade_ids.append(acesso.empresa_id)
    
    return unidade_ids
