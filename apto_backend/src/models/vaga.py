"""
Modelo para Vagas (Posições em Aberto)
"""
import json
from datetime import datetime, date
from sqlalchemy import String, Boolean, DateTime, Text, Integer, Float, Enum
from enum import Enum as PyEnum
from . import db


def _safe_isoformat(dt_value):
    """
    Safely convert datetime/date to ISO format string.
    Handles cases where the value is already a string.
    """
    if dt_value is None:
        return None
    if isinstance(dt_value, str):
        return dt_value
    if isinstance(dt_value, (datetime, date)):
        return dt_value.isoformat()
    return None

class StatusVagaEnum(PyEnum):
    EM_ANDAMENTO = "EM_ANDAMENTO"
    CONCLUIDA = "CONCLUIDA"
    PAUSADA = "PAUSADA"
    CANCELADA = "CANCELADA"

class TipoVagaEnum(PyEnum):
    INTERNA = "INTERNA"
    EXTERNA = "EXTERNA"
    AMBAS = "AMBAS"

class RegimeTrabalhoEnum(PyEnum):
    PRESENCIAL = "PRESENCIAL"
    HIBRIDO = "HIBRIDO"
    HOME_OFFICE = "HOME_OFFICE"

class TipoContratoEnum(PyEnum):
    CLT = "CLT"
    PJ = "PJ"
    ESTAGIO = "ESTAGIO"
    TEMPORARIO = "TEMPORARIO"

class JornadaTrabalhoEnum(PyEnum):
    INTEGRAL = "INTEGRAL"
    PARCIAL = "PARCIAL"

class NivelEscolaridadeEnum(PyEnum):
    FUNDAMENTAL = "FUNDAMENTAL"
    MEDIO = "MEDIO"
    TECNICO = "TECNICO"
    SUPERIOR_INCOMPLETO = "SUPERIOR_INCOMPLETO"
    SUPERIOR_COMPLETO = "SUPERIOR_COMPLETO"
    POS_GRADUACAO = "POS_GRADUACAO"
    MESTRADO = "MESTRADO"
    DOUTORADO = "DOUTORADO"

