# Integração Sistema de Tarefas - Frontend

## ✅ Arquivos Criados

### Componentes
1. **[Tarefas.jsx](src/components/pages/Tarefas.jsx)** - Página principal de tarefas
2. **[CriarTarefa.jsx](src/components/pages/CriarTarefa.jsx)** - Formulário para criar tarefa
3. **[TarefasPaciente.jsx](src/components/pages/TarefasPaciente.jsx)** - Aba de tarefas em PacienteDetalhes
4. **[Tarefas.css](src/components/pages/Tarefas.css)** - Estilos

### Hooks
5. **[useTarefas.js](src/hooks/useTarefas.js)** - Hook para gerenciar tarefas

### API
6. **[api.js](src/lib/api.js)** - Métodos para comunicação com backend (já adicionado)

## 📍 Integrações Realizadas

### 1. App.jsx
✅ Import do componente Tarefas adicionado
✅ Rota `/tarefas` criada com proteção de roles

### 2. Métodos API Adicionados em api.js
```javascript
// Tarefas
getTarefas(filtros)           // GET /tarefas
getTarefa(tarefaId)           // GET /tarefas/{id}
getTarefasPaciente(pacienteId) // GET /pacientes/{id}/tarefas
createTarefa(data)            // POST /tarefas
updateTarefa(tarefaId, data)  // PUT /tarefas/{id}
deleteTarefa(tarefaId)        // DELETE /tarefas/{id}
getTarefasDashboard()         // GET /tarefas/dashboard/resumo

// Anexos de Tarefas
uploadAnexoTarefa(tarefaId, arquivo, descricao)
getAnexosTarefa(tarefaId)     // GET /tarefas/{id}/anexos
deleteAnexoTarefa(anexoId)    // DELETE /anexos-tarefas/{id}
downloadAnexoTarefa(anexoId, nomeArquivo)
```

## 🎨 Design System

Todos os componentes seguem o design system existente:
- ✅ Components do shadcn/ui (Button, Card, Dialog, Select, etc)
- ✅ Ícones do Lucide
- ✅ Padrão de cores e tipografia
- ✅ Estrutura de layout responsiva
- ✅ Toast notifications

## 👥 Controle de Acesso

### Página Principal (/tarefas)
```javascript
requireRole={['PROFISSIONAL', 'ADMIN', 'RESPONSAVEL']}
```

- **PROFISSIONAL**: Criar, editar, deletar suas tarefas; ver progresso
- **ADMIN**: Acesso total a todas as tarefas
- **RESPONSAVEL**: Ver e atualizar apenas sua tarefa

### Componente TarefasPaciente (em PacienteDetalhes)
```javascript
podeGerenciar = ['PROFISSIONAL', 'ADMIN']
ehResponsavel = user?.tipo_usuario === 'RESPONSAVEL'
```

## 🚀 Como Usar

### 1. Na Página Principal
```javascript
import Tarefas from '@/components/pages/Tarefas'

// Usar como rota
<Route path="/tarefas" element={<Tarefas />} />
```

### 2. Em PacienteDetalhes
```javascript
import TarefasPaciente from '@/components/pages/TarefasPaciente'

// Adicionar uma aba de tarefas
<TarefasPaciente 
  pacienteId={paciente.id}
  pacienteNome={paciente.nome}
/>
```

### 3. Com o Hook useTarefas
```javascript
import { useTarefas } from '@/hooks/useTarefas'

const { 
  tarefas, 
  criar, 
  atualizar,
  deletar,
  listar,
  carregando,
  erro
} = useTarefas()

// Criar tarefa
await criar({
  paciente_id: 5,
  titulo: 'Exercício X',
  instrucoes: 'Fazer 10x diários',
  data_vencimento: '2025-12-30T18:00:00'
})

// Atualizar (para responsável marcar como concluída)
await atualizar(tarefaId, {
  concluida: true,
  descricao_conclusao: 'Realizado com sucesso',
  observacoes_responsavel: 'Criança teve dificuldade inicial'
})

// Deletar
await deletar(tarefaId)
```

## 🎯 Funcionalidades Implementadas

