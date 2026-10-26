-- Add duracao_estimada to etapas_fluxo_modelo
ALTER TABLE etapas_fluxo_modelo ADD COLUMN IF NOT EXISTS duracao_estimada INTEGER;