class Vaga(db.Model):
    """
    Modelo para representar vagas de emprego
    """
    __tablename__ = 'vagas'

    id = db.Column(db.Integer, primary_key=True)
    titulo = db.Column(String(255), nullable=False, index=True)
    codigo = db.Column(String(50), nullable=False, unique=True, index=True)
    descricao = db.Column(Text, nullable=True)
    area_atuacao = db.Column(String(100), nullable=True)
    tipo_vaga = db.Column(db.Enum(TipoVagaEnum), nullable=False, default=TipoVagaEnum.EXTERNA)
    
    # Requisitos (doc.txt 5.2 - Etapa 3 e 4)
    nivel_escolaridade = db.Column(db.Enum(NivelEscolaridadeEnum), nullable=True)
    cursos_relevantes = db.Column(Text, nullable=True)  # JSON array de cursos
    anos_experiencia = db.Column(Integer, nullable=True, default=0)
    experiencias_relevantes = db.Column(Text, nullable=True)
    
    # Localização (doc.txt 5.2 - Etapa 5)
    regime_trabalho = db.Column(db.Enum(RegimeTrabalhoEnum), nullable=False)
    endereco = db.Column(String(255), nullable=True)
    cidade = db.Column(String(100), nullable=True)
    estado = db.Column(String(2), nullable=True)
    pais = db.Column(String(100), nullable=True, default="Brasil")
    
    # Forma de Contratação (doc.txt 5.2 - Etapa 6)
    tipo_contrato = db.Column(db.Enum(TipoContratoEnum), nullable=False)
    jornada_trabalho = db.Column(db.Enum(JornadaTrabalhoEnum), nullable=False)
    horario_inicio = db.Column(String(5), nullable=True)  # HH:MM
    horario_fim = db.Column(String(5), nullable=True)     # HH:MM
    
    # Remuneração e Benefícios (doc.txt 5.2 - Etapa 8)
    salario_minimo = db.Column(Float, nullable=True)
    salario_maximo = db.Column(Float, nullable=True)
    margem_comissao = db.Column(Float, nullable=True)  # Percentual ou valor de comissão
    beneficios = db.Column(Text, nullable=True)  # JSON: ["VR", "VT", "Plano Saúde", ...]
    
    # Responsabilidades (doc.txt 5.2 - Etapa 2)
    responsabilidades = db.Column(Text, nullable=True)  # Descrição de responsabilidades
    requisitos = db.Column(Text, nullable=True)  # Requisitos da vaga
    
    # Idiomas (doc.txt 5.2 - Etapa 11)
    idiomas = db.Column(Text, nullable=True)  # JSON: [{"idioma": "Inglês", "nivel": "Avançado"}, ...]
    
    # Soft Skills (doc.txt 5.2 - Etapa 12)
    soft_skills = db.Column(Text, nullable=True)  # JSON: ["Liderança", "Comunicação", ...]
    
    # Fluxo de Etapas vinculado (doc.txt 4.3)
    fluxo_etapas_id = db.Column(db.Integer, db.ForeignKey('fluxos_etapas.id'), nullable=True)  # Fluxo modelo
    
    # Metadados (doc.txt 5.2 - Etapa 13)
    status = db.Column(db.Enum(StatusVagaEnum), nullable=False, default=StatusVagaEnum.EM_ANDAMENTO, index=True)
    data_publicacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_fechamento = db.Column(DateTime, nullable=True)
    justificativa_abertura = db.Column(Text, nullable=True)
    justificativa_fechamento = db.Column(Text, nullable=True)
    empresa_confidencial = db.Column(Boolean, nullable=False, default=False)
    logo_vaga_url = db.Column(String(255), nullable=True)  # doc.txt 5.2 - Etapa 14
    
    # Visualizações (doc.txt 7.3)
    total_visualizacoes = db.Column(Integer, nullable=False, default=0)
    
    # Número de vagas disponíveis
    vagas_disponiveis = db.Column(Integer, nullable=True, default=1)
    
    # Multi-tenancy
    empresa_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=False, index=True)
    empresa_filial_id = db.Column(db.Integer, db.ForeignKey('empresa.id'), nullable=True, index=True)  # Filial/unidade responsável
    
    # Auditoria
    criado_por = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=True)
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)
    data_atualizacao = db.Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relacionamentos
    candidatos = db.relationship('Candidato', backref='vaga', lazy=True)
    etapas_processo = db.relationship('EtapaProcesso', backref='vaga', lazy=True, cascade='all, delete-orphan', order_by='EtapaProcesso.ordem')
    setores = db.relationship('SetorVaga', backref='vaga', lazy=True, cascade='all, delete-orphan')
    empresa_filial = db.relationship('Empresa', foreign_keys=[empresa_filial_id], lazy=True)
    empresa = db.relationship('Empresa', foreign_keys=[empresa_id], lazy=True)
    fluxo_modelo = db.relationship('FluxoEtapas', backref='vagas_vinculadas', lazy=True)
    tags = db.relationship('Tag', secondary='vagas_tags', back_populates='vagas', lazy='select')

    def __repr__(self):
        return f'<Vaga {self.titulo} ({self.codigo})>'

    def to_dict(self):
        import json
        
        # Helper to parse JSON fields
        def parse_json_field(field_value):
            if field_value is None:
                return None
            if isinstance(field_value, str):
                try:
                    return json.loads(field_value)
                except (json.JSONDecodeError, ValueError):
                    return None
            return field_value
        
        # Usa o relacionamento já carregado (eager-loaded) para contar candidaturas
        try:
            total_candidatos = len(self.candidaturas)
        except Exception as e:
            print(f"Erro ao contar candidatos para vaga {self.id}: {e}")
            total_candidatos = 0

        return {
            'id': self.id,
            'titulo': self.titulo,
            'codigo': self.codigo,
            'descricao': self.descricao,
            'area_atuacao': self.area_atuacao,
            'tipo_vaga': self.tipo_vaga.value if self.tipo_vaga else None,
            'nivel_escolaridade': self.nivel_escolaridade.value if self.nivel_escolaridade else None,
            'cursos_relevantes': self.cursos_relevantes,
            'anos_experiencia': self.anos_experiencia,
            'experiencias_relevantes': self.experiencias_relevantes,
            'regime_trabalho': self.regime_trabalho.value if self.regime_trabalho else None,
            'endereco': self.endereco,
            'cidade': self.cidade,
            'estado': self.estado,
            'pais': self.pais,
            'tipo_contrato': self.tipo_contrato.value if self.tipo_contrato else None,
            'jornada_trabalho': self.jornada_trabalho.value if self.jornada_trabalho else None,
            'horario_inicio': self.horario_inicio,
            'horario_fim': self.horario_fim,
            'salario_minimo': self.salario_minimo,
            'salario_maximo': self.salario_maximo,
            'margem_comissao': self.margem_comissao,
            'beneficios': parse_json_field(self.beneficios),
            'idiomas': parse_json_field(self.idiomas),
            'soft_skills': parse_json_field(self.soft_skills),
            'responsabilidades': self.responsabilidades,
            'requisitos': self.requisitos,
            'fluxo_etapas_id': self.fluxo_etapas_id,
            'status': self.status.value if self.status else None,
            'data_publicacao': _safe_isoformat(self.data_publicacao),
            'data_fechamento': _safe_isoformat(self.data_fechamento),
            'justificativa_abertura': self.justificativa_abertura,
            'justificativa_fechamento': self.justificativa_fechamento,
            'empresa_confidencial': self.empresa_confidencial,
            'logo_vaga_url': self.logo_vaga_url,
            'empresa_id': self.empresa_id,
            'empresa_nome': (self.empresa.nome_fantasia or self.empresa.nome) if self.empresa else None,
            'empresa_razao_social': (self.empresa.razao_social if self.empresa and hasattr(self.empresa, 'razao_social') else None),
            'empresa_logo_url': self.empresa.logo_url if self.empresa else None,
            'empresa_filial_id': self.empresa_filial_id,
            'empresa_filial_nome': (self.empresa_filial.nome_fantasia or self.empresa_filial.nome) if self.empresa_filial else None,
            'empresa_filial_razao_social': (self.empresa_filial.razao_social if self.empresa_filial and hasattr(self.empresa_filial, 'razao_social') else None),
            'setor': self.setores[0].setor_nome if self.setores else None,
            'setores': [s.to_dict() for s in self.setores],
            'total_candidatos': total_candidatos,
            'vagas_disponiveis': self.vagas_disponiveis or 1,
            'total_visualizacoes': self.total_visualizacoes,
            'tags': [t.to_dict() for t in self.tags],
            'data_criacao': _safe_isoformat(self.data_criacao),
            'data_atualizacao': _safe_isoformat(self.data_atualizacao),
        }

    def to_dict_completo(self):
        """Retorna a vaga com todos os relacionamentos"""
        from sqlalchemy import text
        
        candidatos_lista = [c.to_dict() for c in self.candidaturas]
        
        # Buscar etapas do fluxo com query explícita SQL
        etapas_fluxo = None
        if self.fluxo_etapas_id:
            try:
                # Query para trazer as etapas do fluxo e contagem de candidatos
                # ✅ CORREÇÃO: Conta candidatos que estão na etapa atual (seja ela de processo ou de modelo)
                query = text("""
                    SELECT efm.id, efm.fluxo_id, efm.tipo_etapa, efm.ordem, efm.titulo, 
                           efm.descricao, efm.responsavel_tipo, efm.duracao_estimada, 
                           efm.data_criacao, efm.sub_etapas,
                           (SELECT COUNT(*) FROM candidato_vaga cv 
                            WHERE cv.vaga_id = :vaga_id 
                            AND (cv.etapa_atual_id = efm.id OR cv.etapa_atual_nome = efm.titulo)) as total_candidatos
                    FROM etapas_fluxo_modelo efm
                    WHERE efm.fluxo_id = :fluxo_id
                    ORDER BY efm.ordem
                """)
                result = db.session.execute(query, {'vaga_id': self.id, 'fluxo_id': self.fluxo_etapas_id})
                etapas_list = []
                for row in result:
                    etapas_list.append({
                        'id': row[0],
                        'fluxo_id': row[1],
                        'tipo_etapa': row[2],
                        'ordem': row[3],
                        'titulo': row[4],
                        'descricao': row[5],
                        'responsavel_tipo': row[6],
                        'duracao_estimada': row[7],
                        'data_criacao': row[8].isoformat() if row[8] else None,
                        'total_candidatos': row[10] or 0,
                        'sub_etapas': row[9]
                    })
                
                for etapa in etapas_list:
                    if etapa.get('sub_etapas'):
                        try:
                            subs = json.loads(etapa['sub_etapas']) if isinstance(etapa['sub_etapas'], str) else etapa['sub_etapas']
                            if isinstance(subs, list):
                                for s in subs:
                                    s_id = str(s.get('id', ''))
                                    # Conta candidatos nesta subetapa
                                    s['total_candidatos'] = len([
                                        c for c in candidatos_lista 
                                        if str(c.get('etapa_atual_id')) == str(etapa['id']) 
                                        and str(c.get('sub_etapa_id')) == s_id
                                    ])
                                etapa['sub_etapas_list'] = subs
                        except Exception as e:
                            print(f"  ❌ Erro ao processar sub_etapas: {e}")
                            etapa['sub_etapas_list'] = []

                # Montar o fluxo_etapas
                if self.fluxo_modelo:
                    etapas_fluxo = self.fluxo_modelo.to_dict()
                    # Sobrescrever etapas com as obtidas da query (que contém as contagens)
                    etapas_fluxo['etapas'] = etapas_list
                else:
                    # Fallback: se não carregar o relacionamento, monta o dict básico
                    etapas_fluxo = {
                        'id': self.fluxo_etapas_id,
                        'etapas': etapas_list
                    }
            except Exception as e:
                print(f"  ❌ Erro na query: {e}")
                # Fallback para o relacionamento ORM normal
                if self.fluxo_modelo:
                    etapas_fluxo = self.fluxo_modelo.to_dict()
                    print(f"  - Usando fallback fluxo_modelo.to_dict()")

        return {
            **self.to_dict(),
            'candidatos': candidatos_lista,
            'etapas_processo': [e.to_dict() for e in self.etapas_processo],
            'fluxo_etapas': etapas_fluxo,
            'setores': [s.to_dict() for s in self.setores],
        }

    def to_dict_publico(self):
        """Retorna a vaga com informações públicas apropriadas para candidatos externos.
        Não expõe candidatos, fluxos internos, nem responsáveis/colaboradores por etapa.
        """
        import json
        dados = self.to_dict()
        
        # Remover campos internos, de métricas e de fluxos
        dados.pop('candidatos', None)
        dados.pop('fluxo_etapas', None)
        dados.pop('fluxo_etapas_id', None)
        dados.pop('total_candidatos', None)
        dados.pop('total_visualizacoes', None)
        dados.pop('justificativa_abertura', None)
        dados.pop('justificativa_fechamento', None)
        
        # Mascarar dados se a empresa for confidencial
        if self.empresa_confidencial:
            dados['empresa_nome'] = "Empresa Confidencial"
            dados['empresa_razao_social'] = "Empresa Confidencial"
            dados['empresa_logo_url'] = None
            dados['empresa_filial_nome'] = None
            dados['empresa_filial_razao_social'] = None
            dados['logo_vaga_url'] = None
        
        # Serializar etapas de processo de forma pública (sem responsavel_id/responsavel_info/total_candidatos)
        etapas_publicas = []
        for etapa in self.etapas_processo:
            sub_etapas = []
            if etapa.sub_etapas:
                if isinstance(etapa.sub_etapas, str):
                    try:
                        sub_etapas = json.loads(etapa.sub_etapas)
                    except Exception:
                        sub_etapas = []
                else:
                    sub_etapas = etapa.sub_etapas
            
            etapas_publicas.append({
                'id': etapa.id,
                'vaga_id': etapa.vaga_id,
                'tipo_etapa': etapa.tipo_etapa.value if etapa.tipo_etapa else None,
                'ordem': etapa.ordem,
                'titulo': etapa.titulo,
                'descricao': etapa.descricao,
                'duracao_estimada': etapa.duracao_estimada,
                'sub_etapas': sub_etapas
            })
            
        # Adicionar slug amigável para SEO
        try:
            from src.utils.seo_prerender import gerar_slug_vaga
            dados['slug'] = gerar_slug_vaga(self)
        except Exception:
            dados['slug'] = str(self.id)

        dados['etapas_processo'] = etapas_publicas
        dados['setores'] = [s.to_dict() for s in self.setores]
        return dados




class SetorVaga(db.Model):
    """
    Modelo para relacionar vagas com setores
    """
    __tablename__ = 'setor_vaga'

    id = db.Column(db.Integer, primary_key=True)
    vaga_id = db.Column(db.Integer, db.ForeignKey('vagas.id'), nullable=False)
    setor_nome = db.Column(String(100), nullable=False)
    data_criacao = db.Column(DateTime, nullable=False, default=datetime.utcnow)

    def __repr__(self):
        return f'<SetorVaga {self.setor_nome}>'

    def to_dict(self):
        return {
            'id': self.id,
            'setor_nome': self.setor_nome,
            'data_criacao': _safe_isoformat(self.data_criacao),
        }
