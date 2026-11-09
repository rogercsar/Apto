import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Plus, Search, Mail, Phone, Briefcase, Users, Calendar, ChevronRight, X, ChevronDown, FileSpreadsheet, FileText, Clock, MapPin
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresa } from '@/contexts/EmpresaContext'
import ImportarCandidatosModal from "./ImportarCandidatosModal"

const ESTADOS_BRASIL = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
]

const STATUS_LABELS = {
  INSCRITO: 'Inscrito',
  TRIAGEM: 'Triagem',
  ENTREVISTA_RH: 'Entrevista RH',
  ENTREVISTA_GESTOR: 'Entrevista Gestor',
  TESTE_TECNICO: 'Teste Técnico',
  DINAMICA_GRUPO: 'Dinâmica',
  ENTREVISTA_FINAL: 'Ent. Final',
  PROPOSTA: 'Proposta',
  APROVADO: 'Aprovado',
  REPROVADO: 'Reprovado',
  DESISTENTE: 'Desistente',
  CONTRATADO: 'Contratado',
  BANCO_TALENTOS: 'Banco Talentos',
  EM_ANALISE: 'Em Análise',
  ADMISSAO: 'Admissão',
}

const STATUS_COLORS = {
  INSCRITO: 'bg-blue-100 text-blue-800',
  TRIAGEM: 'bg-indigo-100 text-indigo-800',
  ENTREVISTA_RH: 'bg-purple-100 text-purple-800',
  ENTREVISTA_GESTOR: 'bg-violet-100 text-violet-800',
  TESTE_TECNICO: 'bg-amber-100 text-amber-800',
  DINAMICA_GRUPO: 'bg-orange-100 text-orange-800',
  ENTREVISTA_FINAL: 'bg-pink-100 text-pink-800',
  PROPOSTA: 'bg-cyan-100 text-cyan-800',
  APROVADO: 'bg-green-100 text-green-800',
  REPROVADO: 'bg-red-100 text-red-800',
  DESISTENTE: 'bg-gray-100 text-gray-700',
  CONTRATADO: 'bg-emerald-100 text-emerald-800',
  EM_ANALISE: 'bg-yellow-100 text-yellow-800',
  ADMISSAO: 'bg-teal-100 text-teal-800',
}

const AVATAR_COLORS = [
  'bg-[#483434]', 'bg-[#3A2828]', 'bg-[#6B4F4F]',
  'bg-indigo-600', 'bg-violet-600', 'bg-teal-700',
]

function getAvatarColor(nome = '') {
  const idx = nome.charCodeAt(0) % AVATAR_COLORS.length
  return AVATAR_COLORS[idx]
}

function getInitials(nome = '') {
  const parts = nome.trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  return nome.slice(0, 2).toUpperCase()
}

function normalizeEnumValue(value = '') {
  return String(value || '').split('.').pop().trim().toUpperCase()
}

function formatEnumLabel(value = '') {
  const normalized = normalizeEnumValue(value)
  if (!normalized) return ''
  return normalized
    .toLowerCase()
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ')
}

