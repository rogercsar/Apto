from .candidato_schema import CandidatoSchema, CandidatoCreateSchema, CandidatoUpdateSchema, MoverEtapaSchema, AtualizarStatusSchema
from .candidato_auth_schema import (
    CandidatoRegistroSchema,
    CandidatoLoginSchema,
    CandidatoSolicitarResetSchema,
    CandidatoResetSenhaSchema,
    CandidatoAlterarSenhaSchema,
    CandidatoRefreshTokenSchema,
    CredencialCandidatoSchema
)
from .vaga_schema import VagaSchema, VagaCreateSchema, VagaUpdateSchema, KanbanSchema, DashboardVagaSchema

__all__ = [
    'CandidatoSchema',
    'CandidatoCreateSchema',
    'CandidatoUpdateSchema',
    'MoverEtapaSchema',
    'AtualizarStatusSchema',
    'CandidatoRegistroSchema',
    'CandidatoLoginSchema',
    'CandidatoSolicitarResetSchema',
    'CandidatoResetSenhaSchema',
    'CandidatoAlterarSenhaSchema',
    'CandidatoRefreshTokenSchema',
    'CredencialCandidatoSchema',
    'VagaSchema',
    'VagaCreateSchema',
    'VagaUpdateSchema',
    'KanbanSchema',
    'DashboardVagaSchema',
]