### Para Profissional/Admin
- ✅ Criar nova tarefa com titulo, descrição, instruções e data de vencimento
- ✅ Listar todas as tarefas (com filtros por paciente e status)
- ✅ Ver detalhes de cada tarefa
- ✅ Deletar tarefas criadas
- ✅ Ver anexos enviados pelo responsável
- ✅ Download e delete de anexos

### Para Responsável
- ✅ Ver tarefas do seu paciente
- ✅ Ver instruções detalhadas
- ✅ Marcar como concluída
- ✅ Descrever como foi realizada
- ✅ Adicionar observações
- ✅ Fazer upload de anexos (fotos/vídeos como comprovação)
- ✅ Download de anexos

### Para Todos
- ✅ Visualizar status das tarefas
- ✅ Ver data de criação e vencimento
- ✅ Acompanhar progresso

## 📊 Status de Tarefas

- **Pendente** - Tarefa criada mas não iniciada (⏳ ícone amarelo)
- **Em Progresso** - Responsável começou (⚠️ ícone azul)
- **Concluída** - Finalizada (✓ ícone verde)
- **Atrasada** - Passou da data de vencimento (⚠️ ícone vermelho)

## 🔄 Fluxo de Uso

### 1. Profissional cria tarefa
```
Página Tarefas → Botão "Nova Tarefa" → Preenche form → Clica "Criar"
```

### 2. Responsável recebe tarefa
```
PacienteDetalhes → Aba "Tarefas" → Vê tarefa → Clica "Detalhes"
```

### 3. Responsável realiza exercício
```
Lê instruções → Realiza exercício offline
```

### 4. Responsável faz comprovação
```
Clica "Enviar Anexo" → Seleciona foto/vídeo → Descreve
```

### 5. Responsável marca como concluída
```
Marca checkbox "Concluída" → Descreve como foi → Salva
```

### 6. Profissional acompanha
```
Página Tarefas → Vê status "Concluída" → Clica "Detalhes" → Vê anexos
```

## 🎨 Componentes Reutilizáveis

### DialogVerDetalhes
Disponível em ambos os componentes (Tarefas e TarefasPaciente) para:
- Ver instruções completas
- Listar anexos com download
- Atualizar status (responsável)
- Deletar (admin/prof)

## 📱 Responsividade

Todos os componentes são responsivos:
- ✅ Desktop (grid de 4 colunas em detalhes)
- ✅ Tablet (grid de 2 colunas)
- ✅ Mobile (layout em coluna única)

## ⚙️ Configuração

Nenhuma configuração adicional necessária. O sistema usa:
- Token de autenticação armazenado em `localStorage`
- URL base da API em `api.js`
- Context de autenticação para obter usuário

## 🐛 Troubleshooting

### Erro: "Tipo de arquivo não permitido"
- Certifique-se de que está enviando arquivo com extensão válida
- Tipos permitidos: img, pdf, doc, xls, vídeo, áudio, zip, txt

### Erro: "Você não está vinculado a este paciente"
- Profissional precisa ter vínculo ativo com o paciente
- Verificar em Vínculos Profissional-Paciente

### Anexos não aparecem
- Certifique-se que tem permissão para acessar a tarefa
- Verifique se a pasta `/uploads/tarefas` existe no backend

## 🔐 Segurança

- ✅ Multi-tenancy: Usuário só vê tarefas de sua empresa
- ✅ Autenticação: Todos os endpoints requerem token
- ✅ Autorização: Roles específicos por operação
- ✅ CSRF: Headers de segurança do backend

## 📋 Checklist de Teste

- [ ] Profissional consegue criar tarefa
- [ ] Filtros funcionam (status, paciente)
- [ ] Responsável consegue ver tarefas
- [ ] Responsável consegue marcar como concluída
- [ ] Upload de anexo funciona
- [ ] Download de anexo funciona
- [ ] Deletar anexo funciona
- [ ] Deletar tarefa funciona
- [ ] Aba em PacienteDetalhes aparece
- [ ] Responsividade em mobile

---

**Status**: ✅ Pronto para Testes
**Data**: 28 de Dezembro de 2025
