-- Migration: Add vagas_disponiveis and justificativa_fechamento columns to vagas table
-- Date: 2026-04-30

ALTER TABLE vagas ADD COLUMN IF NOT EXISTS vagas_disponiveis INTEGER DEFAULT 1;
ALTER TABLE vagas ADD COLUMN IF NOT EXISTS justificativa_fechamento TEXT;
