import React, { useState, useEffect } from 'react'
import { Plus, Edit, Trash2, Search, X, Loader2, CheckSquare, Square, CheckCircle2, Building2, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import ApiService from '@/lib/api'
import { useEmpresa } from '@/contexts/EmpresaContext'
import '@/App.css'

export default function Usuarios() {
  const { empresaSelecionada } = useEmpresa()
  const [usuarios, setUsuarios] = useState([])
  const [perfis, setPerfis] = useState([])
  const [empresasDisponiveis, setEmpresasDisponiveis] = useState([])
  const [empresaIdsSelecionadas, setEmpresaIdsSelecionadas] = useState([])
  const [loadingAcessosUsuario, setLoadingAcessosUsuario] = useState(false)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [showEmpresasModal, setShowEmpresasModal] = useState(false)
  const [empresaFiltro, setEmpresaFiltro] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [formData, setFormData] = useState({
    nome: '',
    email: '',
    tipo_usuario: '',
    perfil_id: '',
    senha: '',
    ativo: true
  })

  useEffect(() => {
    loadUsuarios()
    loadPerfis()
    loadEmpresas()
  }, [empresaSelecionada?.id])

  const loadUsuarios = async () => {
    try {
      setLoading(true)
      const filtros = {}
      if (empresaSelecionada?.id) {
        filtros.empresa_id = empresaSelecionada.id
      }
      const data = await ApiService.getUsuarios(filtros)
      setUsuarios(data)
    } catch (error) {
      toast.error('Erro ao carregar usuários: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const loadPerfis = async () => {
    try {
      const data = await ApiService.get('/perfis')
      setPerfis(Array.isArray(data) ? data : [])
    } catch (error) {
      toast.error('Erro ao carregar perfis: ' + error.message)
      setPerfis([])
    }
  }

  const loadEmpresas = async () => {
    try {
      const data = await ApiService.getEmpresas()
      const lista = Array.isArray(data) ? data : data?.empresas || []
      setEmpresasDisponiveis(lista)
    } catch (error) {
      toast.error('Erro ao carregar empresas: ' + error.message)
      setEmpresasDisponiveis([])
    }
  }

  const handleSearch = async (value) => {
    setSearchQuery(value)
    if (value.trim()) {
      try {
        const filtros = { q: value.trim() }
        if (empresaSelecionada?.id) {
          filtros.empresa_id = empresaSelecionada.id
        }
        const data = await ApiService.getUsuarios(filtros)
        setUsuarios(data)
      } catch (error) {
        toast.error('Erro ao buscar: ' + error.message)
      }
    } else {
      loadUsuarios()
    }
  }

  const resetForm = () => {
    setFormData({
      nome: '',
      email: '',
      tipo_usuario: '',
      perfil_id: '',
      senha: '',
      ativo: true
    })
    setEditingId(null)
    setEmpresaIdsSelecionadas([])
    setLoadingAcessosUsuario(false)
    setEmpresaFiltro('')
    setShowEmpresasModal(false)
    setIsSubmitting(false)
    setShowForm(false)
  }

  const loadAcessosUsuario = async (usuarioId) => {
    try {
      setLoadingAcessosUsuario(true)
      const snapshot = await ApiService.getAcessosUsuario(usuarioId)
      const empresaIds = Array.isArray(snapshot?.escopo?.empresa_ids)
        ? snapshot.escopo.empresa_ids.map((id) => Number(id))
        : []
      setEmpresaIdsSelecionadas(empresaIds)
    } catch (error) {
      // Nem todo perfil tem permissao para gerenciar acessos; mantem tela funcional.
      setEmpresaIdsSelecionadas([])
      toast.warning('Sem permissão para visualizar escopo de empresas deste usuário')
    } finally {
      setLoadingAcessosUsuario(false)
    }
  }

  const toggleEmpresaSelecionada = (empresaId) => {
    setEmpresaIdsSelecionadas((prev) => (
      prev.includes(empresaId)
        ? prev.filter((id) => id !== empresaId)
        : [...prev, empresaId]
    ))
  }

  const handleEdit = (usuario) => {
    setFormData({
      nome: usuario.nome,
      email: usuario.email,
      tipo_usuario: usuario.tipo_usuario,
      perfil_id: usuario.perfil_id ? String(usuario.perfil_id) : '',
      senha: '',
      ativo: usuario.ativo
    })
    setEditingId(usuario.id)
    setShowForm(true)
    loadAcessosUsuario(usuario.id)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // Validações
    if (!formData.nome || !formData.email || !formData.tipo_usuario) {
      toast.error('Nome, email e tipo de usuário são obrigatórios')
      return
    }

    if (!editingId && !formData.senha) {
      toast.error('Senha é obrigatória para novo usuário')
      return
    }


    try {
      setIsSubmitting(true)
      if (editingId) {
        // Atualizar
        const updateData = {
          nome: formData.nome,
          email: formData.email,
          tipo_usuario: formData.tipo_usuario,
          perfil_id: formData.perfil_id ? Number(formData.perfil_id) : null,
          ativo: formData.ativo
        }
        if (formData.senha) {
          updateData.senha = formData.senha
        }
        await ApiService.updateUsuario(editingId, updateData)
        try {
          const resultado = await ApiService.updateEscopoUsuario(editingId, empresaIdsSelecionadas, [])
        } catch (erroEscopo) {
          console.error(`[Usuarios] ✗ ERRO ao chamar updateEscopoUsuario:`, erroEscopo)
          throw erroEscopo
        }
        toast.success('Usuário atualizado com sucesso')
      } else {
        // Criar
        const createData = {
          ...formData,
          perfil_id: formData.perfil_id ? Number(formData.perfil_id) : null,
        }
        if (empresaSelecionada?.id) {
          createData.empresa_id = empresaSelecionada.id
        }
        const novoUsuario = await ApiService.createUsuario(createData)
        // Se usuário foi criado e há empresas selecionadas, vincular ao escopo
        if (novoUsuario?.id && empresaIdsSelecionadas.length > 0) {
          await ApiService.updateEscopoUsuario(novoUsuario.id, empresaIdsSelecionadas, [])
        }
        toast.success('Usuário criado com sucesso')
      }
      resetForm()
      loadUsuarios()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (id) => {
    if (window.confirm('Tem certeza que deseja deletar este usuário?')) {
      try {
        await ApiService.deleteUsuario(id)
        toast.success('Usuário deletado com sucesso')
        loadUsuarios()
      } catch (error) {
        toast.error('Erro ao deletar: ' + error.message)
      }
    }
  }

  const TIPO_LABELS = {
    SUPERADMIN: 'Super Admin',
    ADMIN: 'Administrador',
    ADMINISTRADOR_ATS: 'Admin ATS',
    DECISOR: 'Decisor',
    ANALISTA: 'Analista',
    CONVIDADO: 'Convidado',
    PROFISSIONAL: 'Profissional',
    RESPONSAVEL: 'Responsável',
  }

  const getTipoUsuarioBadge = (tipo) => {
    const colors = {
      SUPERADMIN: 'bg-purple-100 text-purple-800',
      ADMIN: 'bg-red-100 text-red-800',
      ADMINISTRADOR_ATS: 'bg-orange-100 text-orange-800',
      DECISOR: 'bg-yellow-100 text-yellow-800',
      ANALISTA: 'bg-blue-100 text-blue-800',
      CONVIDADO: 'bg-gray-100 text-gray-600',
      PROFISSIONAL: 'bg-teal-100 text-teal-800',
      RESPONSAVEL: 'bg-green-100 text-green-800',
    }
    return colors[tipo] || 'bg-gray-100 text-gray-800'
  }

  const getNomeExibicao = (usuario) => {
    const nome = (usuario?.nome || '').trim()
    const tipoRaw = (usuario?.tipo_usuario || '').trim().toLowerCase()
    const tipoLabel = (TIPO_LABELS[usuario?.tipo_usuario] || '').trim().toLowerCase()

    // Evita mostrar o tipo de usuário no lugar do nome na grid.
    if (!nome || nome.toLowerCase() === tipoRaw || nome.toLowerCase() === tipoLabel) {
      return (
        usuario?.nome_completo ||
        usuario?.nome_usuario ||
        (usuario?.email ? usuario.email.split('@')[0] : '') ||
        'Sem nome'
      )
    }

    return nome
  }

  const empresasFiltradas = empresasDisponiveis.filter((empresa) => {
    const termo = empresaFiltro.trim().toLowerCase()
    if (!termo) return true
    return (empresa.nome || '').toLowerCase().includes(termo)
  })

  const nomesEmpresasSelecionadas = empresasDisponiveis
    .filter((empresa) => empresaIdsSelecionadas.includes(Number(empresa.id)))
    .map((empresa) => empresa.nome)

  const resumoEmpresasSelecionadas = nomesEmpresasSelecionadas.slice(0, 3).join(', ')

  return (
    <div className="page-section">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="page-title">Gestão de Usuários</h1>
          <p className="page-subtitle">Gerencie os usuários do sistema</p>
        </div>
        <button
          onClick={() => {
            resetForm()
            setShowForm(true)
          }}
          className="h-10 px-4 bg-[#483434] text-white rounded-lg hover:bg-[#483434] flex items-center gap-2 font-medium"
        >
          <Plus className="w-5 h-5" />
          Novo Usuário
        </button>
      </div>

      {/* Search */}
      <div className="mb-6 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <Input
          placeholder="Busque por nome ou email..."
          value={searchQuery}
          onChange={(e) => handleSearch(e.target.value)}
          className="pl-10 h-10"
        />
      </div>

      {/* Modal/Form */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div>
                <h2 className="text-xl font-bold text-slate-800">
                  {editingId ? 'Editar Usuário' : 'Novo Usuário'}
                </h2>
                <p className="text-xs text-slate-500">Preencha as informações e selecione as permissões de acesso</p>
              </div>
              <button
                onClick={resetForm}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="form-group">
                  <Label className="block text-sm font-semibold text-slate-700 mb-1.5">Nome completo *</Label>
                  <Input
                    value={formData.nome}
                    onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                    placeholder="Ex: João da Silva"
                    className="h-10 rounded-xl"
                  />
                </div>

                <div className="form-group">
                  <Label className="block text-sm font-semibold text-slate-700 mb-1.5">Email *</Label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="usuario@empresa.com"
                    className="h-10 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="form-group">
                  <Label className="block text-sm font-semibold text-slate-700 mb-1.5">Tipo de Usuário *</Label>
                  <Select value={formData.tipo_usuario} onValueChange={(value) => setFormData({ ...formData, tipo_usuario: value })}>
                    <SelectTrigger className="h-10 rounded-xl">
                      <SelectValue placeholder="Selecione o tipo..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SUPERADMIN">Super Administrador</SelectItem>
                      <SelectItem value="ADMIN">Administrador</SelectItem>
                      <SelectItem value="ADMINISTRADOR_ATS">Administrador ATS</SelectItem>
                      <SelectItem value="DECISOR">Decisor</SelectItem>
                      <SelectItem value="ANALISTA">Analista</SelectItem>
                      <SelectItem value="CONVIDADO">Convidado</SelectItem>
                      <SelectItem value="PROFISSIONAL">Profissional</SelectItem>
                      <SelectItem value="RESPONSAVEL">Responsável</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="form-group">
                  <Label className="block text-sm font-semibold text-slate-700 mb-1.5">Perfil de Acesso</Label>
                  <Select
                    value={formData.perfil_id || '__none__'}
                    onValueChange={(value) => setFormData({ ...formData, perfil_id: value === '__none__' ? '' : value })}
                  >
                    <SelectTrigger className="h-10 rounded-xl">
                      <SelectValue placeholder="Selecione um perfil" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Sem perfil</SelectItem>
                      {perfis.map((perfil) => (
                        <SelectItem key={perfil.id} value={String(perfil.id)}>
                          {perfil.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="form-group">
                <Label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Senha {editingId ? '(deixe em branco para não alterar)' : '*'}
                </Label>
                <Input
                  type="password"
                  value={formData.senha}
                  onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
                  placeholder={editingId ? 'Nova senha (opcional)' : 'Digite uma senha segura'}
                  className="h-10 rounded-xl"
                />
              </div>

              {/* SEÇÃO DE EMPRESAS COM ACESSO DIRETA NA TELA */}
              <div className="rounded-2xl border-2 border-slate-200 bg-slate-50/50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#483434]/10 flex items-center justify-center text-[#483434]">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">Empresas com Acesso</h4>
                      <p className="text-xs text-slate-500">Marque as empresas que este usuário pode acessar:</p>
                    </div>
                  </div>

                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#483434]/10 text-[#483434]">
                    {empresaIdsSelecionadas.length} de {empresasDisponiveis.length} marcada(s)
                  </span>
                </div>

                {empresasDisponiveis.length > 4 && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      placeholder="Filtrar empresas por nome..."
                      value={empresaFiltro}
                      onChange={(e) => setEmpresaFiltro(e.target.value)}
                      className="h-9 pl-9 text-xs rounded-lg bg-white border-slate-200"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-slate-500 text-[11px]">
                    Clique em qualquer empresa para marcar ou desmarcar:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="text-xs font-semibold text-[#483434] hover:underline"
                      onClick={() => {
                        const idsFiltrados = empresasFiltradas.map((e) => Number(e.id))
                        setEmpresaIdsSelecionadas((prev) => Array.from(new Set([...prev, ...idsFiltrados])))
                      }}
                    >
                      Marcar todas
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      className="text-xs font-semibold text-rose-600 hover:underline"
                      onClick={() => setEmpresaIdsSelecionadas([])}
                    >
                      Desmarcar todas
                    </button>
                  </div>
                </div>

                <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                  {loadingAcessosUsuario ? (
                    <div className="p-4 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#483434]" /> Carregando empresas do usuário...
                    </div>
                  ) : empresasFiltradas.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400">
                      Nenhuma empresa encontrada
                    </div>
                  ) : (
                    empresasFiltradas.map((empresa) => {
                      const empresaId = Number(empresa.id)
                      const isChecked = empresaIdsSelecionadas.includes(empresaId)

                      return (
                        <div
                          key={empresa.id}
                          onClick={() => toggleEmpresaSelecionada(empresaId)}
                          className={`flex items-center justify-between p-3 rounded-xl border-2 transition-all cursor-pointer select-none ${
                            isChecked
                              ? 'bg-[#483434]/10 border-[#483434] text-slate-900 shadow-xs'
                              : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                                isChecked
                                  ? 'bg-[#483434] text-white shadow-xs'
                                  : 'border-2 border-slate-400 bg-white hover:border-[#483434]'
                              }`}
                            >
                              {isChecked ? (
                                <CheckSquare className="w-4 h-4" />
                              ) : (
                                <Square className="w-4 h-4 opacity-0" />
                              )}
                            </div>

                            <div>
                              <div className={`text-sm ${isChecked ? 'font-bold text-[#2D3A31]' : 'font-medium text-slate-800'}`}>
                                {empresa.nome}
                              </div>
                              {empresa.nome_fantasia && (
                                <div className="text-xs text-slate-400">{empresa.nome_fantasia}</div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {empresa.tipo && (
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                empresa.tipo === 'MATRIZ' ? 'bg-blue-100 text-blue-800' :
                                empresa.tipo === 'FILIAL' ? 'bg-purple-100 text-purple-800' :
                                'bg-emerald-100 text-emerald-800'
                              }`}>
                                {empresa.tipo}
                              </span>
                            )}
                            {isChecked && (
                              <CheckCircle2 className="w-5 h-5 text-[#483434]" />
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              {/* USUÁRIO ATIVO TOGGLE */}
              <div
                onClick={() => setFormData({ ...formData, ativo: !formData.ativo })}
                className={`flex items-center justify-between p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                  formData.ativo
                    ? 'bg-emerald-50/60 border-emerald-300 text-emerald-950'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                      formData.ativo ? 'bg-emerald-600 text-white' : 'border-2 border-slate-400 bg-white'
                    }`}
                  >
                    {formData.ativo ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 opacity-0" />}
                  </div>
                  <div>
                    <span className="text-sm font-bold">Usuário Ativo</span>
                    <p className="text-xs text-slate-500">
                      {formData.ativo ? 'O usuário pode efetuar login e acessar o sistema.' : 'O usuário está bloqueado de acessar o sistema.'}
                    </p>
                  </div>
                </div>

                <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${formData.ativo ? 'bg-emerald-200/70 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                  {formData.ativo ? 'ATIVO' : 'INATIVO'}
                </span>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={isSubmitting}
                  className="flex-1 h-11 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || loadingAcessosUsuario}
                  className="flex-1 h-11 rounded-xl bg-[#483434] text-white hover:bg-[#483434] font-bold disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-md shadow-[#483434]/20"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {isSubmitting ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Criar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="card-spacing">
        {loading ? (
          <div className="text-center py-12 text-gray-500">Carregando...</div>
        ) : usuarios.length === 0 ? (
          <div className="text-center py-12 text-gray-500">Nenhum usuário encontrado</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table w-full">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Email</th>
                  <th>Tipo</th>
                  <th>Perfil</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((usuario) => (
                  <tr key={usuario.id}>
                    <td className="font-medium text-gray-900">{getNomeExibicao(usuario)}</td>
                    <td className="text-gray-600">{usuario.email}</td>
                    <td>
                      <span className={`px-2 py-1 text-xs font-medium rounded ${getTipoUsuarioBadge(usuario.tipo_usuario)}`}>
                        {TIPO_LABELS[usuario.tipo_usuario] || usuario.tipo_usuario}
                      </span>
                    </td>
                    <td className="text-gray-600">
                      {usuario.perfil_nome || 'Sem perfil'}
                    </td>
                    <td>
                      <span className={`px-2 py-1 text-xs font-medium rounded ${usuario.ativo ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                        {usuario.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEdit(usuario)}
                          className="p-2 text-[#483434] hover:bg-green-50 rounded transition-colors"
                          title="Editar"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(usuario.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                          title="Deletar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
