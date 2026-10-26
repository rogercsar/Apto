-- Migração: Isolamento multi-empresa/unidade
-- Data: 2026-03-21
-- Descrição: Valida acesso a múltiplas empresas/unidades via usuario_empresa_acesso
--            e usuario_unidade_acesso. Filtragem é feita no backend usando query params
--            do frontend, não armazenando estado ativo no banco.

-- As tabelas usuario_empresa_acesso e usuario_unidade_acesso já existem
-- e foram criadas previamente em access_control.py
-- Elas rastreiam quais empresas/unidades cada usuário pode acessar.

-- Fluxo de isolamento:
-- 1. Frontend seleciona empresa/unidade e passa via query param (empresa_id, unidade_id)
-- 2. Backend valida:
--    a) Usuário tem PERMISSÃO? (candidatos.visualizar, unidades.editar, etc)
--    b) Usuário tem ACESSO? (verificar usuario_empresa_acesso)
--    c) Se passou, filtra dados: WHERE empresa_id = ? e unidade_id = ?
-- 3. Sem coluna armazenada, cada requisição é clean e segura

-- Nenhuma alteração de schema necessária (as M2M tables já existem)
-- Migration deixada para documentar a estratégia de isolamento
