-- =============================================
-- MÓDULO DE PROVAS E AVALIAÇÕES (SEPARADO)
-- Script SQL para criar tabelas independentes
-- =============================================

-- 1) Tabela principal de provas
CREATE TABLE IF NOT EXISTS prova (
    id SERIAL PRIMARY KEY,
    empresa_id INTEGER NOT NULL,
    titulo VARCHAR(255) NOT NULL,
    descricao TEXT,
    tipo VARCHAR(50) DEFAULT 'SELECAO',
    status VARCHAR(50) DEFAULT 'ATIVA',
    tempo_limite INTEGER,
    pontuacao_minima FLOAT DEFAULT 60.0,
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_prova_empresa_id ON prova(empresa_id);
CREATE INDEX IF NOT EXISTS idx_prova_status ON prova(status);

-- 2) Tabela de perguntas da prova
CREATE TABLE IF NOT EXISTS pergunta_prova (
    id SERIAL PRIMARY KEY,
    prova_id INTEGER NOT NULL REFERENCES prova(id) ON DELETE CASCADE,
    texto TEXT NOT NULL,
    tipo VARCHAR(50) DEFAULT 'MULTIPLA_ESCOLHA',
    pontuacao FLOAT DEFAULT 1.0,
    ordem INTEGER,
    justificativa TEXT,
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pergunta_prova_prova_id ON pergunta_prova(prova_id);
CREATE INDEX IF NOT EXISTS idx_pergunta_prova_ordem ON pergunta_prova(ordem);

-- 3) Tabela de opções de resposta (objetivas)
CREATE TABLE IF NOT EXISTS opcao_resposta (
    id SERIAL PRIMARY KEY,
    pergunta_id INTEGER NOT NULL REFERENCES pergunta_prova(id) ON DELETE CASCADE,
    texto TEXT NOT NULL,
    ordem INTEGER,
    eh_correta BOOLEAN DEFAULT FALSE,
    feedback TEXT,
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_opcao_resposta_pergunta_id ON opcao_resposta(pergunta_id);
CREATE INDEX IF NOT EXISTS idx_opcao_resposta_correta ON opcao_resposta(eh_correta);

-- 4) Tabela de resultados da prova
CREATE TABLE IF NOT EXISTS resultado_prova (
    id SERIAL PRIMARY KEY,
    prova_id INTEGER NOT NULL REFERENCES prova(id) ON DELETE CASCADE,
    candidato_id INTEGER NOT NULL REFERENCES candidato(id),
    pontuacao_total FLOAT DEFAULT 0.0,
    percentual FLOAT DEFAULT 0.0,
    passou BOOLEAN,
    tempo_gasto INTEGER,
    data_inicio TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    data_finalizacao TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_resultado_prova_prova_id ON resultado_prova(prova_id);
CREATE INDEX IF NOT EXISTS idx_resultado_prova_candidato_id ON resultado_prova(candidato_id);

-- 5) Tabela de respostas do usuário
CREATE TABLE IF NOT EXISTS resposta_usuario (
    id SERIAL PRIMARY KEY,
    resultado_id INTEGER NOT NULL REFERENCES resultado_prova(id) ON DELETE CASCADE,
    pergunta_id INTEGER NOT NULL REFERENCES pergunta_prova(id) ON DELETE CASCADE,
    opcao_selecionada_id INTEGER REFERENCES opcao_resposta(id),
    resposta_texto TEXT,
    esta_correta BOOLEAN,
    pontos_obtidos FLOAT DEFAULT 0.0,
    data_resposta TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_resposta_usuario_resultado_id ON resposta_usuario(resultado_id);
CREATE INDEX IF NOT EXISTS idx_resposta_usuario_pergunta_id ON resposta_usuario(pergunta_id);

-- =============================================
-- FIM
-- =============================================
