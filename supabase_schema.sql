-- ==============================================================================
-- APTO ATS - SCRIPT DDL COMPLETO PARA SUPABASE / POSTGRESQL
-- Descrição: Criação estruturada, idempotente e completa de ENUMs, Tabelas,
--            Foreign Keys, Índices, Triggers e Seeds Iniciais para a plataforma Apto.
-- Versão: 1.0.0
-- Compatível com: Supabase PostgreSQL 15+
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. EXTENSÕES
-- ------------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 2. ENUMS (Criação Idempotente)
-- ------------------------------------------------------------------------------
DO $$ BEGIN
    CREATE TYPE tipoempresaenum AS ENUM ('MATRIZ', 'FILIAL', 'UNIDADE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE tipousuarioenum AS ENUM (
        'SUPERADMIN', 'ADMIN', 'PROFISSIONAL', 'RESPONSAVEL',
        'ADMINISTRADOR_ATS', 'DECISOR', 'ANALISTA', 'CONVIDADO'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE statusvagaenum AS ENUM ('EM_ANDAMENTO', 'CONCLUIDA', 'PAUSADA', 'CANCELADA');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE tipovagaenum AS ENUM ('INTERNA', 'EXTERNA', 'AMBAS');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE regimetrabalhoenum AS ENUM ('PRESENCIAL', 'HIBRIDO', 'HOME_OFFICE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE tipocontratoenum AS ENUM ('CLT', 'PJ', 'ESTAGIO', 'TEMPORARIO');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE jornadatrabalhoenum AS ENUM ('INTEGRAL', 'PARCIAL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE nivelescolaridadeenum AS ENUM (
        'FUNDAMENTAL', 'MEDIO', 'TECNICO', 'SUPERIOR_INCOMPLETO',
        'SUPERIOR_COMPLETO', 'POS_GRADUACAO', 'MESTRADO', 'DOUTORADO'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE tipoetapaenum AS ENUM (
        'TRIAGEM', 'ENTREVISTA_RH', 'ENTREVISTA_GESTOR', 'TESTE_TECNICO',
        'DINAMICA_GRUPO', 'ENTREVISTA_FINAL', 'PROPOSTA', 'ADMISSAO', 'PERSONALIZADA'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE statusetapaenum AS ENUM ('PENDENTE', 'EM_PROGRESSO', 'CONCLUIDA', 'CANCELADA');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE statuscandidatoenum AS ENUM (
        'INSCRITO', 'TRIAGEM', 'ENTREVISTA_RH', 'ENTREVISTA_GESTOR',
        'ENTREVISTA', 'TESTE_TECNICO', 'DINAMICA_GRUPO', 'ENTREVISTA_FINAL',
        'PROPOSTA', 'ADMISSAO', 'APROVADO', 'REPROVADO', 'CONTRATADO',
        'CANCELADO', 'EM_ANALISE', 'DESISTENTE', 'BANCO_TALENTOS'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE tipoavaliacaoenum AS ENUM (
        'FIT_CULTURAL', 'DISC', 'TESTE_LOGICA', 'TESTE_PORTUGUES',
        'TESTE_MATEMATICA', 'TESTE_INGLES', 'TESTE_EXCEL',
        'TESTE_CUSTOMIZADO', 'ENTREVISTA_ESTRUTURADA'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE statusavaliacaoenum AS ENUM ('PENDENTE', 'EM_PROGRESSO', 'CONCLUIDA', 'CANCELADA');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE tipoperguntaenum AS ENUM (
        'TEXTO', 'NUMERO', 'BOOLEANO', 'MULTIPLA', 'FORMULA', 'PERCENTUAL'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ------------------------------------------------------------------------------
-- 3. TABELAS BASE (Core Multi-tenancy & Usuários)
-- ------------------------------------------------------------------------------

-- Tabela: empresa (Hierárquica: MATRIZ -> FILIAL -> UNIDADE)
CREATE TABLE IF NOT EXISTS empresa (
    id SERIAL PRIMARY KEY,
    razao_social VARCHAR(255),
    nome_fantasia VARCHAR(255) NOT NULL,
    nome VARCHAR(255) NOT NULL,
    cnpj VARCHAR(18),
    tipo tipoempresaenum NOT NULL DEFAULT 'MATRIZ',
    empresa_pai_id INTEGER REFERENCES empresa(id) ON DELETE SET NULL,
    criado_por INTEGER,
    email VARCHAR(255),
    telefone VARCHAR(20),
    endereco TEXT,
    complemento VARCHAR(255),
    bairro VARCHAR(100),
    cidade VARCHAR(100),
    estado VARCHAR(2),
    cep VARCHAR(9),
    codigo VARCHAR(50),
    responsavel VARCHAR(255),
    cargo_responsavel VARCHAR(100),
    descricao TEXT,
    logo_url VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'ATIVA',
    plano VARCHAR(50) NOT NULL DEFAULT 'BASICO',
    carreiras_url VARCHAR(255),
    carreiras_descricao TEXT,
    carreiras_banner_url VARCHAR(255),
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

-- Tabela: usuarios
CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    email VARCHAR(120) NOT NULL UNIQUE,
    senha_hash VARCHAR(255) NOT NULL,
    nome VARCHAR(100) NOT NULL,
    tipo_usuario tipousuarioenum NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    data_criacao DATE NOT NULL DEFAULT CURRENT_DATE,
    empresa_id INTEGER REFERENCES empresa(id) ON DELETE SET NULL,
    empresa_filial_id INTEGER REFERENCES empresa(id) ON DELETE SET NULL,
    empresa_id_ativa INTEGER REFERENCES empresa(id) ON DELETE SET NULL
);

-- Adicionar FK tardia em empresa(criado_por)
DO $$ BEGIN
    ALTER TABLE empresa ADD CONSTRAINT fk_empresa_criado_por FOREIGN KEY (criado_por) REFERENCES usuarios(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ------------------------------------------------------------------------------
-- 4. CONTROLE DE ACESSO RBAC (Perfis, Permissões e Escopos)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS perfil_acesso (
    id SERIAL PRIMARY KEY,
    codigo VARCHAR(50) NOT NULL UNIQUE,
    nome VARCHAR(120) NOT NULL,
    descricao TEXT,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS permissao_acesso (
    id SERIAL PRIMARY KEY,
    codigo VARCHAR(120) NOT NULL UNIQUE,
    modulo VARCHAR(50),
    descricao TEXT,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS perfil_permissao (
    id SERIAL PRIMARY KEY,
    perfil_id INTEGER NOT NULL REFERENCES perfil_acesso(id) ON DELETE CASCADE,
    permissao_id INTEGER NOT NULL REFERENCES permissao_acesso(id) ON DELETE CASCADE,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_perfil_permissao UNIQUE (perfil_id, permissao_id)
);

CREATE TABLE IF NOT EXISTS usuario_perfil (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    perfil_id INTEGER NOT NULL REFERENCES perfil_acesso(id) ON DELETE CASCADE,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_usuario_perfil UNIQUE (usuario_id, perfil_id)
);

CREATE TABLE IF NOT EXISTS usuario_permissao (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    permissao_id INTEGER NOT NULL REFERENCES permissao_acesso(id) ON DELETE CASCADE,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_usuario_permissao UNIQUE (usuario_id, permissao_id)
);

CREATE TABLE IF NOT EXISTS usuario_empresa_acesso (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_usuario_empresa_acesso UNIQUE (usuario_id, empresa_id)
);

CREATE TABLE IF NOT EXISTS auditoria_acesso (
    id SERIAL PRIMARY KEY,
    ator_usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    alvo_usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    acao VARCHAR(100) NOT NULL,
    detalhes JSONB,
    ip_origem VARCHAR(64),
    user_agent VARCHAR(255),
    data_evento TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auditoria_logs (
    id SERIAL PRIMARY KEY,
    timestamp TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    usuario_email VARCHAR(120),
    acao VARCHAR(50) NOT NULL,
    descricao VARCHAR(255),
    recurso_tipo VARCHAR(50),
    recurso_id INTEGER,
    resultado VARCHAR(20) NOT NULL,
    mensagem_erro VARCHAR(500),
    ip_origem VARCHAR(45) NOT NULL,
    user_agent VARCHAR(500),
    dados JSONB
);

-- ------------------------------------------------------------------------------
-- 5. FLUXOS E MODELOS DE ETAPAS
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS fluxos_etapas (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    descricao TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'ATIVO',
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    empresa_filial_id INTEGER REFERENCES empresa(id) ON DELETE SET NULL,
    etapas_json TEXT,
    criado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS etapas_fluxo_modelo (
    id SERIAL PRIMARY KEY,
    fluxo_id INTEGER NOT NULL REFERENCES fluxos_etapas(id) ON DELETE CASCADE,
    tipo_etapa tipoetapaenum NOT NULL,
    ordem INTEGER NOT NULL,
    titulo VARCHAR(255) NOT NULL,
    descricao TEXT,
    responsavel_tipo VARCHAR(255),
    duracao_estimada INTEGER,
    sub_etapas TEXT,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 6. VAGAS, SETORES E TAGS
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS vagas (
    id SERIAL PRIMARY KEY,
    titulo VARCHAR(255) NOT NULL,
    codigo VARCHAR(50) NOT NULL UNIQUE,
    descricao TEXT,
    area_atuacao VARCHAR(100),
    tipo_vaga tipovagaenum NOT NULL DEFAULT 'EXTERNA',
    nivel_escolaridade nivelescolaridadeenum,
    cursos_relevantes TEXT,
    anos_experiencia INTEGER DEFAULT 0,
    experiencias_relevantes TEXT,
    regime_trabalho regimetrabalhoenum NOT NULL,
    endereco VARCHAR(255),
    cidade VARCHAR(100),
    estado VARCHAR(2),
    pais VARCHAR(100) DEFAULT 'Brasil',
    tipo_contrato tipocontratoenum NOT NULL,
    jornada_trabalho jornadatrabalhoenum NOT NULL,
    horario_inicio VARCHAR(5),
    horario_fim VARCHAR(5),
    salario_minimo DOUBLE PRECISION,
    salario_maximo DOUBLE PRECISION,
    margem_comissao DOUBLE PRECISION,
    beneficios TEXT,
    responsabilidades TEXT,
    requisitos TEXT,
    idiomas TEXT,
    soft_skills TEXT,
    fluxo_etapas_id INTEGER REFERENCES fluxos_etapas(id) ON DELETE SET NULL,
    status statusvagaenum NOT NULL DEFAULT 'EM_ANDAMENTO',
    data_publicacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_fechamento TIMESTAMP WITHOUT TIME ZONE,
    justificativa_abertura TEXT,
    justificativa_fechamento TEXT,
    empresa_confidencial BOOLEAN NOT NULL DEFAULT FALSE,
    logo_vaga_url VARCHAR(255),
    total_visualizacoes INTEGER NOT NULL DEFAULT 0,
    vagas_disponiveis INTEGER DEFAULT 1,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    empresa_filial_id INTEGER REFERENCES empresa(id) ON DELETE SET NULL,
    criado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS setor_vaga (
    id SERIAL PRIMARY KEY,
    vaga_id INTEGER NOT NULL REFERENCES vagas(id) ON DELETE CASCADE,
    setor_nome VARCHAR(100) NOT NULL,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tags (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    descricao TEXT,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vagas_tags (
    vaga_id INTEGER NOT NULL REFERENCES vagas(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (vaga_id, tag_id)
);

CREATE TABLE IF NOT EXISTS etapas_processo (
    id SERIAL PRIMARY KEY,
    vaga_id INTEGER NOT NULL REFERENCES vagas(id) ON DELETE CASCADE,
    tipo_etapa tipoetapaenum NOT NULL,
    ordem INTEGER NOT NULL,
    titulo VARCHAR(255) NOT NULL,
    descricao TEXT,
    fluxo_origem_id INTEGER REFERENCES fluxos_etapas(id) ON DELETE SET NULL,
    responsavel_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    responsavel_info TEXT,
    criterios_avanço TEXT,
    duracao_estimada INTEGER,
    sub_etapas TEXT,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 7. CANDIDATOS, CANDIDATURAS E SEGURANÇA LGPD
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS candidatos (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    telefone VARCHAR(20) NOT NULL,
    data_nascimento DATE NOT NULL,
    cpf VARCHAR(14) NOT NULL,
    documentos_pessoais TEXT,
    estado_civil VARCHAR(50),
    nacionalidade VARCHAR(50),
    endereco VARCHAR(255),
    numero VARCHAR(20),
    cidade VARCHAR(100),
    estado VARCHAR(2),
    cep VARCHAR(10),
    linkedin VARCHAR(255),
    portfolio VARCHAR(255),
    github VARCHAR(255),
    curriculo_url VARCHAR(255),
    foto_url VARCHAR(255),
    anos_experiencia INTEGER,
    pretensao_salarial DOUBLE PRECISION,
    escolaridade TEXT,
    experiencias TEXT,
    competencias TEXT,
    disponibilidade_inicio VARCHAR(100),
    modalidade_trabalho VARCHAR(50),
    tipo_contratacao VARCHAR(50),
    disponibilidade_viagem BOOLEAN,
    cnh VARCHAR(50),
    possui_deficiencia BOOLEAN,
    sexo VARCHAR(20),
    raca_cor VARCHAR(50),
    orientacao_sexual VARCHAR(50),
    identidade_genero VARCHAR(50),
    nivel_escolaridade VARCHAR(100),
    origem_candidato VARCHAR(100),
    consentimento_lgpd BOOLEAN DEFAULT FALSE,
    data_consentimento TIMESTAMP WITHOUT TIME ZONE,
    ip_consentimento VARCHAR(45),
    versao_termos VARCHAR(20) DEFAULT '1.0',
    versao_aviso_privacidade VARCHAR(20) DEFAULT '1.0',
    user_agent_consentimento VARCHAR(255),
    banco_talentos BOOLEAN DEFAULT FALSE,
    vaga_id INTEGER REFERENCES vagas(id) ON DELETE SET NULL,
    status statuscandidatoenum NOT NULL DEFAULT 'INSCRITO',
    etapa_atual_id INTEGER REFERENCES etapas_processo(id) ON DELETE SET NULL,
    etapa_atual VARCHAR(100),
    resultado_etapa VARCHAR(50),
    nota_overall DOUBLE PRECISION,
    fit_cultural_score DOUBLE PRECISION,
    disc_profile VARCHAR(50),
    teste_comportamental TEXT,
    observacoes TEXT,
    motivo_rejeicao TEXT,
    respostas_roteiro TEXT,
    data_inscricao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_contratacao TIMESTAMP WITHOUT TIME ZONE,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS candidato_vaga (
    id SERIAL PRIMARY KEY,
    candidato_id INTEGER NOT NULL REFERENCES candidatos(id) ON DELETE CASCADE,
    vaga_id INTEGER NOT NULL REFERENCES vagas(id) ON DELETE CASCADE,
    status statuscandidatoenum NOT NULL DEFAULT 'INSCRITO',
    etapa_atual_id INTEGER,
    etapa_atual_nome VARCHAR(255),
    sub_etapa_atual_id VARCHAR(100),
    sub_etapa_atual_nome VARCHAR(255),
    resultado_etapa VARCHAR(50),
    score_match DOUBLE PRECISION DEFAULT 0.0,
    anotacoes_entrevista TEXT,
    sintese_entrevista TEXT,
    aderencia_perfil TEXT,
    informacoes_complementares TEXT,
    conclusao TEXT,
    data_inscricao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    ultima_movimentacao_em TIMESTAMP WITHOUT TIME ZONE,
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_candidato_vaga UNIQUE (candidato_id, vaga_id)
);

CREATE TABLE IF NOT EXISTS credencial_candidato (
    id SERIAL PRIMARY KEY,
    candidato_id INTEGER NOT NULL UNIQUE REFERENCES candidatos(id) ON DELETE CASCADE,
    email_login VARCHAR(255) NOT NULL UNIQUE,
    senha_hash VARCHAR(255) NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    email_verificado BOOLEAN NOT NULL DEFAULT FALSE,
    data_verificacao_email TIMESTAMP WITHOUT TIME ZONE,
    token_reset_senha VARCHAR(255) UNIQUE,
    data_expiracao_reset TIMESTAMP WITHOUT TIME ZONE,
    token_verificacao_email VARCHAR(255) UNIQUE,
    data_expiracao_verificacao TIMESTAMP WITHOUT TIME ZONE,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_ultimo_login TIMESTAMP WITHOUT TIME ZONE
);

CREATE TABLE IF NOT EXISTS bloqueios_cadastro_exclusao (
    id SERIAL PRIMARY KEY,
    cpf_hash VARCHAR(64) NOT NULL,
    email_hash VARCHAR(64) NOT NULL,
    data_exclusao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    bloqueado_ate TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    motivo VARCHAR(100) NOT NULL DEFAULT 'EXCLUSAO_VOLUNTARIA_LGPD'
);

CREATE TABLE IF NOT EXISTS anotacoes_candidatos (
    id SERIAL PRIMARY KEY,
    candidato_id INTEGER NOT NULL REFERENCES candidatos(id) ON DELETE CASCADE,
    autor_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    conteudo TEXT NOT NULL,
    etapa_referencia VARCHAR(100),
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS historico_movimentacoes (
    id SERIAL PRIMARY KEY,
    candidato_id INTEGER NOT NULL REFERENCES candidatos(id) ON DELETE CASCADE,
    candidato_vaga_id INTEGER REFERENCES candidato_vaga(id) ON DELETE CASCADE,
    vaga_id INTEGER REFERENCES vagas(id) ON DELETE CASCADE,
    etapa_origem_id INTEGER REFERENCES etapas_processo(id) ON DELETE SET NULL,
    etapa_origem VARCHAR(100),
    etapa_destino_id INTEGER REFERENCES etapas_processo(id) ON DELETE SET NULL,
    etapa_destino VARCHAR(100) NOT NULL,
    resultado VARCHAR(50),
    observacao TEXT,
    sub_etapa_origem_id VARCHAR(100),
    sub_etapa_origem_nome VARCHAR(255),
    sub_etapa_destino_id VARCHAR(100),
    sub_etapa_destino_nome VARCHAR(255),
    responsavel_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS processos_juridicos_candidatos (
    id SERIAL PRIMARY KEY,
    candidato_id INTEGER NOT NULL REFERENCES candidatos(id) ON DELETE CASCADE,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    autor_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    titulo VARCHAR(255) NOT NULL,
    numero VARCHAR(100),
    tipo VARCHAR(100),
    status VARCHAR(50),
    descricao TEXT,
    termo_buscado VARCHAR(255),
    polo VARCHAR(50),
    primario BOOLEAN DEFAULT FALSE,
    processo_originario VARCHAR(100),
    tipo_relacao VARCHAR(100),
    url_processo TEXT,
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
    partes_ativas TEXT,
    partes_passivas TEXT,
    outras_partes TEXT,
    advogados_ativos TEXT,
    advogados_passivos TEXT,
    outros_advogados TEXT,
    julgamentos TEXT,
    movimentacao_1 TEXT,
    movimentacao_2 TEXT,
    movimentacao_3 TEXT,
    data_atualizacao_externa TIMESTAMP WITHOUT TIME ZONE,
    data_abertura DATE,
    documento_url TEXT,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 8. AVALIAÇÕES, ENTREVISTAS E ROTEIROS
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS avaliacoes (
    id SERIAL PRIMARY KEY,
    candidato_id INTEGER NOT NULL REFERENCES candidatos(id) ON DELETE CASCADE,
    tipo_avaliacao tipoavaliacaoenum NOT NULL,
    status statusavaliacaoenum NOT NULL DEFAULT 'PENDENTE',
    score DOUBLE PRECISION,
    resultado_texto TEXT,
    observacoes TEXT,
    data_envio TIMESTAMP WITHOUT TIME ZONE,
    data_conclusao TIMESTAMP WITHOUT TIME ZONE,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    avaliador_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS roteiros_culturais (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    descricao TEXT,
    perguntas TEXT NOT NULL,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    criado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS biblioteca_testes (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(255) NOT NULL UNIQUE,
    tipo_teste VARCHAR(100) NOT NULL,
    descricao TEXT,
    perguntas TEXT NOT NULL,
    tempo_limite INTEGER,
    pontuacao_total DOUBLE PRECISION NOT NULL DEFAULT 100.0,
    eh_customizada BOOLEAN NOT NULL DEFAULT FALSE,
    empresa_id INTEGER REFERENCES empresa(id) ON DELETE CASCADE,
    criado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS roteiros_entrevista (
    id SERIAL PRIMARY KEY,
    titulo VARCHAR(255) NOT NULL,
    descricao TEXT,
    tipo_entrevista VARCHAR(100) NOT NULL,
    perguntas TEXT NOT NULL,
    duracao_estimada INTEGER,
    criterios_avaliacao TEXT,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    criado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS entrevistas (
    id SERIAL PRIMARY KEY,
    candidato_id INTEGER NOT NULL REFERENCES candidatos(id) ON DELETE CASCADE,
    etapa_id INTEGER NOT NULL REFERENCES etapas_processo(id) ON DELETE CASCADE,
    roteiro_id INTEGER REFERENCES roteiros_entrevista(id) ON DELETE SET NULL,
    data_agendada TIMESTAMP WITHOUT TIME ZONE,
    data_realizada TIMESTAMP WITHOUT TIME ZONE,
    duracao_minutos INTEGER,
    entrevistador_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    nota DOUBLE PRECISION,
    feedback TEXT,
    recomendacao VARCHAR(50),
    status statusetapaenum NOT NULL DEFAULT 'PENDENTE',
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS respostas_perguntas_entrevista (
    id SERIAL PRIMARY KEY,
    entrevista_id INTEGER NOT NULL REFERENCES entrevistas(id) ON DELETE CASCADE,
    pergunta_id INTEGER NOT NULL,
    resposta TEXT,
    tempo_resposta INTEGER,
    avaliacao_resposta TEXT,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 9. FORMULÁRIOS, PERGUNTAS E MÓDULO DE PROVAS
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS formularios (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    descricao VARCHAR(2000),
    categoria VARCHAR(50) NOT NULL DEFAULT 'avaliacao',
    criado_em TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    atualizado_em TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS perguntas (
    id SERIAL PRIMARY KEY,
    texto VARCHAR(255) NOT NULL,
    descricao VARCHAR(400),
    sigla VARCHAR(50),
    tipo tipoperguntaenum NOT NULL,
    obrigatoria BOOLEAN DEFAULT FALSE,
    ordem INTEGER NOT NULL,
    formulario_id INTEGER NOT NULL REFERENCES formularios(id) ON DELETE CASCADE,
    formula TEXT,
    opcoes TEXT
);

CREATE TABLE IF NOT EXISTS prova (
    id SERIAL PRIMARY KEY,
    empresa_id INTEGER NOT NULL,
    titulo VARCHAR(255) NOT NULL,
    descricao TEXT,
    tipo VARCHAR(50) DEFAULT 'OBJETIVA',
    status VARCHAR(50) DEFAULT 'ATIVA',
    tempo_limite INTEGER,
    pontuacao_minima DOUBLE PRECISION DEFAULT 60.0,
    data_criacao TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pergunta_prova (
    id SERIAL PRIMARY KEY,
    prova_id INTEGER NOT NULL REFERENCES prova(id) ON DELETE CASCADE,
    texto TEXT NOT NULL,
    tipo VARCHAR(50) DEFAULT 'MULTIPLA_ESCOLHA',
    pontuacao DOUBLE PRECISION DEFAULT 1.0,
    ordem INTEGER,
    justificativa TEXT,
    data_criacao TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS opcao_resposta (
    id SERIAL PRIMARY KEY,
    pergunta_id INTEGER NOT NULL REFERENCES pergunta_prova(id) ON DELETE CASCADE,
    texto TEXT NOT NULL,
    ordem INTEGER,
    eh_correta BOOLEAN DEFAULT FALSE,
    feedback TEXT,
    data_criacao TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS resultado_prova (
    id SERIAL PRIMARY KEY,
    prova_id INTEGER NOT NULL REFERENCES prova(id) ON DELETE CASCADE,
    candidato_id INTEGER NOT NULL REFERENCES candidatos(id) ON DELETE CASCADE,
    pontuacao_total DOUBLE PRECISION DEFAULT 0.0,
    percentual DOUBLE PRECISION DEFAULT 0.0,
    passou BOOLEAN,
    tempo_gasto INTEGER,
    data_inicio TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    data_finalizacao TIMESTAMP WITHOUT TIME ZONE
);

CREATE TABLE IF NOT EXISTS resposta_usuario (
    id SERIAL PRIMARY KEY,
    resultado_id INTEGER NOT NULL REFERENCES resultado_prova(id) ON DELETE CASCADE,
    pergunta_id INTEGER NOT NULL REFERENCES pergunta_prova(id) ON DELETE CASCADE,
    opcao_selecionada_id INTEGER REFERENCES opcao_resposta(id) ON DELETE SET NULL,
    resposta_texto TEXT,
    esta_correta BOOLEAN,
    pontos_obtidos DOUBLE PRECISION DEFAULT 0.0,
    data_resposta TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 10. MENSAGENS E INTEGRAÇÃO WHATSAPP (EVOLUTION API)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS modelos_mensagem (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ATIVO',
    descricao TEXT NOT NULL,
    tags_json TEXT,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    criado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_modelos_mensagem_empresa_nome UNIQUE (empresa_id, nome)
);

CREATE TABLE IF NOT EXISTS whatsapp_instancias (
    id SERIAL PRIMARY KEY,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    numero_telefone VARCHAR(30) NOT NULL,
    instance_name VARCHAR(255) NOT NULL UNIQUE,
    status VARCHAR(50) NOT NULL DEFAULT 'desconectado',
    evolution_data TEXT,
    criado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_message_queue (
    id SERIAL PRIMARY KEY,
    instance_name VARCHAR(255) NOT NULL,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    destination VARCHAR(30) NOT NULL,
    message TEXT NOT NULL,
    candidato_id INTEGER REFERENCES candidatos(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_message_history (
    id SERIAL PRIMARY KEY,
    instance_name VARCHAR(255) NOT NULL,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    destination VARCHAR(30) NOT NULL,
    message TEXT NOT NULL,
    sent_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    instance_number VARCHAR(255),
    error TEXT,
    candidato_id INTEGER REFERENCES candidatos(id) ON DELETE SET NULL
);

-- ------------------------------------------------------------------------------
-- 11. CHAT COM AGENTE DE IA (Gemini ReAct)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS conversas_chat (
    id SERIAL PRIMARY KEY,
    titulo VARCHAR(255) NOT NULL DEFAULT 'Nova conversa',
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    empresa_id INTEGER NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    vaga_id INTEGER REFERENCES vagas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS mensagens_chat (
    id SERIAL PRIMARY KEY,
    conversa_id INTEGER NOT NULL REFERENCES conversas_chat(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL,
    content TEXT NOT NULL,
    thought TEXT,
    data_criacao TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 12. ÍNDICES DE PERFORMANCE
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS ix_empresa_razao_social ON empresa(razao_social);
CREATE INDEX IF NOT EXISTS ix_empresa_nome_fantasia ON empresa(nome_fantasia);
CREATE INDEX IF NOT EXISTS ix_empresa_nome ON empresa(nome);
CREATE INDEX IF NOT EXISTS ix_empresa_empresa_pai_id ON empresa(empresa_pai_id);

CREATE INDEX IF NOT EXISTS ix_usuarios_email ON usuarios(email);
CREATE INDEX IF NOT EXISTS ix_usuarios_empresa_id ON usuarios(empresa_id);
CREATE INDEX IF NOT EXISTS ix_usuarios_empresa_filial_id ON usuarios(empresa_filial_id);
CREATE INDEX IF NOT EXISTS ix_usuarios_empresa_id_ativa ON usuarios(empresa_id_ativa);

CREATE INDEX IF NOT EXISTS ix_vagas_codigo ON vagas(codigo);
CREATE INDEX IF NOT EXISTS ix_vagas_status ON vagas(status);
CREATE INDEX IF NOT EXISTS ix_vagas_empresa_id ON vagas(empresa_id);
CREATE INDEX IF NOT EXISTS ix_vagas_empresa_filial_id ON vagas(empresa_filial_id);

CREATE INDEX IF NOT EXISTS ix_candidatos_email ON candidatos(email);
CREATE INDEX IF NOT EXISTS ix_candidatos_cpf ON candidatos(cpf);
CREATE INDEX IF NOT EXISTS ix_candidatos_status ON candidatos(status);
CREATE INDEX IF NOT EXISTS ix_candidatos_empresa_id ON candidatos(empresa_id);
CREATE INDEX IF NOT EXISTS ix_candidatos_vaga_id ON candidatos(vaga_id);

CREATE INDEX IF NOT EXISTS ix_candidato_vaga_candidato_id ON candidato_vaga(candidato_id);
CREATE INDEX IF NOT EXISTS ix_candidato_vaga_vaga_id ON candidato_vaga(vaga_id);
CREATE INDEX IF NOT EXISTS ix_candidato_vaga_score_match ON candidato_vaga(score_match);

CREATE INDEX IF NOT EXISTS ix_credencial_candidato_candidato_id ON credencial_candidato(candidato_id);
CREATE INDEX IF NOT EXISTS ix_credencial_candidato_email_login ON credencial_candidato(email_login);

CREATE INDEX IF NOT EXISTS ix_bloqueios_cpf_hash ON bloqueios_cadastro_exclusao(cpf_hash);
CREATE INDEX IF NOT EXISTS ix_bloqueios_email_hash ON bloqueios_cadastro_exclusao(email_hash);
CREATE INDEX IF NOT EXISTS ix_bloqueios_bloqueado_ate ON bloqueios_cadastro_exclusao(bloqueado_ate);

CREATE INDEX IF NOT EXISTS ix_auditoria_logs_timestamp ON auditoria_logs(timestamp);
CREATE INDEX IF NOT EXISTS ix_auditoria_logs_usuario_id ON auditoria_logs(usuario_id);
CREATE INDEX IF NOT EXISTS ix_auditoria_logs_acao ON auditoria_logs(acao);

CREATE INDEX IF NOT EXISTS ix_whatsapp_instancias_instance_name ON whatsapp_instancias(instance_name);
CREATE INDEX IF NOT EXISTS ix_whatsapp_queue_status ON whatsapp_message_queue(status);

-- ------------------------------------------------------------------------------
-- 13. TRIGGERS PARA ATUALIZAÇÃO AUTOMÁTICA DE TIMESTAMP
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.data_atualizacao = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
    CREATE TRIGGER set_timestamp_empresa
    BEFORE UPDATE ON empresa
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TRIGGER set_timestamp_vagas
    BEFORE UPDATE ON vagas
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TRIGGER set_timestamp_candidatos
    BEFORE UPDATE ON candidatos
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TRIGGER set_timestamp_candidato_vaga
    BEFORE UPDATE ON candidato_vaga
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TRIGGER set_timestamp_fluxos_etapas
    BEFORE UPDATE ON fluxos_etapas
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ------------------------------------------------------------------------------
-- 14. SEED INICIAL (Dados Padrão da Plataforma Apto)
-- ------------------------------------------------------------------------------

-- 14.1 Empresa Matriz Padrão
INSERT INTO empresa (id, razao_social, nome_fantasia, nome, tipo, status, plano, data_criacao, data_atualizacao)
VALUES (1, 'Apto Soluções em Recursos Humanos LTDA', 'Apto RH', 'Apto Matriz', 'MATRIZ', 'ATIVA', 'ENTERPRISE', NOW(), NOW())
ON CONFLICT (id) DO NOTHING;

-- Ajustar sequence da empresa
SELECT setval('empresa_id_seq', (SELECT COALESCE(MAX(id), 1) FROM empresa));

-- 14.2 Usuário SuperAdmin Inicial (Senha padrão: admin123)
-- Hash PBKDF2 compativel com Werkzeug / Flask
INSERT INTO usuarios (id, email, senha_hash, nome, tipo_usuario, ativo, data_criacao, empresa_id, empresa_id_ativa)
VALUES (
    1,
    'admin@apto.com.br',
    'pbkdf2:sha256:260000$67c00d9d8c668da673b687544a85e0da$b6ec38521f9b88818fb29af287ea04373be7f098f50f0becb77f9e5d7c3f585d',
    'Administrador Apto',
    'SUPERADMIN',
    TRUE,
    CURRENT_DATE,
    1,
    1
)
ON CONFLICT (email) DO NOTHING;

-- Ajustar sequence de usuarios
SELECT setval('usuarios_id_seq', (SELECT COALESCE(MAX(id), 1) FROM usuarios));

-- 14.3 Permissões do Sistema
INSERT INTO permissao_acesso (codigo, modulo, descricao, ativo) VALUES
('usuarios.visualizar', 'usuarios', 'Visualizar usuarios', TRUE),
('usuarios.criar', 'usuarios', 'Criar usuarios', TRUE),
('usuarios.editar', 'usuarios', 'Editar usuarios', TRUE),
('usuarios.excluir', 'usuarios', 'Excluir usuarios', TRUE),
('empresas.visualizar', 'empresas', 'Visualizar empresas', TRUE),
('empresas.criar', 'empresas', 'Criar empresas', TRUE),
('empresas.editar', 'empresas', 'Editar empresas', TRUE),
('empresas.excluir', 'empresas', 'Excluir empresas', TRUE),
('unidades.visualizar', 'unidades', 'Visualizar unidades', TRUE),
('unidades.criar', 'unidades', 'Criar unidades', TRUE),
('unidades.editar', 'unidades', 'Editar unidades', TRUE),
('unidades.excluir', 'unidades', 'Excluir unidades', TRUE),
('vagas.visualizar', 'vagas', 'Visualizar vagas', TRUE),
('vagas.criar', 'vagas', 'Criar vagas', TRUE),
('vagas.editar', 'vagas', 'Editar vagas', TRUE),
('vagas.excluir', 'vagas', 'Excluir vagas', TRUE),
('modelos_mensagens.visualizar', 'modelos_mensagens', 'Visualizar modelos de mensagens', TRUE),
('modelos_mensagens.criar', 'modelos_mensagens', 'Criar modelos de mensagens', TRUE),
('modelos_mensagens.editar', 'modelos_mensagens', 'Editar modelos de mensagens', TRUE),
('modelos_mensagens.excluir', 'modelos_mensagens', 'Excluir modelos de mensagens', TRUE),
('candidatos.visualizar', 'candidatos', 'Visualizar candidatos', TRUE),
('candidatos.criar', 'candidatos', 'Criar candidatos', TRUE),
('candidatos.editar', 'candidatos', 'Editar candidatos', TRUE),
('candidatos.excluir', 'candidatos', 'Excluir candidatos', TRUE),
('avaliacoes.visualizar', 'avaliacoes', 'Visualizar avaliacoes', TRUE),
('avaliacoes.editar', 'avaliacoes', 'Editar avaliacoes', TRUE),
('dashboard.visualizar', 'dashboard', 'Visualizar dashboard', TRUE),
('tags.visualizar', 'tags', 'Visualizar tags de ranqueamento', TRUE),
('tags.gerenciar', 'tags', 'Gerenciar tags de ranqueamento (criar, editar, excluir)', TRUE),
('fluxo_etapas.visualizar', 'fluxo_etapas', 'Visualizar fluxo de etapas', TRUE),
('fluxo_etapas.gerenciar', 'fluxo_etapas', 'Gerenciar fluxo de etapas (criar, editar, excluir)', TRUE),
('perfis.gerenciar', 'perfis', 'Gerenciar perfis de acesso', TRUE),
('acessos.gerenciar', 'acessos', 'Gerenciar perfis, permissoes e escopos', TRUE),
('auditoria.visualizar', 'auditoria', 'Visualizar auditoria de acesso', TRUE),
('whatsapp.visualizar', 'whatsapp', 'Visualizar instancias WhatsApp', TRUE),
('whatsapp.gerenciar', 'whatsapp', 'Gerenciar instancias WhatsApp (criar, conectar, deletar)', TRUE)
ON CONFLICT (codigo) DO NOTHING;

-- 14.4 Perfis Padrão
INSERT INTO perfil_acesso (id, codigo, nome, descricao, ativo) VALUES
(1, 'ADMIN', 'Administrador Global', 'Acesso total administrativo à plataforma', TRUE),
(2, 'ADMINISTRADOR_ATS', 'Administrador ATS', 'Gerenciamento completo do processo seletivo', TRUE),
(3, 'DECISOR', 'Gestor Decisor', 'Gestor responsável por aprovações e entrevistas', TRUE),
(4, 'ANALISTA', 'Analista de Recrutamento', 'Recrutador operacional', TRUE),
(5, 'CONVIDADO', 'Convidado / Visualizador', 'Acesso somente leitura para triagens básicas', TRUE)
ON CONFLICT (codigo) DO NOTHING;

SELECT setval('perfil_acesso_id_seq', (SELECT COALESCE(MAX(id), 1) FROM perfil_acesso));

-- 14.5 Vínculo de Perfis x Permissões
INSERT INTO perfil_permissao (perfil_id, permissao_id)
SELECT p.id, perm.id
FROM perfil_acesso p
CROSS JOIN permissao_acesso perm
WHERE p.codigo = 'ADMIN'
ON CONFLICT ON CONSTRAINT uq_perfil_permissao DO NOTHING;

INSERT INTO perfil_permissao (perfil_id, permissao_id)
SELECT p.id, perm.id
FROM perfil_acesso p
JOIN permissao_acesso perm ON perm.codigo IN (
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
    'whatsapp.visualizar', 'whatsapp.gerenciar'
)
WHERE p.codigo = 'ADMINISTRADOR_ATS'
ON CONFLICT ON CONSTRAINT uq_perfil_permissao DO NOTHING;

INSERT INTO perfil_permissao (perfil_id, permissao_id)
SELECT p.id, perm.id
FROM perfil_acesso p
JOIN permissao_acesso perm ON perm.codigo IN (
    'usuarios.visualizar', 'empresas.visualizar', 'unidades.visualizar',
    'vagas.visualizar', 'tags.visualizar', 'fluxo_etapas.visualizar',
    'modelos_mensagens.visualizar', 'candidatos.visualizar', 'avaliacoes.visualizar',
    'dashboard.visualizar', 'whatsapp.visualizar'
)
WHERE p.codigo = 'DECISOR'
ON CONFLICT ON CONSTRAINT uq_perfil_permissao DO NOTHING;

INSERT INTO perfil_permissao (perfil_id, permissao_id)
SELECT p.id, perm.id
FROM perfil_acesso p
JOIN permissao_acesso perm ON perm.codigo IN (
    'usuarios.visualizar', 'empresas.visualizar', 'unidades.visualizar',
    'vagas.visualizar', 'vagas.criar', 'vagas.editar',
    'tags.visualizar', 'tags.gerenciar',
    'fluxo_etapas.visualizar', 'fluxo_etapas.gerenciar',
    'modelos_mensagens.visualizar', 'modelos_mensagens.criar', 'modelos_mensagens.editar',
    'candidatos.visualizar', 'candidatos.criar', 'candidatos.editar',
    'avaliacoes.visualizar', 'avaliacoes.editar', 'dashboard.visualizar'
)
WHERE p.codigo = 'ANALISTA'
ON CONFLICT ON CONSTRAINT uq_perfil_permissao DO NOTHING;

INSERT INTO perfil_permissao (perfil_id, permissao_id)
SELECT p.id, perm.id
FROM perfil_acesso p
JOIN permissao_acesso perm ON perm.codigo IN (
    'vagas.visualizar', 'modelos_mensagens.visualizar',
    'candidatos.visualizar', 'dashboard.visualizar'
)
WHERE p.codigo = 'CONVIDADO'
ON CONFLICT ON CONSTRAINT uq_perfil_permissao DO NOTHING;

-- 14.6 Vínculo do Usuário Admin aos Perfis e Empresa
INSERT INTO usuario_perfil (usuario_id, perfil_id)
SELECT 1, id FROM perfil_acesso WHERE codigo = 'ADMIN'
ON CONFLICT ON CONSTRAINT uq_usuario_perfil DO NOTHING;

INSERT INTO usuario_empresa_acesso (usuario_id, empresa_id)
VALUES (1, 1)
ON CONFLICT ON CONSTRAINT uq_usuario_empresa_acesso DO NOTHING;

-- 14.7 Fluxo de Etapas Modelo Padrão (5 Etapas)
INSERT INTO fluxos_etapas (id, nome, descricao, status, empresa_id, data_criacao, data_atualizacao)
VALUES (1, 'Fluxo Padrao', 'Fluxo de etapas padrao para processos seletivos.', 'ATIVO', 1, NOW(), NOW())
ON CONFLICT (id) DO NOTHING;

SELECT setval('fluxos_etapas_id_seq', (SELECT COALESCE(MAX(id), 1) FROM fluxos_etapas));

INSERT INTO etapas_fluxo_modelo (fluxo_id, tipo_etapa, ordem, titulo, descricao, data_criacao)
VALUES
(1, 'TRIAGEM', 1, 'Triagem de curriculos', 'Analise inicial dos curriculos dos candidatos.', NOW()),
(1, 'ENTREVISTA_RH', 2, 'Entrevista com o RH', 'Primeira conversa tecnica e comportamental com o RH.', NOW()),
(1, 'ENTREVISTA_GESTOR', 3, 'Entrevista com o gestor', 'Entrevista tecnica detalhada com o gestor da area.', NOW()),
(1, 'PROPOSTA', 4, 'Proposta', 'Apresentacao e negociacao da proposta salarial.', NOW()),
(1, 'ADMISSAO', 5, 'Admissao', 'Coleta de documentos e formalizacao da contratacao.', NOW())
ON CONFLICT DO NOTHING;

-- ==============================================================================
-- FIM DO SCRIPT DDL SUPABASE - APTO ATS
-- ==============================================================================
