from datetime import datetime
from sqlalchemy import String, Boolean, DateTime, Text, Integer, ForeignKey
from enum import Enum as PyEnum
from . import db


class TipoEmpresaEnum(PyEnum):
    MATRIZ = "MATRIZ"
    FILIAL = "FILIAL"
    UNIDADE = "UNIDADE"



class Empresa(db.Model):
    """
    Modelo para representar empresas (clientes) no sistema.
    Estrutura hierárquica: MATRIZ -> FILIAL -> UNIDADE
    Cada empresa é um tenant separado com seus próprios dados.
    """
    __tablename__ = 'empresa'

    id = db.Column(db.Integer, primary_key=True)
    razao_social = db.Column(String(255), nullable=True, index=True)  # Nome jurídico
    nome_fantasia = db.Column(String(255), nullable=False, index=True)  # Nome comercial
    nome = db.Column(String(255), nullable=False, index=True)  # Pode ser duplicado em filiais
    cnpj = db.Column(String(18), nullable=True)  # Formato: XX.XXX.XXX/XXXX-XX - pode ser null para filiais
    tipo = db.Column(db.Enum(TipoEmpresaEnum), nullable=False, default=TipoEmpresaEnum.MATRIZ)  # MATRIZ, FILIAL ou UNIDADE
    empresa_pai_id = db.Column(db.Integer, ForeignKey('empresa.id'), nullable=True)  # Matriz/Filial pai (NULL = raiz)
    criado_por = db.Column(db.Integer, ForeignKey('usuarios.id'), nullable=True)  # Quem criou
    email = db.Column(String(255), nullable=True)
    telefone = db.Column(String(20), nullable=True)
    endereco = db.Column(Text, nullable=True)  # Logradouro, número, complemento
    complemento = db.Column(String(255), nullable=True)  # Complemento do endereço
    bairro = db.Column(String(100), nullable=True)
    cidade = db.Column(String(100), nullable=True)
    estado = db.Column(String(2), nullable=True)
    cep = db.Column(String(9), nullable=True)
    codigo = db.Column(String(50), nullable=True)  # Código interno - pode ser null ou duplicado em filiais
    responsavel = db.Column(String(255), nullable=True)  # Nome do responsável
    cargo_responsavel = db.Column(String(100), nullable=True)  # Cargo do responsável
    descricao = db.Column(Text, nullable=True)  # Descrição institucional
    logo_url = db.Column(String(255), nullable=True)  # Logotipo da empresa
    status = db.Column(String(20), nullable=False, default='ATIVA')  # ATIVA, INATIVA, SUSPENSA
    plano = db.Column(String(50), nullable=False, default='BASICO')  # BASICO, PROFISSIONAL, ENTERPRISE
    
    # Página de Carreiras (Employer Branding)
    carreiras_url = db.Column(String(255), nullable=True)  # URL da página de carreiras
    carreiras_descricao = db.Column(Text, nullable=True)  # Descrição para a página de carreiras
    carreiras_banner_url = db.Column(String(255), nullable=True)  # Banner da página de carreiras
    
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relacionamentos hierárquicos
    empresas_filhas = db.relationship('Empresa', backref=db.backref('empresa_pai', remote_side='Empresa.id'), lazy=True)
    usuarios = db.relationship('Usuario', foreign_keys='Usuario.empresa_id', lazy=True)
    criador = db.relationship('Usuario', foreign_keys=[criado_por], lazy=True)

    def __repr__(self):
        return f'<Empresa {self.nome} ({self.tipo.value if self.tipo else "?"}) ({self.id})>'

    def to_dict(self):
        """Converte a empresa para dicionário"""
        return {
            'id': self.id,
            'razao_social': self.razao_social,
            'nome_fantasia': self.nome_fantasia,
            'nome': self.nome,
            'cnpj': self.cnpj,
            'tipo': self.tipo.value if self.tipo else None,
            'empresa_pai_id': self.empresa_pai_id,
            'criado_por': self.criado_por,
            'email': self.email,
            'telefone': self.telefone,
            'endereco': self.endereco,
            'complemento': self.complemento,
            'bairro': self.bairro,
            'cidade': self.cidade,
            'estado': self.estado,
            'cep': self.cep,
            'codigo': self.codigo,
            'responsavel': self.responsavel,
            'cargo_responsavel': self.cargo_responsavel,
            'descricao': self.descricao,
            'logo_url': self.logo_url,
            'status': self.status,
            'plano': self.plano,
            'carreiras_url': self.carreiras_url,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'data_atualizacao': self.data_atualizacao.isoformat() if self.data_atualizacao else None,
            'total_usuarios': len(self.usuarios) if self.usuarios else 0,
            'total_filhos': len(self.empresas_filhas) if self.empresas_filhas else 0,
        }

    def to_dict_completo(self):
        """Retorna dados completos da empresa com todos os relacionamentos"""
        return {
            **self.to_dict(),
            'carreiras_descricao': self.carreiras_descricao,
            'carreiras_banner_url': self.carreiras_banner_url,
            'empresas_filhas': [f.to_dict() for f in self.empresas_filhas] if self.empresas_filhas else [],
            'usuarios': [u.to_dict() for u in self.usuarios] if self.usuarios else [],
        }
    
    def get_hierarquia(self):
        """Retorna a hierarquia completa: MATRIZ > FILIAL > UNIDADE"""
        caminho = [self]
        atual = self
        visited = {self.id}
        while atual.empresa_pai_id:
            if atual.empresa_pai_id in visited:
                break
            atual = Empresa.query.get(atual.empresa_pai_id)
            if not atual:
                break
            visited.add(atual.id)
            caminho.insert(0, atual)
        return caminho
    
    def get_hierarquia_texto(self):
        """Retorna texto da hierarquia: MATRIZ (1) > FILIAL (2) > UNIDADE (3)"""
        return ' > '.join([f"{e.nome} ({e.tipo.value})" for e in self.get_hierarquia()])
