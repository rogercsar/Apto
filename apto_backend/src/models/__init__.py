from flask_sqlalchemy import SQLAlchemy

# Instância única do SQLAlchemy
db = SQLAlchemy()

# Importar todos os modelos
from .empresa import Empresa
# COMENTADO: Paciente movido para antigo/
# COMENTADO: Profissional movido para antigo/
# COMENTADO: ProfissionalPaciente movido para antigo/
# COMENTADO: PlanoTerapeutico movido para antigo/
# COMENTADO: MetaTerapeutica movido para antigo/
# COMENTADO: ChecklistDiario movido para antigo/
from .usuario import Usuario, TipoUsuarioEnum
from .formulario import Formulario
from .pergunta import Pergunta, TipoPerguntaEnum
# COMENTADO: ChecklistResposta movido para antigo/
# COMENTADO: ChecklistDiario movido para antigo/
# COMENTADO: Agenda/Tarefa/AnexoTarefa dependem de modelos legados (Paciente/Profissional)
# from .agenda import Agenda, StatusAgendamentoEnum
# from .tarefa import Tarefa, StatusTarefaEnum
# from .anexo_tarefa import AnexoTarefa
# ATS Models
from .vaga import Vaga, StatusVagaEnum, TipoVagaEnum, RegimeTrabalhoEnum, TipoContratoEnum, JornadaTrabalhoEnum, NivelEscolaridadeEnum, SetorVaga
from .candidato import Candidato, StatusCandidatoEnum, AnotacaoCandidato, HistoricoMovimentacao, CandidatoVaga, ProcessoJuridicoCandidato
from .credencial_candidato import CredencialCandidato
from .bloqueio_cadastro_exclusao import BloqueioCadastroExclusao
from .tag import Tag, vagas_tags
from .avaliacao import Avaliacao, TipoAvaliacaoEnum, StatusAvaliacaoEnum, RoteiroCultural, RoteiroBibliotecaTestes
from .etapa_processo import EtapaProcesso, TipoEtapaEnum, StatusEtapaEnum, Entrevista, RoteirEntrevista, RespostaPerguntaEntrevista, FluxoEtapas, EtapaFluxoModelo
from .empresa import TipoEmpresaEnum
from .access_control import (
    PerfilAcesso,
    PermissaoAcesso,
    PerfilPermissao,
    UsuarioPerfil,
    UsuarioPermissao,
    UsuarioEmpresaAcesso,
    AuditoriaAcesso,
)
from .modelo_mensagem import ModeloMensagem
from .whatsapp_instancia import WhatsAppInstancia, WhatsAppMessageQueue, WhatsAppMessageHistory
from .prova import Prova, PerguntaProva, OpcaoResposta, ResultadoProva, RespostaUsuario
from .conversa_chat import ConversaChat, MensagemChat

# Exportar para facilitar importações
__all__ = [
    'db',
    'Empresa',
    'ChecklistDiario',
    'Usuario',
    'Formulario',
    'Pergunta',  
    'ChecklistDiario',
    # 'Agenda',
    # 'Tarefa',
    # 'AnexoTarefa',
    # ATS Models
    'Vaga',
    'Candidato',
    'CandidatoVaga',
    'CredencialCandidato',
    'BloqueioCadastroExclusao',
    'Tag',
    'vagas_tags',
    'Avaliacao',
    'EtapaProcesso',
    'Entrevista',
    'RoteiroCultural',
    'RoteirEntrevista',
    'RoteiroBibliotecaTestes',
    'RespostaPerguntaEntrevista',
    'SetorVaga',
    'FluxoEtapas',
    'EtapaFluxoModelo',
    'AnotacaoCandidato',
    'HistoricoMovimentacao',
    'ProcessoJuridicoCandidato',
    'PerfilAcesso',
    'PermissaoAcesso',
    'PerfilPermissao',
    'UsuarioPerfil',
    'UsuarioPermissao',
    'UsuarioEmpresaAcesso',
    'AuditoriaAcesso',
    'ModeloMensagem',
    'WhatsAppInstancia',
    'WhatsAppMessageQueue',
    'WhatsAppMessageHistory',
    'Prova',
    'PerguntaProva',
    'OpcaoResposta',
    'ResultadoProva',
    'RespostaUsuario',
    'ConversaChat',
    'MensagemChat',
    'TipoEmpresaEnum',
    # Enums
    # 'StatusAgendamentoEnum',
    'TipoUsuarioEnum',
    'TipoPerguntaEnum',
    # 'StatusTarefaEnum',
    # ATS Enums
    'StatusVagaEnum',
    'TipoVagaEnum',
    'RegimeTrabalhoEnum',
    'TipoContratoEnum',
    'JornadaTrabalhoEnum',
    'NivelEscolaridadeEnum',
    'StatusCandidatoEnum',
    'TipoAvaliacaoEnum',
    'StatusAvaliacaoEnum',
    'TipoEtapaEnum',
    'StatusEtapaEnum',
]

