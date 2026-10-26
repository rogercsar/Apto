# TODOs de Validacao Backend ATS (Secoes 1-12, exceto 10)

Status: `PENDENTE` | `EM_ANDAMENTO` | `CONCLUIDO`

## 1) Arquitetura e interface
- [ ] PENDENTE: Garantir endpoints auxiliares para breadcrumbs/contexto (se necessario no frontend)
- [ ] PENDENTE: Consolidar contrato de payload para botoes de acao (salvar/avancar/voltar)

## 2) Empresas e unidades
- [x] CONCLUIDO: Modelo de empresa com matriz/filial
- [x] CONCLUIDO: CRUD de unidades por empresa
- [x] CONCLUIDO: Validar autonomia operacional por unidade (usuarios, vagas e dashboard)

## 3) Perfil da empresa
- [x] CONCLUIDO: Campos de branding e pagina de carreiras
- [x] CONCLUIDO: Fluxo de upload de logo/banner com validacao de tipo/tamanho
- [x] CONCLUIDO: Revisar regras de permissao por perfil em todos os modulos

## 4) Fluxo do processo seletivo
- [x] CONCLUIDO: CRUD de fluxos e vinculacao em vaga
- [x] CONCLUIDO: CRUD de etapas por vaga
- [ ] PENDENTE: Guardrails de edicao de fluxo com candidatos em andamento

## 5) Gestao de vagas
- [x] CONCLUIDO: CRUD de vagas com campos principais
- [ ] PENDENTE: Validacoes formais por etapa de criacao (campos minimos por etapa)
- [ ] PENDENTE: Padronizar beneficios/idiomas/soft skills com schema JSON validado

## 6) Candidatos
- [x] CONCLUIDO: CRUD de candidatos, anotacoes privadas e historico
- [ ] PENDENTE: Tornar curriculo/documentos obrigatorios conforme regra de negocio definida
- [ ] PENDENTE: Fluxo de upload real para curriculo e documentos (nao apenas URL)

## 7) Testes aplicados ao candidato
- [x] CONCLUIDO: Entidades de avaliacao e entrevista
- [ ] PENDENTE: Execucao de teste pelo candidato (inicio, submissao, tempo)
- [ ] PENDENTE: Correcao automatica para testes objetivos

## 8) Provas e avaliacoes
- [x] CONCLUIDO: Biblioteca de testes e roteiros culturais
- [ ] PENDENTE: Relatorios comparativos por vaga/candidato
- [ ] PENDENTE: Relatorio DISC estruturado e reaproveitavel

## 9) Match e ranqueamento
- [ ] EM_ANDAMENTO: Endpoint de ranqueamento por vaga
- [ ] EM_ANDAMENTO: Recalculo de match por candidato
- [ ] PENDENTE: Definir pesos oficiais por criterio (documentado)

## 11) Campanhas de avaliacao (DISC externo)
- [ ] PENDENTE: Modelo de campanha DISC externa
- [ ] PENDENTE: Endpoint publico de participacao via link
- [ ] PENDENTE: Relatorio consolidado da campanha

## 12) Dashboard completo
- [x] CONCLUIDO: Indicadores gerais, por vaga, por unidade e equipe
- [ ] PENDENTE: Metricas avancadas (abandono, tempo por etapa, distribuicao de match)
- [ ] PENDENTE: Estrutura de resposta para graficos (linha, radar, heatmap)

## Seguranca e configuracao (main.py)
- [ ] EM_ANDAMENTO: Configurar CORS por ambiente
- [ ] EM_ANDAMENTO: Preferir DATABASE_URL quando informado
- [ ] EM_ANDAMENTO: Remover/mitigar defaults sensiveis e logs de conexao expostos