export default function Candidatos() {
  const { hasPermission } = useAuth()
  const { empresaSelecionada } = useEmpresa()
  const [searchParams] = useSearchParams()
  const vagaIdFilter = searchParams.get('vaga_id') || ''
  const canCreateCandidato = hasPermission('candidatos.criar') || hasPermission('candidatos.editar')

  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)

  // Filtros avançados
  const [emailFilter, setEmailFilter] = useState('')
  const [estadoCivilFilter, setEstadoCivilFilter] = useState('')
  const [cpfFilter, setCpfFilter] = useState('')
  const [dataNascimentoFilter, setDataNascimentoFilter] = useState('')
  const [telefoneFilter, setTelefoneFilter] = useState('')
  const [tagFilter, setTagFilter] = useState('all')
  const [estadoFilter, setEstadoFilter] = useState('all')
  const [cidadeFilter, setCidadeFilter] = useState('')
  const [cidadeInput, setCidadeInput] = useState('')
  const [regiaoFilter, setRegiaoFilter] = useState('')
  const [regiaoInput, setRegiaoInput] = useState('')
  const [tagsDisponiveis, setTagsDisponiveis] = useState([])

  const [candidatos, setCandidatos] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)
  const debounceRef = useRef(null)
  const debounceCidadeRef = useRef(null)
  const debounceRegiaoRef = useRef(null)

  useEffect(() => {
    loadCandidatos()
  }, [search, statusFilter, emailFilter, estadoCivilFilter, cpfFilter, dataNascimentoFilter, telefoneFilter, tagFilter, estadoFilter, cidadeFilter, regiaoFilter, vagaIdFilter, empresaSelecionada?.id, page, perPage])

  useEffect(() => {
    loadTags()
  }, [empresaSelecionada?.id])

  const loadTags = async () => {
    try {
      const filtros = {}
      if (empresaSelecionada?.id) filtros.empresa_id = empresaSelecionada.id
      const data = await api.getTags(filtros)
      const lista = Array.isArray(data) ? data : data?.tags || []
      setTagsDisponiveis(lista)
    } catch (err) {
      console.error('Erro ao carregar tags:', err)
      setTagsDisponiveis([])
    }
  }

  const loadCandidatos = async () => {
    try {
      setLoading(true)
      const filtros = {}
      if (statusFilter !== 'all') filtros.status = statusFilter
      if (vagaIdFilter) filtros.vaga_id = vagaIdFilter
      if (empresaSelecionada?.id) filtros.empresa_id = empresaSelecionada.id
      if (search?.trim()) filtros.nome = search.trim()
      if (emailFilter?.trim()) filtros.email = emailFilter.trim()
      if (estadoCivilFilter?.trim()) filtros.estado_civil = estadoCivilFilter.trim()
      if (cpfFilter?.trim()) filtros.cpf = cpfFilter.trim()
      if (dataNascimentoFilter?.trim()) filtros.data_nascimento = dataNascimentoFilter.trim()
      if (telefoneFilter?.trim()) filtros.telefone = telefoneFilter.trim()
      if (tagFilter !== 'all') filtros.tag_ids = tagFilter
      if (estadoFilter !== 'all') filtros.estado = estadoFilter
      if (cidadeFilter?.trim()) filtros.cidade = cidadeFilter.trim()
      if (regiaoFilter?.trim()) filtros.regiao = regiaoFilter.trim()
      // Paginação
      if (page) filtros.page = page
      if (perPage) filtros.per_page = perPage
      const data = await api.getCandidatos(filtros)
      const lista = Array.isArray(data) ? data : data?.candidatos || data?.items || []
      setCandidatos(lista)
      setTotal(data?.total ?? data?.total_count ?? lista.length)
    } catch (err) {
      console.error('Erro ao carregar candidatos:', err)
      setCandidatos([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }

  const handleSearchChange = useCallback((value) => {
    setSearchInput(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setSearch(value)
      setPage(1)
    }, 400)
  }, [])

  const handleCidadeChange = useCallback((value) => {
    setCidadeInput(value)
    if (debounceCidadeRef.current) clearTimeout(debounceCidadeRef.current)
    debounceCidadeRef.current = setTimeout(() => {
      setCidadeFilter(value)
      setPage(1)
    }, 400)
  }, [])

  const handleRegiaoChange = useCallback((value) => {
    setRegiaoInput(value)
    if (debounceRegiaoRef.current) clearTimeout(debounceRegiaoRef.current)
    debounceRegiaoRef.current = setTimeout(() => {
      setRegiaoFilter(value)
      setPage(1)
    }, 400)
  }, [])

  const clearSearch = () => {
    setSearchInput('')
    setSearch('')
  }

  const clearAllFilters = () => {
    setSearchInput('')
    setSearch('')
    setStatusFilter('all')
    setEmailFilter('')
    setEstadoCivilFilter('')
    setCpfFilter('')
    setDataNascimentoFilter('')
    setTelefoneFilter('')
    setTagFilter('all')
    setEstadoFilter('all')
    setCidadeInput('')
    setCidadeFilter('')
    setRegiaoInput('')
    setRegiaoFilter('')
    setPage(1)
    setShowAdvancedFilters(false)
  }

  const hasActiveFilters = search || statusFilter !== 'all' || emailFilter || estadoCivilFilter || cpfFilter || dataNascimentoFilter || telefoneFilter || tagFilter !== 'all' || estadoFilter !== 'all' || Boolean(cidadeFilter) || Boolean(regiaoFilter)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Candidatos</h1>
          <p className="text-muted-foreground mt-1">
            {vagaIdFilter ? 'Candidatos da vaga selecionada' : 'Gerencie todos os candidatos do processo seletivo'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          {canCreateCandidato && (
            <Button variant="outline" className="gap-2" onClick={() => setIsImportModalOpen(true)}>
              <FileSpreadsheet className="w-4 h-4" />
              Importar
            </Button>
          )}
          {canCreateCandidato ? (
            <Button asChild className="gap-2 w-full sm:w-auto">
              <Link to="/ats/candidatos/novo">
                <Plus className="w-4 h-4" />
                Adicionar Candidato
              </Link>
            </Button>
          ) : (
            <Button className="gap-2 w-full sm:w-auto" disabled>
              <Plus className="w-4 h-4" />
              Adicionar Candidato
            </Button>
          )}
        </div>
      </div>

      <ImportarCandidatosModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        vagaId={vagaIdFilter}
        onImportSuccess={() => loadCandidatos()}
      />

      {/* Filtros */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nome..."
                  className="pl-10 pr-9"
                  value={searchInput}
                  onChange={e => handleSearchChange(e.target.value)}
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[190px]">
                  <SelectValue placeholder="Etapa / Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as etapas / status</SelectItem>
                  {Object.entries(STATUS_LABELS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                className="gap-2"
              >
                <ChevronDown className={`w-4 h-4 transition-transform ${showAdvancedFilters ? 'rotate-180' : ''}`} />
                Filtros Avançados
              </Button>
            </div>

            {/* Filtros Avançados */}
            {showAdvancedFilters && (
              <div className="pt-4 border-t grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Estado (UF)</label>
                  <Select value={estadoFilter} onValueChange={(val) => { setEstadoFilter(val); setPage(1); }}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Todos os Estados" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos os Estados</SelectItem>
                      {ESTADOS_BRASIL.map(uf => (
                        <SelectItem key={uf} value={uf}>{uf}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Cidade</label>
                  <Input
                    placeholder="Digite a cidade..."
                    value={cidadeInput}
                    onChange={e => handleCidadeChange(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Região / Bairro / Endereço</label>
                  <Input
                    placeholder="Bairro, região, endereço..."
                    value={regiaoInput}
                    onChange={e => handleRegiaoChange(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground">E-mail</label>
                  <Input
                    placeholder="Digite o e-mail..."
                    value={emailFilter}
                    onChange={e => setEmailFilter(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">CPF</label>
                  <Input
                    placeholder="Digite o CPF..."
                    value={cpfFilter}
                    onChange={e => setCpfFilter(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Celular</label>
                  <Input
                    placeholder="Digite o celular..."
                    value={telefoneFilter}
                    onChange={e => setTelefoneFilter(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Estado Civil</label>
                  <Select value={estadoCivilFilter || 'all'} onValueChange={v => setEstadoCivilFilter(v === 'all' ? '' : v)}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      <SelectItem value="solteiro">Solteiro(a)</SelectItem>
                      <SelectItem value="casado">Casado(a)</SelectItem>
                      <SelectItem value="divorciado">Divorciado(a)</SelectItem>
                      <SelectItem value="viuvo">Viúvo(a)</SelectItem>
                      <SelectItem value="uniao_estavel">União Estável</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Data de Nascimento</label>
                  <Input
                    type="date"
                    value={dataNascimentoFilter}
                    onChange={e => setDataNascimentoFilter(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Tag</label>
                  <Select value={tagFilter} onValueChange={setTagFilter}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Todas as tags" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas as tags</SelectItem>
                      {tagsDisponiveis.map((tag) => (
                        <SelectItem key={tag.id} value={String(tag.id)}>{tag.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={clearAllFilters}
                    className="w-full"
                  >
                    Limpar Filtros
                  </Button>
                </div>
              </div>
            )}

            {hasActiveFilters && !loading && (
              <p className="mt-2 text-xs text-muted-foreground">
                {total} candidato{total !== 1 ? 's' : ''} encontrado{total !== 1 ? 's' : ''}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Lista */}
      {loading ? (
        <div className="grid gap-4">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : candidatos.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Users className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">Nenhum candidato encontrado</p>
            {canCreateCandidato && !search && statusFilter === 'all' && (
              <Link to="/ats/candidatos/novo">
                <Button className="mt-4 gap-2" size="sm">
                  <Plus className="w-4 h-4" />
                  Criar primeiro candidato
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {candidatos.map(c => (
              <Link key={c.id} to={`/ats/candidatos/${c.id}`}>
                <Card className="hover:shadow-lg transition-shadow cursor-pointer group h-full flex flex-col">
                  <CardContent className="pt-4 pb-4 flex flex-col h-full">
                    <div className="flex flex-col items-center gap-2 mb-3">
                      {/* Avatar */}
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-sm ${getAvatarColor(c.nome)}`}>
                        {getInitials(c.nome)}
                      </div>

                      {/* Nome */}
                      <h3 className="text-sm font-semibold text-center line-clamp-2">{c.nome}</h3>
                    </div>

                    {/* Status / Etapa badge */}
                    <div className="mb-3">
                      {(() => {
                        const statusKey = normalizeEnumValue(c.status)
                        const etapaNome = c.etapa_atual || c.etapa_atual_nome
                        const statusLabel = etapaNome || STATUS_LABELS[statusKey] || formatEnumLabel(statusKey)
                        return (
                          <Badge className={`${STATUS_COLORS[statusKey] || 'bg-blue-100 text-blue-800'} text-xs w-full justify-center truncate`} title={statusLabel}>
                            {statusLabel || 'Inscrito'}
                          </Badge>
                        )
                      })()}
                    </div>

                    {/* Informações compactas */}
                    <div className="flex-1 text-xs text-muted-foreground space-y-1 mb-3">
                      {(c.cidade || c.estado) && (
                        <div className="flex items-center gap-1 text-foreground/80 font-medium">
                          <MapPin className="w-3 h-3 shrink-0 text-primary" />
                          <span className="truncate">{[c.cidade, c.estado].filter(Boolean).join(' - ')}</span>
                        </div>
                      )}
                      {c.email && (
                        <div className="flex items-start gap-1">
                          <Mail className="w-3 h-3 shrink-0 mt-0.5" />
                          <span className="truncate">{c.email}</span>
                        </div>
                      )}
                      {c.telefone && (
                        <div className="flex items-center gap-1">
                          <Phone className="w-3 h-3 shrink-0" />
                          <span className="truncate">{c.telefone}</span>
                        </div>
                      )}
                      {c.vaga_titulo && (
                        <div className="flex items-start gap-1">
                          <Briefcase className="w-3 h-3 shrink-0 mt-0.5" />
                          <span className="truncate">{c.vaga_titulo}</span>
                        </div>
                      )}
                      {c.cnh && (
                        <div className="flex items-center gap-1">
                          <FileText className="w-3 h-3 shrink-0" />
                          <span className="truncate">CNH: {c.cnh}</span>
                        </div>
                      )}
                      {c.disponibilidade_inicio && (
                        <div className="flex items-center gap-1">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span className="truncate">Disp: {c.disponibilidade_inicio}</span>
                        </div>
                      )}
                    </div>

                    {/* Footer com data */}
                    {c.data_candidatura && (
                      <div className="text-xs text-muted-foreground flex items-center gap-1 pt-2 border-t">
                        <Calendar className="w-3 h-3 shrink-0" />
                        {new Date(c.data_candidatura).toLocaleDateString('pt-BR')}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>

          {/* Paginação simples */}
          <div className="flex items-center justify-between mt-4">
            <div className="text-sm text-muted-foreground">
              {total} candidato{total !== 1 ? 's' : ''}
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}>
                Anterior
              </Button>
              <div className="text-sm">Página {page} {perPage ? `- ${perPage} por página` : ''}</div>
              <Button size="sm" variant="outline" onClick={() => setPage(p => p + 1)} disabled={page * perPage >= total}>
                Próximo
              </Button>
              <Select value={String(perPage)} onValueChange={v => { setPerPage(Number(v)); setPage(1); }}>
                <SelectTrigger className="w-[80px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
