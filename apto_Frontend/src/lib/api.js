import { getAnyAccessToken, getMainAccessToken } from '@/lib/tokenStorage'

const envApiBaseUrlApi = (import.meta.env.VITE_API_BASE_URL_API || '').trim()
const envApiBaseUrlFallback = (import.meta.env.VITE_API_BASE_URL || '').trim()
const defaultDevApiBaseUrl = 'http://localhost:5000/api'

// Em modo DEV, prioriza localhost:5000 a menos que VITE_API_BASE_URL_API esteja definida.
// Em modo PROD, prioriza VITE_API_BASE_URL_API ou VITE_API_BASE_URL.
export const API_BASE_URL = (
  import.meta.env.DEV
    ? (envApiBaseUrlApi || defaultDevApiBaseUrl)
    : (envApiBaseUrlApi || envApiBaseUrlFallback || '/api')
).replace(/\/$/, '')


class ApiService {
  async request(endpoint, options = {}) {
    // Remove barra inicial e final para evitar duplas barras
    const cleanEndpoint = endpoint.replace(/^\/+|\/+$/g, '')
    const url = `${API_BASE_URL}/${cleanEndpoint}`
    const token = getAnyAccessToken()
    const selectedEmpresaId = typeof window !== 'undefined' ? localStorage.getItem('empresa_id_selecionada') : null

    // Se for FormData, não definir Content-Type (browser define automaticamente)
    const headers = options.isFormData
      ? {
        ...(token && { 'Authorization': `Bearer ${token}` }),
        ...(selectedEmpresaId && { 'X-Empresa-Id': selectedEmpresaId }),
        ...options.headers,
      }
      : {
        'Content-Type': 'application/json',
        ...(token && { 'Authorization': `Bearer ${token}` }),
        ...(selectedEmpresaId && { 'X-Empresa-Id': selectedEmpresaId }),
        ...options.headers,
      }

    const config = {
      headers,
      ...options,
    }

    // Remover a flag isFormData do config
    delete config.isFormData

    try {
      // console.log('🔗 [API] Requisição:', { url, endpoint, cleanEndpoint })
      const response = await fetch(url, config)
      // console.log('📨 [API] Resposta recebida:', { status: response.status, ok: response.ok })

      // Log do Content-Type para debug
      const contentType = response.headers.get('content-type')
      // console.log('📄 [API] Content-Type:', contentType)

      // Log de headers importantes
      // console.log('🔐 [API] Headers:', {
      //     authorization: config.headers.Authorization ? '✓ Presente' : '✗ Ausente',
      //     contentType: contentType,
      //     statusCode: response.status
      // })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))

        // Sessão expirada: notificar AuthContext para redirecionar ao login
        // Só disparar se a requisição REALMENTE tinha um token (sessão expirada de verdade).
        // Requisições sem token (durante transição de login) NÃO devem forçar logout.
        if (response.status === 401 && token) {
          window.dispatchEvent(new CustomEvent('auth:expired'))
        }

        // Criar erro com código de status e detalhes
        const details = errorData.detalhes ? ': ' + JSON.stringify(errorData.detalhes) : ''
        const error = new Error(`${errorData.erro || 'HTTP error'}${details}`)
        error.status = response.status
        error.data = errorData
        throw error
      }

      // Log do body antes de fazer parse
      const text = await response.text()
      // console.log('API Response Body (first 500 chars):', text.substring(0, 500))

      // Alguns endpoints/proxies podem responder 2xx com body vazio.
      // Nesses casos, evita quebrar o fluxo com erro de parse de JSON.
      if (!text || !text.trim()) {
        return null
      }

      try {
        return JSON.parse(text)
      } catch (parseError) {
        // console.error('JSON Parse Error:', parseError)
        // console.error('Raw response:', text)
        throw new Error(`Invalid JSON response: ${parseError.message}`)
      }
    } catch (error) {
      // console.error('API Request Failed:', error)

      // Verificar se é erro de conectividade
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        throw new Error(`Erro de conectividade. Verifique se o servidor está acessível em ${API_BASE_URL}`)
      }

      // Verificar se é erro de rede
      if (error.message.includes('ERR_FAILED') || error.message.includes('Failed to fetch')) {
        throw new Error('Erro de rede. Verifique sua conexão e se o servidor está rodando.')
      }

