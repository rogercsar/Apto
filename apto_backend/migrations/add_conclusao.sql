-- Migration to add conclusao field to candidato_vaga table
ALTER TABLE candidato_vaga ADD COLUMN conclusao TEXT;
