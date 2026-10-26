-- Script para adicionar permissões de WhatsApp ao banco de dados
-- Execute este script no seu banco de dados

-- Inserir permissão: whatsapp.visualizar
INSERT INTO permissao_acesso (codigo, modulo, descricao, ativo) 
VALUES ('whatsapp.visualizar', 'whatsapp', 'Visualizar instancias WhatsApp', TRUE)
ON CONFLICT (codigo) DO NOTHING;

-- Inserir permissão: whatsapp.gerenciar
INSERT INTO permissao_acesso (codigo, modulo, descricao, ativo) 
VALUES ('whatsapp.gerenciar', 'whatsapp', 'Gerenciar instancias WhatsApp (criar, conectar, deletar)', TRUE)
ON CONFLICT (codigo) DO NOTHING;

-- Verificar se as permissões foram inseridas
SELECT id, codigo, modulo, descricao, ativo FROM permissao_acesso WHERE modulo = 'whatsapp' ORDER BY codigo;