      throw error
    }
  }

  // ========================
  // Métodos genéricos
  // ========================
  async get(endpoint) {
    return this.request(endpoint)
  }

  async post(endpoint, data) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async put(endpoint, data) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async delete(endpoint) {
    return this.request(endpoint, {
      method: 'DELETE',
    })
  }

  // ========================
  // Usuários
  // ========================
  async getUsers() {
    return this.request('/users')
  }

  // API para listar usuarios completos (backend 'usuarios' para model Usuario)
  async getUsuarios(filtros = {}) {
    // Suporta tanto objeto filtros quanto string q para buscas
    if (typeof filtros === 'string') {
      // Se for string, trata como busca por query
      return this.request(`/usuarios?q=${encodeURIComponent(filtros)}`)
    }
    // Se for objeto, constrói URLSearchParams
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/usuarios?${params.toString()}` : '/usuarios'
    return this.request(url)
  }

  async getUsuario(id) {
    return this.request(`/usuarios/${id}`)
  }

  async createUsuario(data) {
    return this.request('/usuarios', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateUsuario(id, data) {
    return this.request(`/usuarios/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteUsuario(id) {
    return this.request(`/usuarios/${id}`, {
      method: 'DELETE',
    })
  }

  async assignUsuarioToPaciente(usuarioId, pacienteId) {
    return this.request(`/usuarios/${usuarioId}/assign-paciente/${pacienteId}`, {
      method: 'PUT'
    })
  }


  // ========================
  // Pacientes
  // ========================
  async getPacientes() {
    return this.request('/pacientes')
  }

  async getPaciente(id) {
    return this.request(`/pacientes/${id}`)
  }

  async getMetasEFormulariosPaciente(pacienteId) {
    return this.request(`/pacientes/${pacienteId}/metas-e-formularios`)
  }

  async createPaciente(data) {
    return this.request('/pacientes', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updatePaciente(id, data) {
    return this.request(`/pacientes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deletePaciente(id) {
    return this.request(`/pacientes/${id}`, {
      method: 'DELETE',
    })
  }

  // ========================
  // Profissionais
  // ========================
  async getProfissionais() {
    return this.request('/profissionais')
  }

  async createProfissional(data) {
    return this.request('/profissionais', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateProfissional(id, data) {
    return this.request(`/profissionais/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteProfissional(id) {
    return this.request(`/profissionais/${id}`, {
      method: 'DELETE',
    })
  }

  // ========================
  // Planos Terapêuticos
  // ========================
  async getPlanosTerapeuticos() {
    return this.request('/planos-terapeuticos')
  }

  async createPlanoTerapeutico(data) {
    return this.request('/planos-terapeuticos', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updatePlanoTerapeutico(id, data) {
    return this.request(`/planos-terapeuticos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deletePlanoTerapeutico(id) {
    return this.request(`/planos-terapeuticos/${id}`, {
      method: 'DELETE',
    })
  }

  // ========================
  // Metas Terapêuticas
  // ========================
  async getMetasTerapeuticas() {
    return this.request('/metas-terapeuticas')
  }

  async getMetasAtivas() {
    return this.request('/metas-terapeuticas?status=EmAndamento')
  }

  async createMetaTerapeutica(data) {
    return this.request('/metas-terapeuticas', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateMetaTerapeutica(id, data) {
    return this.request(`/metas-terapeuticas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteMetaTerapeutica(id) {
    return this.request(`/metas-terapeuticas/${id}`, {
      method: 'DELETE',
    })
  }

  async concluirMeta(id) {
    return this.request(`/metas-terapeuticas/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Concluida' }),
    })
  }

  // ========================
  // Checklist Diário
  // ========================
  async getChecklistsDiarios() {
    return this.request('/checklists-diarios')
  }

  // Endpoint otimizado para grid - sem respostas, mais rápido
  async getChecklistsDiariosResumo() {
    return this.request('/checklists-diarios/resumo')
  }

  async getChecklistDiario(id) {
    return this.request(`/checklists-diarios/${id}`)
  }

  async getChecklistsPorMeta(metaId) {
    return this.request(`/checklists-diarios/meta/${metaId}`)
  }

  async createChecklistDiario(data) {
    return this.request('/checklists-diarios', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateChecklistDiario(id, data) {
    return this.request(`/checklists-diarios/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteChecklistDiario(id) {
    return this.request(`/checklists-diarios/${id}`, {
      method: 'DELETE',
    })
  }

  // ========================
  // Anexos de Checklist
  // ========================
  async uploadAnexoChecklist(checklistId, arquivo, descricao = '') {
    const formData = new FormData()
    formData.append('arquivo', arquivo)
    formData.append('checklist_id', checklistId)
    if (descricao) formData.append('descricao', descricao)

    return this.request('/anexos-checklist', {
      method: 'POST',
      body: formData,
      // Não enviar Content-Type, o browser define automaticamente para multipart/form-data
      headers: {
        'Authorization': `Bearer ${getMainAccessToken()}`
      },
      isFormData: true
    })
  }

  async getAnexosChecklist(checklistId) {
    return this.request(`/checklists-diarios/${checklistId}/anexos`)
  }

  async deleteAnexoChecklist(anexoId) {
    return this.request(`/anexos-checklist/${anexoId}`, {
      method: 'DELETE',
    })
  }

  getAnexoDownloadUrl(anexoId) {
    return `${this.baseURL}/anexos-checklist/${anexoId}/download`
  }

  // Métodos para fórmulas de checklist
  async getFormulasChecklist(checklistId) {
    return this.request(`/checklists-diarios/${checklistId}/formulas`)
  }

  async getFormulasMetaChecklist(metaId, dataInicio = null, dataFim = null) {
    let url = `/checklists-diarios/meta/${metaId}/formulas`
    const params = new URLSearchParams()

    if (dataInicio) params.append('data_inicio', dataInicio)
    if (dataFim) params.append('data_fim', dataFim)

    if (params.toString()) {
      url += `?${params.toString()}`
    }

    return this.request(url)
  }

  // ========================
  // Relatórios
  // ========================
  async getDadosDashboard() {
    return this.request('/relatorios/dashboard')
  }

  async getEvolucaoMeta(metaId, dataInicio = null, dataFim = null) {
    let url = `/relatorios/evolucao-meta/${metaId}`
    const params = new URLSearchParams()

    if (dataInicio) params.append('data_inicio', dataInicio)
    if (dataFim) params.append('data_fim', dataFim)

    if (params.toString()) {
      url += `?${params.toString()}`
    }

    return this.request(url)
  }

  async getRelatorioPaciente(pacienteId) {
    return this.request(`/relatorios/paciente/${pacienteId}`)
  }

  async getRelatorioProfissional(profissionalId) {
    return this.request(`/relatorios/profissional/${profissionalId}`)
  }

  async getRelatorioPeriodo(dataInicio, dataFim) {
    const params = new URLSearchParams({
      data_inicio: dataInicio,
      data_fim: dataFim
    })
    return this.request(`/relatorios/periodo?${params.toString()}`)
  }

  // ========================
  // Relatórios de Fórmulas
  // ========================
  async getFormulasMeta(metaId, dataInicio = null, dataFim = null) {
    let url = `/relatorios/formulas/${metaId}`
    const params = new URLSearchParams()

    if (dataInicio) params.append('data_inicio', dataInicio)
    if (dataFim) params.append('data_fim', dataFim)

    if (params.toString()) {
      url += `?${params.toString()}`
    }

    return this.request(url)
  }

  async getEvolucaoFormula(perguntaId, dataInicio = null, dataFim = null) {
    let url = `/relatorios/formulas/evolucao/${perguntaId}`
    const params = new URLSearchParams()

    if (dataInicio) params.append('data_inicio', dataInicio)
    if (dataFim) params.append('data_fim', dataFim)

    if (params.toString()) {
      url += `?${params.toString()}`
    }

    return this.request(url)
  }

  async getFormulasChecklist(checklistId) {
    return this.request(`/checklists-diarios/${checklistId}/formulas`)
  }

  async getFormulasMetaChecklist(metaId, dataInicio = null, dataFim = null) {
    let url = `/checklists-diarios/meta/${metaId}/formulas`
    const params = new URLSearchParams()

    if (dataInicio) params.append('data_inicio', dataInicio)
    if (dataFim) params.append('data_fim', dataFim)

    if (params.toString()) {
      url += `?${params.toString()}`
    }

    return this.request(url)
  }

  // ========================
  // Formulários
  // ========================
  async getFormularios(filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/formularios?${params.toString()}` : '/formularios'
    return this.request(url)
  }

  async getFormulario(id) {
    return this.request(`/formularios/${id}`)
  }

  async createFormulario(data) {
    return this.request('/formularios', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateFormulario(id, data) {
    return this.request(`/formularios/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteFormulario(id) {
    return this.request(`/formularios/${id}`, {
      method: 'DELETE',
    })
  }

  // ========================
  // Agenda
  // ========================
  async getAgendamentos(filters = {}) {
    const params = new URLSearchParams()
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value)
    })

    const url = params.toString() ? `/agenda?${params.toString()}` : '/agenda'
    return this.request(url)
  }

  async getAgendamento(id) {
    return this.request(`/agenda/${id}`)
  }

  async createAgendamento(data) {
    return this.request('/agenda', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateAgendamento(id, data) {
    return this.request(`/agenda/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteAgendamento(id) {
    return this.request(`/agenda/${id}`, {
      method: 'DELETE',
    })
  }

  async updateStatusAgendamento(id, status) {
    try {
      // Tenta primeiro o endpoint específico de status
      return await this.request(`/agenda/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
    } catch (error) {
      // console.warn('Endpoint específico de status não encontrado, usando PUT completo:', error.message)
      // Fallback: busca o agendamento atual e atualiza apenas o status
      try {
        const agendamento = await this.getAgendamento(id)
        if (!agendamento) {
          throw new Error('Agendamento não encontrado')
        }
        return await this.updateAgendamento(id, { ...agendamento, status })
      } catch (fallbackError) {
        // console.error('Erro no fallback de atualização de status:', fallbackError)
        throw new Error(`Erro ao atualizar status: ${fallbackError.message}`)
      }
    }
  }

  async updatePresencaAgendamento(id, presente) {
    try {
      // Tenta primeiro o endpoint específico de presença
      return await this.request(`/agenda/${id}/presenca`, {
        method: 'PATCH',
        body: JSON.stringify({ presente }),
      })
    } catch (error) {
      // console.warn('Endpoint específico de presença não encontrado, usando PUT completo:', error.message)
      // Fallback: busca o agendamento atual e atualiza apenas a presença
      try {
        const agendamento = await this.getAgendamento(id)
        if (!agendamento) {
          throw new Error('Agendamento não encontrado')
        }
        return await this.updateAgendamento(id, { ...agendamento, presente })
      } catch (fallbackError) {
        // console.error('Erro no fallback de atualização de presença:', fallbackError)
        throw new Error(`Erro ao atualizar presença: ${fallbackError.message}`)
      }
    }
  }

  async getAgendamentosPorMes(ano, mes, filters = {}) {
    const params = new URLSearchParams()
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value)
    })

    const url = params.toString()
      ? `/agenda/mes/${ano}/${mes}?${params.toString()}`
      : `/agenda/mes/${ano}/${mes}`
    return this.request(url)
  }

  async getAgendamentosPorDia(data, filters = {}) {
    const params = new URLSearchParams()
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value)
    })

    const url = params.toString()
      ? `/agenda/dia/${data}?${params.toString()}`
      : `/agenda/dia/${data}`
    return this.request(url)
  }

  // ========================
  // Vínculos Profissional-Paciente
  // ========================
  async getVinculos(filters = {}) {
    const params = new URLSearchParams()
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value)
    })

    const url = params.toString() ? `/vinculos?${params.toString()}` : '/vinculos'
    return this.request(url)
  }

  async getVinculo(id) {
    return this.request(`/vinculos/${id}`)
  }

  async createVinculo(data) {
    return this.request('/vinculos', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateVinculo(id, data) {
    return this.request(`/vinculos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteVinculo(id) {
    return this.request(`/vinculos/${id}`, {
      method: 'DELETE',
    })
  }

  async ativarVinculo(id) {
    return this.request(`/vinculos/${id}/ativar`, {
      method: 'POST',
    })
  }

  async inativarVinculo(id, dataFim = null) {
    return this.request(`/vinculos/${id}/inativar`, {
      method: 'POST',
      body: JSON.stringify({ data_fim: dataFim }),
    })
  }

  async suspenderVinculo(id) {
    return this.request(`/vinculos/${id}/suspender`, {
      method: 'POST',
    })
  }

  async getPacientesProfissional(profissionalId, apenasAtivos = false) {
    const params = new URLSearchParams()
    if (apenasAtivos !== undefined) params.append('apenas_ativos', apenasAtivos)

    const url = params.toString()
      ? `/profissionais/${profissionalId}/pacientes?${params.toString()}`
      : `/profissionais/${profissionalId}/pacientes`
    return this.request(url)
  }

  async getProfissionaisPaciente(pacienteId, apenasAtivos = false) {
    const params = new URLSearchParams()
    if (apenasAtivos !== undefined) params.append('apenas_ativos', apenasAtivos)

    const url = params.toString()
      ? `/pacientes/${pacienteId}/profissionais?${params.toString()}`
      : `/pacientes/${pacienteId}/profissionais`
    return this.request(url)
  }

  // ========================
  // Empresas (Multi-Tenancy)
  // ========================
  async getEmpresas(filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/empresas?${params.toString()}` : '/empresas'
    return this.request(url)
  }

  async getEmpresa(id) {
    return this.request(`/empresas/${id}`)
  }

  async createEmpresa(data) {
    return this.request('/empresas', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateEmpresa(id, data) {
    return this.request(`/empresas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteEmpresa(id) {
    return this.request(`/empresas/${id}`, {
      method: 'DELETE',
    })
  }

  async getUnidades(filtros = {}) {
    const params = new URLSearchParams()
    // Busca unidades dentro da hierarquia da empresa selecionada
    const filtrosBackend = { ...filtros }
    if (filtrosBackend.empresa_id) {
      filtrosBackend.incluir_hierarquia_empresa = filtrosBackend.empresa_id
      delete filtrosBackend.empresa_id
    }
    filtrosBackend.tipo = 'UNIDADE'  // Sempre buscar apenas unidades
    Object.entries(filtrosBackend).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })

    return this.request(`/empresas?${params.toString()}`)
  }

  async getUnidade(unidadeId) {
    return this.request(`/empresas/${unidadeId}`)
  }

  async createUnidade(data) {
    return this.request('/empresas', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateUnidade(unidadeId, data) {
    return this.request(`/empresas/${unidadeId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteUnidade(unidadeId) {
    return this.request(`/empresas/${unidadeId}`, {
      method: 'DELETE',
    })
  }

  async getTags(filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/tags?${params.toString()}` : '/tags'
    return this.request(url)
  }

  async getTag(tagId, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/tags/${tagId}?${params.toString()}` : `/tags/${tagId}`
    return this.request(url)
  }

  async createTag(data) {
    return this.request('/tags', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateTag(tagId, data) {
    return this.request(`/tags/${tagId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteTag(tagId, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/tags/${tagId}?${params.toString()}` : `/tags/${tagId}`
    return this.request(url, {
      method: 'DELETE',
    })
  }

  async getUsuariosEmpresa(empresaId, filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })

    const url = params.toString()
      ? `/empresas/${empresaId}/usuarios?${params.toString()}`
      : `/empresas/${empresaId}/usuarios`
    return this.request(url)
  }

  async getEstatisticasEmpresa(empresaId) {
    return this.request(`/empresas/${empresaId}/estatisticas`)
  }

  async getAcessosUsuario(usuarioId) {
    return this.request(`/acessos/usuarios/${usuarioId}`)
  }

  async updateEscopoUsuario(usuarioId, empresaIds = [], unidadeIds = []) {
    console.log(`[API] updateEscopoUsuario chamado:`)
    console.log(`  usuarioId: ${usuarioId}`)
    console.log(`  empresaIds: ${JSON.stringify(empresaIds)} (length=${empresaIds.length})`)
    console.log(`  unidadeIds: ${JSON.stringify(unidadeIds)} (length=${unidadeIds.length})`)

    const payload = {
      empresa_ids: empresaIds,
      unidade_ids: unidadeIds,
    }
    console.log(`[API] Payload completo:`, JSON.stringify(payload))

    return this.request(`/acessos/usuarios/${usuarioId}/escopo`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  }

  async uploadLogoEmpresa(empresaId, arquivo) {
    const formData = new FormData()
    formData.append('arquivo', arquivo)

    return this.request(`/empresas/${empresaId}/upload-logo`, {
      method: 'POST',
      body: formData,
      headers: {
        'Authorization': `Bearer ${getMainAccessToken()}`
      },
      isFormData: true
    })
  }

  async uploadBannerCarreirasEmpresa(empresaId, arquivo) {
    const formData = new FormData()
    formData.append('arquivo', arquivo)

    return this.request(`/empresas/${empresaId}/upload-banner-carreiras`, {
      method: 'POST',
      body: formData,
      headers: {
        'Authorization': `Bearer ${getMainAccessToken()}`
      },
      isFormData: true
    })
  }

  // ========================
  // Tarefas
  // ========================
  async getTarefas(filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined) params.append(key, value)
    })

    const url = params.toString() ? `/tarefas?${params.toString()}` : '/tarefas'
    return this.request(url)
  }

  async getTarefa(tarefaId) {
    return this.request(`/tarefas/${tarefaId}`)
  }

  async getTarefasPaciente(pacienteId) {
    return this.request(`/pacientes/${pacienteId}/tarefas`)
  }

  async createTarefa(data) {
    return this.request('/tarefas', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateTarefa(tarefaId, data) {
    return this.request(`/tarefas/${tarefaId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteTarefa(tarefaId) {
    return this.request(`/tarefas/${tarefaId}`, {
      method: 'DELETE',
    })
  }

  async getTarefasDashboard() {
    return this.request('/tarefas/dashboard/resumo')
  }

  // ========================
  // Anexos de Tarefas
  // ========================
  async uploadAnexoTarefa(tarefaId, arquivo, descricao = '') {
    const formData = new FormData()
    formData.append('arquivo', arquivo)
    formData.append('tarefa_id', tarefaId)
    if (descricao) formData.append('descricao', descricao)

    return this.request('/anexos-tarefas', {
      method: 'POST',
      body: formData,
      headers: {
        'Authorization': `Bearer ${getMainAccessToken()}`
      },
      isFormData: true
    })
  }

  async getAnexosTarefa(tarefaId) {
    return this.request(`/tarefas/${tarefaId}/anexos`)
  }

  async deleteAnexoTarefa(anexoId) {
    return this.request(`/anexos-tarefas/${anexoId}`, {
      method: 'DELETE',
    })
  }

  async downloadAnexoTarefa(anexoId, nomeArquivo) {
    const url = `${API_BASE_URL}/anexos-tarefas/${anexoId}/download`
    const token = getMainAccessToken()

    try {
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (!response.ok) {
        throw new Error(`Erro ao fazer download: ${response.status}`)
      }

      const blob = await response.blob()
      const urlBlob = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = urlBlob
      link.setAttribute('download', nomeArquivo)
      document.body.appendChild(link)
      link.click()
      link.parentElement.removeChild(link)
      window.URL.revokeObjectURL(urlBlob)
    } catch (error) {
      console.error('Erro ao fazer download:', error)
      throw error
    }
  }

  // ========================
  // Assistente IA
  // ========================
  async askAI(question, pacienteId = null, contextoAdicional = null) {
    const body = { question }
    if (pacienteId) body.paciente_id = pacienteId
    if (contextoAdicional) body.contexto_adicional = contextoAdicional
    return this.request('/ai/ask', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  // ========================
  // ATS - Portal de Vagas Público
  // ========================
  async getVagasPublicas(empresaId = null) {
    if (empresaId) {
      return this.request(`/carreiras/${empresaId}`)
    }
    return this.request('/carreiras/todas')
  }

  async getVagaPublica(vagaId, empresaId = null) {
    // Use endpoint público diretamente (sem autenticação requerida)
    if (empresaId) {
      return this.request(`/carreiras/${empresaId}/vaga/${vagaId}`)
    }
    return this.request(`/carreiras/vaga/${vagaId}`)
  }

  async candidatarVagaAutenticado(vagaId, empresaId = 1, dadosExtras = null) {
    let finalEmpresaId = empresaId
    let finalDados = dadosExtras
    if (typeof empresaId === 'object' && empresaId !== null) {
      finalDados = empresaId
      finalEmpresaId = 1
    }
    const config = { method: 'POST' }
    if (finalDados) {
      config.body = JSON.stringify(finalDados)
    }
    return this.request(`/carreiras/${finalEmpresaId}/vaga/${vagaId}/candidatar-autenticado`, config)
  }

  // ========================
  // ATS - Candidato (Autenticado)
  // ========================
  async getPerfilCandidato() {
    return this.request('/candidato/auth/perfil')
  }

  async parseCurriculoPdf(file) {
    const formData = new FormData()
    formData.append('cv', file)
    return this.request('/candidato/auth/perfil/parse-curriculo', {
      method: 'POST',
      body: formData,
      isFormData: true,
    })
  }

  async updatePerfilCandidato(data) {
    return this.request('/candidato/auth/perfil', {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  // ========================
  // ATS - Vagas
  // ========================
  async getVagas(filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/vagas?${params.toString()}` : '/vagas'
    return this.request(url)
  }

  async getVaga(id, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const query = params.toString() ? `?${params.toString()}` : ''
    return this.request(`/vagas/${id}${query}`)
  }

  async createVaga(data) {
    return this.request('/vagas', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateVaga(id, data, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const query = params.toString() ? `?${params.toString()}` : ''
    return this.request(`/vagas/${id}${query}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteVaga(id, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const query = params.toString() ? `?${params.toString()}` : ''
    return this.request(`/vagas/${id}${query}`, {
      method: 'DELETE',
    })
  }

  async duplicarVaga(id, opcoes = {}) {
    return this.request(`/vagas/${id}/duplicar`, {
      method: 'POST',
      body: JSON.stringify({
        titulo_sufixo: opcoes.titulo_sufixo || ' (Cópia)',
        mudar_status: opcoes.mudar_status || false
      })
    })
  }


  async getCandidatosVaga(vagaId, filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value) params.append(key, value)
    })
    const url = params.toString() ? `/vagas/${vagaId}/candidatos?${params.toString()}` : `/vagas/${vagaId}/candidatos`
    return this.request(url)
  }

  async buscarCandidatosMatchVaga(vagaId, filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const query = params.toString() ? `?${params.toString()}` : ''
    return this.request(`/vagas/${vagaId}/buscar-candidatos-match${query}`)
  }

  async vincularCandidatosVaga(vagaId, candidatoIds = []) {
    return this.request(`/vagas/${vagaId}/vincular-candidatos`, {
      method: 'POST',
      body: JSON.stringify({ candidato_ids: candidatoIds }),
    })
  }

  async getDashboardVaga(vagaId) {
    return this.request(`/vagas/${vagaId}/dashboard`)
  }

  async getKanbanVaga(vagaId, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    // Adiciona cache buster para evitar cache do navegador em requisições GET do Kanban
    params.append('_t', Date.now().toString())
    const query = params.toString() ? `?${params.toString()}` : ''
    return this.request(`/vagas/${vagaId}/kanban${query}`)
  }

  async moverCandidaturaEtapa(candidaturaId, data) {
    return this.request(`/candidaturas/${candidaturaId}/mover-etapa`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async atualizarInformacoesComplementares(candidaturaId, data) {
    return this.request(`/candidaturas/${candidaturaId}/informacoes-complementares`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deletarCandidatura(candidaturaId) {
    return this.request(`/candidaturas/${candidaturaId}`, {
      method: 'DELETE',
    })
  }

  async gerarParecerIA(candidaturaId) {
    return this.request(`/candidaturas/${candidaturaId}/parecer-ia`, {
      method: 'POST',
    })
  }

  // ========================
  // ATS - Candidatos
  // ========================
  async getCandidatos(filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/candidatos?${params.toString()}` : '/candidatos'
    return this.request(url)
  }

  async getCandidato(id, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const query = params.toString() ? `?${params.toString()}` : ''
    return this.request(`/candidatos/${id}${query}`)
  }

  async createCandidato(data) {
    return this.request('/candidatos', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateCandidato(id, data) {
    return this.request(`/candidatos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async updateStatusCandidato(id, data) {
    return this.request(`/candidatos/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async moverCandidatoEtapa(candidatoId, data) {
    return this.request(`/candidatos/${candidatoId}/mover-etapa`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  // ATS - Anotações do Candidato
  async getAnotacoesCandidato(candidatoId, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const query = params.toString() ? `?${params.toString()}` : ''
    return this.request(`/candidatos/${candidatoId}/anotacoes${query}`)
  }

  async createAnotacaoCandidato(candidatoId, data) {
    return this.request(`/candidatos/${candidatoId}/anotacoes`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateAnotacaoCandidato(candidatoId, anotacaoId, data) {
    return this.request(`/candidatos/${candidatoId}/anotacoes/${anotacaoId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteAnotacaoCandidato(candidatoId, anotacaoId) {
    return this.request(`/candidatos/${candidatoId}/anotacoes/${anotacaoId}`, {
      method: 'DELETE',
    })
  }

  // ATS - Processos Jurídicos
  async getProcessosJuridicos(candidatoId, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const query = params.toString() ? `?${params.toString()}` : ''
    return this.request(`/candidatos/${candidatoId}/processos-juridicos${query}`)
  }

  async createProcessoJuridico(candidatoId, data) {
    return this.request(`/candidatos/${candidatoId}/processos-juridicos`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateProcessoJuridico(candidatoId, processoId, data) {
    return this.request(`/candidatos/${candidatoId}/processos-juridicos/${processoId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteProcessoJuridico(candidatoId, processoId) {
    return this.request(`/candidatos/${candidatoId}/processos-juridicos/${processoId}`, {
      method: 'DELETE',
    })
  }

  async importarProcessosJuridicos(candidatoId, arquivo) {
    const formData = new FormData()
    formData.append('arquivo', arquivo)
    return this.request(`/candidatos/${candidatoId}/processos-juridicos/importar`, {
      method: 'POST',
      body: formData,
      isFormData: true
    })
  }

  // ATS - Histórico de Movimentações
  async getHistoricoCandidato(candidatoId, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const query = params.toString() ? `?${params.toString()}` : ''
    return this.request(`/candidatos/${candidatoId}/historico${query}`)
  }

  // ========================
  // Candidato Auth (Portal de Candidatos)
  // ========================
  async registrarCandidato(data) {
    return this.request('/candidato/auth/registro', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async loginCandidato(data) {
    return this.request('/candidato/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async refreshTokenCandidato(refreshToken) {
    return this.request('/candidato/auth/refresh-token', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: refreshToken }),
    })
  }

  async getPerfilCandidato() {
    return this.request('/candidato/auth/perfil')
  }

  async updatePerfilCandidato(data) {
    return this.request('/candidato/auth/perfil', {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async solicitarResetSenhaCandidato(email_login) {
    return this.request('/candidato/auth/solicitar-reset', {
      method: 'POST',
      body: JSON.stringify({ email_login }),
    })
  }

  async validarCodigoSenha(email_login, codigo) {
    return this.request('/candidato/auth/validar-codigo-senha', {
      method: 'POST',
      body: JSON.stringify({ email_login, codigo }),
    })
  }

  async resetSenhaCandidato(payload) {
    return this.request('/candidato/auth/reset-senha', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  }

  async alterarSenhaCandidato(payload) {
    return this.request('/candidato/auth/alterar-senha', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  }

  async excluirContaCandidato(payload = {}) {
    return this.request('/candidato/auth/excluir-conta', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  }

  // ========================
  // ATS - Fluxo de Etapas
  // ========================
  async getFluxosEtapas(filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/fluxos-etapas?${params.toString()}` : '/fluxos-etapas'
    return this.request(url)
  }

  async getFluxoEtapas(id, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const query = params.toString() ? `?${params.toString()}` : ''
    return this.request(`/fluxos-etapas/${id}${query}`)
  }

  async createFluxoEtapas(data) {
    return this.request('/fluxos-etapas', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateFluxoEtapas(id, data) {
    return this.request(`/fluxos-etapas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteFluxoEtapas(id) {
    return this.request(`/fluxos-etapas/${id}`, {
      method: 'DELETE',
    })
  }

  async vincularFluxoVaga(fluxoId, vagaId) {
    return this.request(`/fluxos-etapas/${fluxoId}/vincular-vaga/${vagaId}`, {
      method: 'POST',
    })
  }

  // ========================
  // ATS - Modelos de Mensagens
  // ========================
  async getModelosMensagens(filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/modelos-mensagens?${params.toString()}` : '/modelos-mensagens'
    return this.request(url)
  }

  async getModeloMensagem(id, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/modelos-mensagens/${id}?${params.toString()}` : `/modelos-mensagens/${id}`
    return this.request(url)
  }

  async createModeloMensagem(data) {
    return this.request('/modelos-mensagens', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateModeloMensagem(id, data) {
    return this.request(`/modelos-mensagens/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteModeloMensagem(id, queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/modelos-mensagens/${id}?${params.toString()}` : `/modelos-mensagens/${id}`
    return this.request(url, {
      method: 'DELETE',
    })
  }

  async renderModeloMensagem(id, contexto = {}) {
    return this.request(`/modelos-mensagens/${id}/render`, {
      method: 'POST',
      body: JSON.stringify(contexto),
    })
  }

  async getTagsDisponiveisModeloMensagem(queryParams = {}) {
    const params = new URLSearchParams()
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/modelos-mensagens/tags-disponiveis?${params.toString()}` : '/modelos-mensagens/tags-disponiveis'
    return this.request(url)
  }

  // ========================
  // ATS - WhatsApp Instâncias
  // ========================
  async getWhatsAppInstancias(empresaId) {
    return this.request(`/whatsapp/instancias/${empresaId}`)
  }

  async getWhatsAppInstancia(instanceName) {
    return this.request(`/whatsapp/instancia/${encodeURIComponent(instanceName)}`)
  }

  async createWhatsAppInstancia(data) {
    return this.request('/whatsapp/instancias', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateWhatsAppInstancia(instanceName, data) {
    return this.request(`/whatsapp/instancia/${encodeURIComponent(instanceName)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteWhatsAppInstancia(instanceName) {
    return this.request(`/whatsapp/instancia/${encodeURIComponent(instanceName)}`, {
      method: 'DELETE',
    })
  }

  async conectarWhatsAppInstancia(instanceName) {
    return this.request(`/whatsapp/instancia/${encodeURIComponent(instanceName)}/conectar`)
  }

  async getWhatsAppMessageQueue(instanceName) {
    return this.request(`/whatsapp/message-queue/${encodeURIComponent(instanceName)}`)
  }

  async getWhatsAppMessageHistory(instanceName, page = 1, perPage = 20) {
    return this.request(`/whatsapp/message-history/${encodeURIComponent(instanceName)}?page=${page}&per_page=${perPage}`)
  }

  async notificarBulk(data) {
    return this.request('/whatsapp/notificar-bulk', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async notificarEmailBulk(data) {
    return this.request('/email/notificar-bulk', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  // ========================
  // ATS - Dashboard
  // ========================
  async getDashboardATS(filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params.append(key, value)
    })
    const url = params.toString() ? `/ats/dashboard?${params.toString()}` : '/ats/dashboard'
    return this.request(url)
  }

  async exportarDashboardATS(filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value) params.append(key, value)
    })
    const url = params.toString() ? `/ats/dashboard/exportar?${params.toString()}` : '/ats/dashboard/exportar'
    return this.request(url)
  }

  // ========================
  // ATS - Carreiras (Público)
  // ========================
  async getVagasCarreiras(empresaId) {
    return this.request(`/carreiras/${empresaId}`)
  }

  async getVagaCarreiras(empresaId, vagaId) {
    return this.request(`/carreiras/${empresaId}/vaga/${vagaId}`)
  }

  async submitCandidatura(empresaId, vagaId, data) {
    return this.request(`/carreiras/${empresaId}/vaga/${vagaId}/candidatar`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  // ========================
  // ATS - Etapas do Processo
  // ========================
  async getEtapasProcesso(vagaId) {
    return this.request(`/etapas?vaga_id=${vagaId}`)
  }

  async createEtapaProcesso(data) {
    return this.request('/etapas', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateEtapaProcesso(id, data) {
    return this.request(`/etapas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteEtapaProcesso(id) {
    return this.request(`/etapas/${id}`, {
      method: 'DELETE',
    })
  }

  // ========================
  // ATS - Avaliações
  // ========================
  async getAvaliacoes(filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value) params.append(key, value)
    })
    const url = params.toString() ? `/avaliacoes?${params.toString()}` : '/avaliacoes'
    return this.request(url)
  }

  async createAvaliacao(data) {
    return this.request('/avaliacoes', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  // ========================
  // ATS - Provas e Avaliacoes
  // ========================
  async getProvas(empresaId) {
    const params = new URLSearchParams()
    if (empresaId) params.append('empresa_id', empresaId)
    const query = params.toString()
    return this.request(`/provas${query ? '?' + query : ''}`)
  }

  async getProva(id, empresaId) {
    const params = new URLSearchParams()
    if (empresaId) params.append('empresa_id', empresaId)
    const query = params.toString()
    return this.request(`/provas/${id}${query ? '?' + query : ''}`)
  }

  async createProva(data, empresaId) {
    const params = new URLSearchParams()
    if (empresaId) params.append('empresa_id', empresaId)
    const query = params.toString()
    return this.request(`/provas${query ? '?' + query : ''}`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateProva(id, data, empresaId) {
    const params = new URLSearchParams()
    if (empresaId) params.append('empresa_id', empresaId)
    const query = params.toString()
    return this.request(`/provas/${id}${query ? '?' + query : ''}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteProva(id, empresaId) {
    const params = new URLSearchParams()
    if (empresaId) params.append('empresa_id', empresaId)
    const query = params.toString()
    return this.request(`/provas/${id}${query ? '?' + query : ''}`, {
      method: 'DELETE',
    })
  }

  async responderProva(id, data, empresaId) {
    const params = new URLSearchParams()
    if (empresaId) params.append('empresa_id', empresaId)
    const query = params.toString()
    return this.request(`/provas/${id}/responder${query ? '?' + query : ''}`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async getResultadosProva(id, empresaId) {
    const params = new URLSearchParams()
    if (empresaId) params.append('empresa_id', empresaId)
    const query = params.toString()
    return this.request(`/provas/${id}/resultados${query ? '?' + query : ''}`)
  }

  async getEntrevistas(filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([key, value]) => {
      if (value) params.append(key, value)
    })
    const url = params.toString() ? `/entrevistas?${params.toString()}` : '/entrevistas'
    return this.request(url)
  }

  async createEntrevista(data) {
    return this.request('/entrevistas', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async updateEntrevista(id, data) {
    return this.request(`/entrevistas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  // ========================
  // ATS - Chat IA Agent
  // ========================
  async listarConversas(empresaId, vagaId) {
    const params = new URLSearchParams()
    if (empresaId) params.append('empresa_id', empresaId)
    if (vagaId) params.append('vaga_id', vagaId)
    const query = params.toString()
    return this.request(`/ai/agent/conversas${query ? '?' + query : ''}`)
  }

  async criarConversa(data, empresaId, vagaId) {
    const params = new URLSearchParams()
    if (empresaId) params.append('empresa_id', empresaId)
    if (vagaId) params.append('vaga_id', vagaId)
    const query = params.toString()
    return this.request(`/ai/agent/conversas${query ? '?' + query : ''}`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async deletarConversa(conversaId, empresaId) {
    const params = new URLSearchParams()
    if (empresaId) params.append('empresa_id', empresaId)
    const query = params.toString()
    return this.request(`/ai/agent/conversas/${conversaId}${query ? '?' + query : ''}`, {
      method: 'DELETE',
    })
  }

  async listarMensagens(conversaId, empresaId) {
    const params = new URLSearchParams()
    if (empresaId) params.append('empresa_id', empresaId)
    const query = params.toString()
    return this.request(`/ai/agent/conversas/${conversaId}/mensagens${query ? '?' + query : ''}`)
  }

  async enviarMensagemAgente(conversaId, data, empresaId, vagaId) {
    const params = new URLSearchParams()
    if (empresaId) params.append('empresa_id', empresaId)
    if (vagaId) params.append('vaga_id', vagaId)
    const query = params.toString()
    return this.request(`/ai/agent/conversas/${conversaId}/mensagens${query ? '?' + query : ''}`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }
}

export default new ApiService()
