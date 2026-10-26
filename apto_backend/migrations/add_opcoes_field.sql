-- Migração para adicionar campo opcoes à tabela perguntas
-- Este campo armazenará as opções de múltipla escolha em formato JSON

-- Adicionar coluna opcoes à tabela perguntas
ALTER TABLE perguntas ADD COLUMN opcoes TEXT;

-- Comentário para documentar o campo
COMMENT ON COLUMN perguntas.opcoes IS 'Campo para armazenar opções de múltipla escolha em formato JSON';

-- Exemplo de uso:
-- Para perguntas do tipo MULTIPLA, o campo opcoes pode conter:
-- '["Não Adquirido", "Parcial", "Adquirido"]' (opções padronizadas)
-- '["Sim", "Não", "Talvez"]' (opções customizadas)
-- '["Baixo", "Médio", "Alto"]' (opções customizadas)
