import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Search, ChevronDown, X } from 'lucide-react'
import api from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { ScrollArea } from '@/components/ui/scroll-area'

const CANDIDATO_STATUS_LABELS = {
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

export default function VincularCandidatosModal({
  isOpen,
  onClose,
  vagaId,
  empresaId,
  candidatosJaVinculados = [],
  onVinculados
}) {
  const { toast } = useToast()
  
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [emailFilter, setEmailFilter] = useState('')
  const [estadoCivilFilter, setEstadoCivilFilter] = useState('')
  const [cpfFilter, setCpfFilter] = useState('')
  const [dataNascimentoFilter, setDataNascimentoFilter] = useState('')
  const [telefoneFilter, setTelefoneFilter] = useState('')
  const [tagFilter, setTagFilter] = useState('all')
  const [tagsDisponiveis, setTagsDisponiveis] = useState([])
  const [candidatos, setCandidatos] = useState([])
  const [candidatosTotal, setCandidatosTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)
  const [selecionados, setSelecionados] = useState([])
  const debounceRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    loadTagsDisponiveis()
  }, [isOpen, empresaId])

  useEffect(() => {
    if (!isOpen) return
    buscarCandidatos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isOpen, search, statusFilter, emailFilter, estadoCivilFilter, 
    cpfFilter, dataNascimentoFilter, telefoneFilter, tagFilter, 
    page, perPage, empresaId
  ])

  useEffect(() => {
    if (!isOpen) return
    setPage(1)
  }, [
    search, statusFilter, emailFilter, estadoCivilFilter, 
    cpfFilter, dataNascimentoFilter, telefoneFilter, tagFilter, empresaId
  ])

  const loadTagsDisponiveis = async () => {
    try {
      const filtros = {}
      if (empresaId) filtros.empresa_id = empresaId
      const data = await api.getTags(filtros)
      setTagsDisponiveis(Array.isArray(data) ? data : data?.tags || [])
    } catch {
      setTagsDisponiveis([])
    }
  }

  const buscarCandidatos = async () => {
    try {
      setLoading(true)
      const filtros = { page, per_page: perPage }
      if (empresaId) filtros.empresa_id = empresaId
      if (statusFilter !== 'all') filtros.status = statusFilter
      if (search.trim()) filtros.nome = search.trim()
      if (emailFilter.trim()) filtros.email = emailFilter.trim()
      if (estadoCivilFilter.trim()) filtros.estado_civil = estadoCivilFilter.trim()
      if (cpfFilter.trim()) filtros.cpf = cpfFilter.trim()
      if (dataNascimentoFilter.trim()) filtros.data_nascimento = dataNascimentoFilter.trim()
      if (telefoneFilter.trim()) filtros.telefone = telefoneFilter.trim()
      if (tagFilter !== 'all') filtros.tag_ids = tagFilter

      const data = await api.getCandidatos(filtros)
      const lista = Array.isArray(data) ? data : data?.candidatos || []
      setCandidatosTotal(Array.isArray(data) ? (data?.length || 0) : (data?.total ?? 0))
      
      const idsJaNaVaga = new Set(candidatosJaVinculados.map((c) => Number(c.id)))
      const candidatosEncontrados = lista
        .filter((c) => !idsJaNaVaga.has(Number(c.id)))
        .map((c) => ({
          ...c,
          candidato_id: c.id,
          score_match: c.score_match ?? 0,
        }))

      setCandidatos(candidatosEncontrados)
      setSelecionados((prev) => prev.filter((cid) => candidatosEncontrados.some((c) => c.candidato_id === cid)))
    } catch (err) {
      setCandidatos([])
      toast({
        title: 'Erro ao buscar candidatos',
        description: err?.message || 'Não foi possível carregar candidatos para vinculação.',
        variant: 'destructive',
      })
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

  const clearSearch = () => {
    setSearchInput('')
    setSearch('')
    setPage(1)
  }

  const limparFiltros = () => {
    setSearchInput('')
    setSearch('')
    setStatusFilter('all')
    setEmailFilter('')
    setEstadoCivilFilter('')
    setCpfFilter('')
    setDataNascimentoFilter('')
    setTelefoneFilter('')
    setTagFilter('all')
    setShowAdvancedFilters(false)
    setPage(1)
  }

  const alternarSelecionado = (candidatoId, checked) => {
    setSelecionados((prev) => {
      if (checked) {
        if (prev.includes(candidatoId)) return prev
        return [...prev, candidatoId]
      }
      return prev.filter((idCand) => idCand !== candidatoId)
    })
  }

  const handleVincular = async () => {
    if (!selecionados.length) {
      toast({
        title: 'Selecione candidatos',
        description: 'Marque ao menos um candidato para vincular na vaga.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSaving(true)
      const resposta = await api.vincularCandidatosVaga(vagaId, selecionados)
      const quantidade = resposta?.quantidade_vinculada ?? selecionados.length
      toast({
        title: 'Candidatos vinculados',
        description: `${quantidade} candidato(s) adicionados na vaga e posicionados na 1ª etapa do Kanban.`,
      })
      setSelecionados([])
      onVinculados()
      onClose()
    } catch (err) {
      toast({
        title: 'Erro ao vincular candidatos',
        description: err?.message || 'Não foi possível vincular os candidatos selecionados.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[96vw] max-w-4xl p-4 sm:p-6 h-[90vh] md:h-[85vh] flex flex-col gap-0 overflow-hidden">
        <DialogHeader className="pb-4 shrink-0">
          <DialogTitle>Adicionar candidatos na vaga</DialogTitle>
        </DialogHeader>

        <div className="flex-1 flex flex-col min-h-0 gap-4">
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 shrink-0">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome..."
                className="pl-9 pr-9"
                value={searchInput}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[190px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os status</SelectItem>
                {Object.entries(CANDIDATO_STATUS_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className="gap-2 w-full sm:w-auto"
            >
              <ChevronDown className={`w-4 h-4 transition-transform ${showAdvancedFilters ? 'rotate-180' : ''}`} />
              Filtros Avançados
            </Button>
          </div>

          {showAdvancedFilters && (
            <div className="shrink-0 p-3 bg-muted/20 border rounded-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-y-auto max-h-[30vh]">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">E-mail</label>
                <Input
                  placeholder="Digite o e-mail..."
                  value={emailFilter}
                  onChange={(e) => setEmailFilter(e.target.value)}
                  className="mt-1 h-8 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">CPF</label>
                <Input
                  placeholder="Digite o CPF..."
                  value={cpfFilter}
                  onChange={(e) => setCpfFilter(e.target.value)}
                  className="mt-1 h-8 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Celular</label>
                <Input
                  placeholder="Digite o celular..."
                  value={telefoneFilter}
                  onChange={(e) => setTelefoneFilter(e.target.value)}
                  className="mt-1 h-8 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Estado Civil</label>
                <Select value={estadoCivilFilter || 'all'} onValueChange={(v) => setEstadoCivilFilter(v === 'all' ? '' : v)}>
                  <SelectTrigger className="mt-1 h-8 text-sm">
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
                  onChange={(e) => setDataNascimentoFilter(e.target.value)}
                  className="mt-1 h-8 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Tag</label>
                <Select value={tagFilter} onValueChange={setTagFilter}>
                  <SelectTrigger className="mt-1 h-8 text-sm">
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
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={limparFiltros}
                  className="text-muted-foreground"
                >
                  Limpar Filtros
                </Button>
              </div>
            </div>
          )}

          {(search || statusFilter !== 'all' || emailFilter || estadoCivilFilter || cpfFilter || dataNascimentoFilter || telefoneFilter || tagFilter !== 'all') && !loading && (
            <p className="text-xs text-muted-foreground shrink-0">
              {candidatosTotal} candidato{candidatosTotal !== 1 ? 's' : ''} encontrado{candidatosTotal !== 1 ? 's' : ''}
            </p>
          )}

          <div className="border rounded-md flex-1 min-h-0 relative bg-background">
            <ScrollArea className="h-full w-full">
              {loading ? (
                <div className="p-4 text-sm text-center text-muted-foreground mt-10">Buscando candidatos...</div>
              ) : candidatos.length === 0 ? (
                <div className="p-4 text-sm text-center text-muted-foreground mt-10">Nenhum candidato encontrado com os filtros atuais.</div>
              ) : (
                <div className="divide-y">
                  {candidatos.map((cand) => (
                    <label key={cand.candidato_id} className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/50 transition-colors">
                      <Checkbox
                        checked={selecionados.includes(cand.candidato_id)}
                        onCheckedChange={(checked) => alternarSelecionado(cand.candidato_id, Boolean(checked))}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium leading-none mb-1">{cand.nome}</p>
                        <p className="text-xs text-muted-foreground truncate">{cand.email || '-'}</p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>

          {!loading && candidatos.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-muted-foreground text-center sm:text-left">
                Exibindo {Math.min((page - 1) * perPage + 1, candidatosTotal)} - {Math.min(page * perPage, candidatosTotal)} de {candidatosTotal}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="h-8"
                >
                  Anterior
                </Button>
                <div className="text-xs px-2 whitespace-nowrap">
                  Pág {page} de {Math.max(1, Math.ceil(candidatosTotal / perPage))}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page * perPage >= candidatosTotal}
                  className="h-8"
                >
                  Próximo
                </Button>
                <Select value={String(perPage)} onValueChange={(v) => { setPerPage(Number(v)); setPage(1); }}>
                  <SelectTrigger className="w-[70px] h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>
        
        <div className="pt-4 mt-2 border-t flex flex-col-reverse sm:flex-row items-center justify-between gap-3 shrink-0 bg-background">
          <p className="text-xs text-muted-foreground text-center sm:text-left w-full sm:w-auto">
            {selecionados.length} selecionado(s)
          </p>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button variant="outline" className="flex-1 sm:flex-none" onClick={onClose}>Cancelar</Button>
            <Button className="flex-1 sm:flex-none" onClick={handleVincular} disabled={saving || selecionados.length === 0}>
              {saving ? 'Vinculando...' : 'Vincular'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
