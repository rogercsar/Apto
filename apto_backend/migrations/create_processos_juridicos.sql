-- Migration: Create processos_juridicos_candidatos table (Expanded)
-- Date: 2026-04-30

CREATE TABLE IF NOT EXISTS processos_juridicos_candidatos (
    id SERIAL PRIMARY KEY,
    candidato_id INTEGER NOT NULL REFERENCES candidatos(id) ON DELETE CASCADE,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    autor_id INTEGER NOT NULL REFERENCES usuarios(id),
    
    -- Campos Principais
    titulo VARCHAR(255) NOT NULL,
    numero VARCHAR(100),
    status VARCHAR(50),
    tipo VARCHAR(100),
    descricao TEXT,
    
    -- Campos Expandidos
    termo_buscado VARCHAR(255),
    polo VARCHAR(50),
    primario BOOLEAN DEFAULT FALSE,
    processo_originario VARCHAR(100),
    tipo_relacao VARCHAR(100),
    url_processo VARCHAR(512),
    numero_antigo VARCHAR(100),
    instancia VARCHAR(50),
    tribunal VARCHAR(100),
    segmento VARCHAR(100),
    uf VARCHAR(2),
    unidade_origem VARCHAR(100),
    orgao_julgador VARCHAR(255),
    juiz_relator VARCHAR(255),
    assuntos TEXT,
    ramo_direito VARCHAR(100),
    classe_processual VARCHAR(100),
    data_distribuicao DATE,
    valor_causa DOUBLE PRECISION,
    data_arquivamento DATE,
    data_transito_julgado DATE,
    processo_digital BOOLEAN DEFAULT TRUE,
    justica_gratuita BOOLEAN DEFAULT FALSE,
    tutela_antecipada BOOLEAN DEFAULT FALSE,
    
    -- Partes e Advogados
    partes_ativas TEXT,
    partes_passivas TEXT,
    outras_partes TEXT,
    advogados_ativos TEXT,
    advogados_passivos TEXT,
    outros_advogados TEXT,
    
    -- Movimentações
    julgamentos TEXT,
    movimentacao_1 TEXT,
    movimentacao_2 TEXT,
    movimentacao_3 TEXT,
    data_atualizacao_externa TIMESTAMP WITHOUT TIME ZONE,

    -- Legado / Outros
    data_abertura DATE,
    documento_url VARCHAR(512),
    
    -- Auditoria
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_processos_juridicos_candidato_id ON processos_juridicos_candidatos(candidato_id);
CREATE INDEX IF NOT EXISTS idx_processos_juridicos_empresa_id ON processos_juridicos_candidatos(empresa_id);
