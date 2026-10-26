import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  ArrowLeft, Users, MapPin, DollarSign, Calendar, Briefcase, Building2,
  Eye, Edit, Clock, Gift, Award, Languages, Tag, Columns3, Copy, Search, ChevronDown, Loader2, Trash2, Link2, Check
} from 'lucide-react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { useEmpresa } from '@/contexts/EmpresaContext'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { X } from 'lucide-react'
import VincularCandidatosModal from './VincularCandidatosModal'

const STATUS_LABELS = {
  EM_ANDAMENTO: 'Em Andamento',
  PAUSADA: 'Pausada',
  CONCLUIDA: 'Concluída',
  CANCELADA: 'Cancelada',
}

const STATUS_COLORS = {
  EM_ANDAMENTO: 'bg-green-100 text-green-800',
  PAUSADA: 'bg-yellow-100 text-yellow-800',
  CONCLUIDA: 'bg-gray-100 text-gray-800',
  CANCELADA: 'bg-red-100 text-red-800',
}

const REGIME_LABELS = {
  PRESENCIAL: 'Presencial',
  HIBRIDO: 'Híbrido',
  HOME_OFFICE: 'Home Office',
}

function parseMatchResponse(data) {
  if (Array.isArray(data)) return data
  return data?.candidatos || []
}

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

export default function VagaDetalhes() {
  const { hasPermission } = useAuth()
  const { id } = useParams()
  const { empresaSelecionada } = useEmpresa()
  const navigate = useNavigate()
  const { toast } = useToast()
  const canEditVaga = hasPermission('vagas.editar')
  const canVisualizarCandidatos = hasPermission('candidatos.visualizar')
  const [vaga, setVaga] = useState(null)
  const [candidatos, setCandidatos] = useState([])
  const [candidatosTotal, setCandidatosTotal] = useState(0)
  const [candidatosPage, setCandidatosPage] = useState(1)
  const [candidatosPerPage, setCandidatosPerPage] = useState(10)
  const [loading, setLoading] = useState(true)
  const [loadingCandidatos, setLoadingCandidatos] = useState(false)
  const [duplicando, setDuplicando] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const canDeleteVaga = hasPermission('vagas.excluir')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteStep, setDeleteStep] = useState(1)
  const [confirmChecked, setConfirmChecked] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deletando, setDeletando] = useState(false)
  const [copied, setCopied] = useState(false)

  const loadVaga = async () => {
    try {
      setLoading(true)
      const queryParams = {}
      if (empresaSelecionada?.id) {
        queryParams.empresa_id = empresaSelecionada.id
      }
      const filtros = {
        page: candidatosPage,
        per_page: candidatosPerPage,
      }

      const [vagaData, candData] = await Promise.all([
        api.getVaga(id, queryParams),
        api.getCandidatosVaga(id, filtros).catch(() => ({ candidatos: [], total: 0 }))
      ])
      setVaga(vagaData)
      setCandidatos(Array.isArray(candData) ? candData : candData?.candidatos || [])
      setCandidatosTotal(Array.isArray(candData) ? (candData?.length || 0) : (candData?.total ?? 0))
    } catch (err) {
      console.error('Erro ao carregar dados da vaga:', err)
      setVaga(null)
    } finally {
      setLoading(false)
    }
  }

  const loadCandidatos = async () => {
    try {
      setLoadingCandidatos(true)
      const filtros = {
        page: candidatosPage,
        per_page: candidatosPerPage,
      }
      const candData = await api.getCandidatosVaga(id, filtros)
      setCandidatos(Array.isArray(candData) ? candData : candData?.candidatos || [])
      setCandidatosTotal(Array.isArray(candData) ? (candData?.length || 0) : (candData?.total ?? 0))
    } catch (err) {
      console.error('Erro ao carregar candidatos:', err)
    } finally {
      setLoadingCandidatos(false)
    }
  }

  // Carrega a vaga completa no carregamento inicial ou quando muda a vaga / empresa
  useEffect(() => {
    loadVaga()
  }, [id, empresaSelecionada?.id])

  // Recarrega apenas a lista de candidatos quando a paginação muda (sem recarregar a vaga toda)
  const isMounted = useRef(false)
  useEffect(() => {
    if (isMounted.current) {
      loadCandidatos()
    } else {
      isMounted.current = true
    }
  }, [candidatosPage, candidatosPerPage])

  const handleDuplicar = async () => {
    try {
      setDuplicando(true)
      const resposta = await api.duplicarVaga(id)
      
      toast({
        title: 'Sucesso',
        description: 'Vaga duplicada! Redirecionando para a nova vaga...'
      })

      // Redirecionar para a nova vaga para edição
      setTimeout(() => {
        navigate(`/ats/vagas/${resposta.nova_vaga.id}/editar`)
      }, 1000)
    } catch (err) {
      toast({
        title: 'Erro ao duplicar',
        description: err?.message || 'Não foi possível duplicar a vaga',
        variant: 'destructive'
      })
    } finally {
      setDuplicando(false)
    }
  }

  const abrirPicker = async () => {
    setPickerOpen(true)
  }

  const handleConfirmDelete = async () => {
    try {
      setDeletando(true)
      const queryParams = {}
      if (empresaSelecionada?.id) {
        queryParams.empresa_id = empresaSelecionada.id
      }
      await api.deleteVaga(id, queryParams)
      toast({
        title: 'Sucesso',
        description: 'Vaga excluída com sucesso!'
      })
      setDeleteOpen(false)
      navigate('/ats/vagas')
    } catch (err) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível excluir a vaga.',
        variant: 'destructive'
      })
    } finally {
      setDeletando(false)
    }
  }

  const handleCopyLink = () => {
    const link = `${window.location.origin}/vagas/${id}`
    navigator.clipboard.writeText(link)
    setCopied(true)
    toast({
      title: 'Link copiado!',
      description: 'O link de candidatura foi copiado para a área de transferência.'
    })
    setTimeout(() => setCopied(false), 2000)
  }

  const formatSalario = () => {
    if (!vaga) return null
    if (vaga.salario_minimo && vaga.salario_maximo) {
      return `R$ ${Number(vaga.salario_minimo).toLocaleString('pt-BR')} - R$ ${Number(vaga.salario_maximo).toLocaleString('pt-BR')}`
    }
    if (vaga.salario_minimo) return `R$ ${Number(vaga.salario_minimo).toLocaleString('pt-BR')}`
    if (vaga.salario_maximo) return `Até R$ ${Number(vaga.salario_maximo).toLocaleString('pt-BR')}`
    return 'Não informado'
  }

  const formatLocalidade = () => {
    if (!vaga) return null
    if (vaga.cidade && vaga.estado) return `${vaga.cidade}, ${vaga.estado}`
    if (vaga.cidade) return vaga.cidade
    if (vaga.estado) return vaga.estado
    if (vaga.endereco) return vaga.endereco
    return null
  }

  if (loading) {
    return (
      <div className="relative min-h-[400px] w-full flex items-center justify-center">
        <div className="absolute inset-0 space-y-6 pointer-events-none opacity-40">
          <Skeleton className="h-10 w-96" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Skeleton className="h-48" />
              <Skeleton className="h-48" />
            </div>
            <Skeleton className="h-96" />
          </div>
        </div>
        <div className="z-10 flex flex-col items-center gap-2">
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground animate-pulse">Carregando detalhes da vaga...</span>
        </div>
      </div>
    )
  }

  if (!vaga) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Vaga não encontrada</p>
        <Link to="/ats/vagas"><Button className="mt-4">Voltar às Vagas</Button></Link>
      </div>
    )
  }

  const parseBeneficios = () => {
    if (!vaga.beneficios) return []
    if (Array.isArray(vaga.beneficios)) return vaga.beneficios
    // Fallback for string
    try { return JSON.parse(vaga.beneficios) } catch (e) { return [] }
  }
  const parseJson = (val) => {
    if (!val) return []
    if (Array.isArray(val)) return val
    try { return JSON.parse(val) } catch (e) { return [] }
  }

  const parseTags = () => {
    if (!vaga.tags && !vaga.tag_ids) return []
    // If backend returns full tag objects
    if (Array.isArray(vaga.tags)) return vaga.tags
    // If backend returns tag_ids only, normalize for UI.
    if (Array.isArray(vaga.tag_ids)) {
      return vaga.tag_ids.map((item) => {
        if (typeof item === 'object') return item
        return { id: item, nome: `Tag #${item}`, descricao: '' }
      })
    }
    return []
  }

  const beneficios = parseBeneficios()
  const idiomas = parseJson(vaga.idiomas)
  const softSkills = parseJson(vaga.soft_skills)
  const tags = parseTags()
  const getEtapas = () => {
    if (Array.isArray(vaga.etapas_processo) && vaga.etapas_processo.length > 0) return vaga.etapas_processo
    if (vaga.fluxo_etapas && Array.isArray(vaga.fluxo_etapas.etapas) && vaga.fluxo_etapas.etapas.length > 0) return vaga.fluxo_etapas.etapas
    if (Array.isArray(vaga.etapas) && vaga.etapas.length > 0) return vaga.etapas
    return []
  }
  const etapas = getEtapas().sort((a, b) => (a.ordem || 0) - (b.ordem || 0))
  const localidade = formatLocalidade()

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center gap-3 md:gap-4">
        <Link to="/ats/vagas">
          <Button variant="ghost" size="sm" className="w-full md:w-auto">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Voltar
          </Button>
        </Link>
        <div className="flex-1 w-full">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <h1 className="text-xl md:text-2xl lg:text-3xl font-bold">{vaga.titulo}</h1>
            <Badge className={STATUS_COLORS[vaga.status] || 'bg-blue-100 text-blue-800'}>
              {STATUS_LABELS[vaga.status] || vaga.status}
            </Badge>
          </div>
          <p className="text-xs md:text-sm text-muted-foreground">{vaga.codigo || `VAG-${vaga.id}`}</p>
        </div>
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          <Button variant="outline" size="sm" className="gap-1 flex-1 sm:flex-none min-w-fit" onClick={() => navigate(`/ats/vagas/${id}/kanban`)}>
            <Columns3 className="w-4 h-4" />
            <span className="hidden sm:inline">Kanban</span>
          </Button>
          {canEditVaga && (
            <Button variant="outline" size="sm" className="gap-1 flex-1 sm:flex-none min-w-fit" onClick={abrirPicker}>
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline">Adicionar Candidatos</span>
              <span className="sm:hidden">Adicionar</span>
            </Button>
          )}
          {canEditVaga && (
            <Button variant="outline" size="sm" className="gap-1 flex-1 sm:flex-none min-w-fit" onClick={handleDuplicar} disabled={duplicando}>
              <Copy className="w-4 h-4" />
              <span className="hidden sm:inline">{duplicando ? 'Duplicando...' : 'Duplicar'}</span>
            </Button>
          )}
          {canEditVaga && (
            <Button variant="outline" size="sm" className="gap-1 flex-1 sm:flex-none min-w-fit" onClick={() => navigate(`/ats/vagas/${id}/editar`)}>
              <Edit className="w-4 h-4" />
              <span className="hidden sm:inline">Editar</span>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-lg md:text-xl">Descrição da Vaga</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">{vaga.descricao || 'Sem descrição'}</p>
              {vaga.responsabilidades && (
                <React.Fragment>
                  <div>
                    <h4 className="font-semibold mb-2 text-sm md:text-base">Responsabilidades</h4>
                    <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">{vaga.responsabilidades}</p>
                  </div>
                </React.Fragment>
              )}
              {vaga.requisitos && (
                <React.Fragment>
                  <div>
                    <h4 className="font-semibold mb-2 text-sm md:text-base">Requisitos</h4>
                    <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">{vaga.requisitos}</p>
                  </div>
                </React.Fragment>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg md:text-xl">Funil de Recrutamento</CardTitle>
            </CardHeader>
            <CardContent>
              {etapas && etapas.length > 0 ? (
                <div className="space-y-2 sm:space-y-3">
                  {etapas.map((item, index) => {
                    let subEtapas = item.sub_etapas_list || [];
                    if (subEtapas.length === 0 && item.sub_etapas) {
                      try {
                        subEtapas = typeof item.sub_etapas === 'string' ? JSON.parse(item.sub_etapas) : item.sub_etapas;
                      } catch (e) {
                        console.error('Erro ao parsear subetapas:', e);
                      }
                    }

                    return (
                      <div key={index} className="p-2 sm:p-3 border rounded-lg hover:bg-accent/5 transition-colors">
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-medium">
                                {index + 1}
                              </span>
                              <span className="font-semibold text-xs sm:text-sm">
                                {item.titulo || item.nome || item.etapa || item.tipo_etapa}
                              </span>
                            </div>
                            <Badge variant="outline" className="text-xs font-bold bg-primary/5">
                              {item.total_candidatos ?? item.candidatos ?? 0} candidatos
                            </Badge>
                          </div>
                          
                          {Array.isArray(subEtapas) && subEtapas.length > 0 && (
                            <div className="ml-8 mt-2 space-y-1 border-l-2 border-muted pl-3">
                              {subEtapas.map((sub, sIdx) => (
                                <div key={sIdx} className="flex items-center justify-between gap-2 py-1">
                                  <div className="flex items-center gap-2 text-[11px] sm:text-xs text-muted-foreground">
                                    <div className="w-1.5 h-1.5 rounded-full bg-primary/30" />
                                    <span>{sub.titulo || sub.nome}</span>
                                  </div>
                                  <Badge variant="ghost" className="text-[10px] h-5 px-1.5 bg-muted/30">
                                    {sub.total_candidatos || 0}
                                  </Badge>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">Nenhuma etapa configurada</p>
              )}
            </CardContent>
          </Card>

          {tags.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg md:text-xl"><Tag className="w-4 sm:w-5 h-4 sm:h-5" />Grupos de Tags</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                  {tags.map((tag, i) => (
                    <div key={tag.id || i} className="p-2 sm:p-3 border rounded-lg">
                      <p className="font-medium text-xs sm:text-sm">{tag.nome}</p>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{tag.descricao}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0">
              <CardTitle className="text-lg md:text-xl">Candidatos ({candidatosTotal})</CardTitle>
              {canVisualizarCandidatos && (
                <Link to={`/ats/candidatos?vaga_id=${id}`} className="block">
                  <Button variant="ghost" size="sm" className="text-xs">Ver todos</Button>
                </Link>
              )}
            </CardHeader>
            <CardContent className="relative">
              {loadingCandidatos && (
                <div className="absolute inset-0 bg-background/50 backdrop-blur-[1px] flex items-center justify-center z-10 rounded-lg">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
              )}
              {candidatos.length > 0 ? (
                <>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs sm:text-sm">Nome</TableHead>
                          <TableHead className="text-xs sm:text-sm">Email</TableHead>
                          <TableHead className="text-xs sm:text-sm">Etapa</TableHead>
                          <TableHead className="text-xs sm:text-sm">Status</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {candidatos.map(c => (
                          <TableRow key={c.id}>
                            <TableCell className="font-medium text-xs sm:text-sm">{c.nome}</TableCell>
                            <TableCell className="text-xs sm:text-sm">{c.email}</TableCell>
                            <TableCell className="text-xs sm:text-sm">{c.etapa_atual || '-'}</TableCell>
                            <TableCell><Badge variant="secondary" className="text-xs">{c.status || '-'}</Badge></TableCell>
                            <TableCell>
                              {canVisualizarCandidatos ? (
                                <Link to={`/ats/candidatos/${c.id}`}>
                                  <Button variant="ghost" size="sm" className="text-xs">Ver</Button>
                                </Link>
                              ) : (
                                <span className="text-xs text-muted-foreground">Sem acesso</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-3">
                    <div className="text-xs text-muted-foreground">
                      Exibindo {Math.min((candidatosPage - 1) * candidatosPerPage + 1, candidatosTotal)} - {Math.min(candidatosPage * candidatosPerPage, candidatosTotal)} de {candidatosTotal}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setCandidatosPage((p) => Math.max(1, p - 1))}
                        disabled={candidatosPage <= 1}
                      >
                        Anterior
                      </Button>
                      <div className="text-xs">
                        Página {candidatosPage} de {Math.max(1, Math.ceil(candidatosTotal / candidatosPerPage))}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setCandidatosPage((p) => p + 1)}
                        disabled={candidatosPage * candidatosPerPage >= candidatosTotal}
                      >
                        Próximo
                      </Button>
                      <Select value={String(candidatosPerPage)} onValueChange={(v) => { setCandidatosPerPage(Number(v)); setCandidatosPage(1); }}>
                        <SelectTrigger className="w-[80px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="5">5</SelectItem>
                          <SelectItem value="10">10</SelectItem>
                          <SelectItem value="20">20</SelectItem>
                          <SelectItem value="50">50</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-muted-foreground text-sm">Nenhum candidato inscrito</p>
              )}
            </CardContent>
          </Card>

          {beneficios.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg md:text-xl"><Gift className="w-4 sm:w-5 h-4 sm:h-5" />Benefícios</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1 sm:gap-2">
                  {beneficios.map((b, i) => <Badge key={i} variant="secondary" className="text-xs">{b}</Badge>)}
                </div>
              </CardContent>
            </Card>
          )}

          {idiomas.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg md:text-xl"><Languages className="w-4 sm:w-5 h-4 sm:h-5" />Idiomas</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1 sm:gap-2">
                  {idiomas.map((item, i) => (
                    <Badge key={i} variant="outline" className="text-xs">
                      {typeof item === 'string' ? item : `${item.idioma} - ${item.nivel}`}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {softSkills.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg md:text-xl"><Award className="w-4 sm:w-5 h-4 sm:h-5" />Soft Skills</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1 sm:gap-2">
                  {softSkills.map((s, i) => (
                    <Badge key={i} variant="outline" className="text-xs">{typeof s === 'string' ? s : s.nome || s.skill}</Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4 sm:space-y-6">
          <Card className="border-primary/20 bg-primary/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg md:text-xl flex items-center gap-2">
                <Link2 className="w-4 h-4 text-primary" />
                Link de Candidatura
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Compartilhe o link abaixo para receber candidaturas:
              </p>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={`${window.location.origin}/vagas/${id}`}
                  className="text-xs bg-background select-all cursor-text font-mono"
                />
                <Button
                  size="icon"
                  variant="outline"
                  onClick={handleCopyLink}
                  title="Copiar Link"
                  className="shrink-0 h-9 w-9 bg-background hover:bg-muted"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-green-600 animate-in zoom-in-50 duration-200" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-lg md:text-xl">Informações</CardTitle></CardHeader>
            <CardContent className="space-y-3 sm:space-y-4">
              {localidade && (
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Localidade</p>
                  <div className="flex items-center gap-2 mt-1"><MapPin className="w-4 h-4" /><span className="font-medium text-xs sm:text-sm">{localidade}</span></div>
                </div>
              )}
              {vaga.regime_trabalho && (
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Regime</p>
                  <div className="flex items-center gap-2 mt-1"><Briefcase className="w-4 h-4" /><span className="font-medium text-xs sm:text-sm">{REGIME_LABELS[vaga.regime_trabalho] || vaga.regime_trabalho}</span></div>
                </div>
              )}
              <div>
                <p className="text-xs sm:text-sm text-muted-foreground">Faixa Salarial</p>
                <div className="flex items-center gap-2 mt-1"><DollarSign className="w-4 h-4" /><span className="font-medium text-xs sm:text-sm">{formatSalario()}</span></div>
              </div>
              {vaga.margem_comissao && (
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Comissão</p>
                  <span className="font-medium text-xs sm:text-sm">{vaga.margem_comissao}</span>
                </div>
              )}
              {vaga.tipo_contrato && (
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Tipo de Contrato</p>
                  <span className="font-medium text-xs sm:text-sm">{vaga.tipo_contrato}</span>
                </div>
              )}
              {vaga.area_atuacao && (
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Área</p>
                  <span className="font-medium text-xs sm:text-sm">{vaga.area_atuacao}</span>
                </div>
              )}
              {vaga.unidade_nome && (
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Unidade</p>
                  <div className="flex items-center gap-2 mt-1"><Building2 className="w-4 h-4" /><span className="font-medium text-xs sm:text-sm">{vaga.unidade_nome}</span></div>
                </div>
              )}
              <div>
                <p className="text-xs sm:text-sm text-muted-foreground">Candidatos</p>
                <div className="flex items-center gap-2 mt-1"><Users className="w-4 h-4" /><span className="font-medium text-xs sm:text-sm">{vaga.total_candidatos ?? candidatos.length}</span></div>
              </div>
              {vaga.total_visualizacoes > 0 && (
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Visualizações</p>
                  <div className="flex items-center gap-2 mt-1"><Eye className="w-4 h-4" /><span className="font-medium text-xs sm:text-sm">{vaga.total_visualizacoes}</span></div>
                </div>
              )}
              {vaga.data_publicacao && (
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Publicação</p>
                  <div className="flex items-center gap-2 mt-1"><Calendar className="w-4 h-4" /><span className="font-medium text-xs sm:text-sm">{new Date(vaga.data_publicacao).toLocaleDateString('pt-BR')}</span></div>
                </div>
              )}
              {vaga.data_fechamento && (
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Fechamento</p>
                  <div className="flex items-center gap-2 mt-1"><Clock className="w-4 h-4" /><span className="font-medium text-xs sm:text-sm">{new Date(vaga.data_fechamento).toLocaleDateString('pt-BR')}</span></div>
                </div>
              )}
            </CardContent>
          </Card>
          <div className="space-y-2 flex flex-col gap-2">
            {canVisualizarCandidatos && (
              <Link to={`/ats/candidatos?vaga_id=${id}`} className="block">
                <Button className="w-full gap-2 text-sm"><Users className="w-4 h-4" /><span className="hidden sm:inline">Ver Candidatos</span><span className="sm:hidden">Candidatos</span></Button>
              </Link>
            )}
            {canEditVaga && (
              <Button variant="outline" className="w-full gap-2 text-sm" onClick={() => navigate(`/ats/vagas/${id}/editar`)}>
                <Edit className="w-4 h-4" /><span className="hidden sm:inline">Editar Vaga</span><span className="sm:hidden">Editar</span>
              </Button>
            )}
            {canDeleteVaga && (
              <Button 
                variant="outline" 
                className="w-full gap-2 text-sm border-red-200 hover:border-red-300 text-red-600 hover:bg-red-50/50 hover:text-red-700 transition-colors" 
                onClick={() => {
                  setDeleteStep(1)
                  setConfirmChecked(false)
                  setDeleteConfirmText('')
                  setDeleteOpen(true)
                }}
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Excluir Vaga</span>
                <span className="sm:hidden">Excluir</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      <VincularCandidatosModal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        vagaId={id}
        empresaId={empresaSelecionada?.id}
        candidatosJaVinculados={candidatos}
        onVinculados={() => {
          loadVaga()
        }}
      />

      {/* Modal de Confirmação de Exclusão de Vaga */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-[450px]">
          {(() => {
            const isBlocked = candidatosTotal > 0 && vaga.status !== 'CONCLUIDA';
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-red-600">
                    <Trash2 className="w-5 h-5" />
                    {isBlocked ? "Não é possível excluir esta vaga" : `Excluir Vaga (Passo ${deleteStep} de 2)`}
                  </DialogTitle>
                </DialogHeader>

                {isBlocked ? (
                  <div className="space-y-4 py-4">
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      Esta vaga possui <strong className="text-foreground">{candidatosTotal} candidato(s) vinculado(s)</strong> no processo seletivo.
                    </p>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      Por questões de integridade dos dados, não é permitido excluir vagas que já possuem candidaturas ativas. Para poder excluir esta vaga, você deve primeiro alterar seu status para **CONCLUIDA** ou desvincular todos os candidatos.
                    </p>
                    <div className="flex justify-end pt-2">
                      <Button onClick={() => setDeleteOpen(false)}>Fechar</Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 py-4">
                    {deleteStep === 1 ? (
                      <>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          Você está prestes a excluir a vaga <strong className="text-foreground">"{vaga.titulo}"</strong>. Esta ação apagará permanentemente a vaga, suas etapas e configurações associadas.
                        </p>
                        {candidatosTotal > 0 && (
                          <p className="text-xs text-amber-700 bg-amber-50 dark:bg-amber-950/20 p-3 rounded-lg border border-amber-100 dark:border-amber-900/30 font-medium">
                            Aviso: Como esta vaga está com status "Concluída", a exclusão é permitida. Note que as candidaturas dos {candidatosTotal} candidatos vinculados a esta vaga também serão permanentemente removidas do processo.
                          </p>
                        )}
                        <p className="text-sm text-red-600 font-semibold bg-red-50 dark:bg-red-950/20 p-3 rounded-lg border border-red-100 dark:border-red-900/30">
                          Aviso: Esta operação é definitiva e não poderá ser desfeita!
                        </p>
                        <div className="flex items-start gap-2.5 pt-2">
                          <Checkbox
                            id="confirm-delete-checkbox"
                            checked={confirmChecked}
                            onCheckedChange={setConfirmChecked}
                          />
                          <label
                            htmlFor="confirm-delete-checkbox"
                            className="text-xs font-medium text-muted-foreground leading-tight cursor-pointer select-none"
                          >
                            Estou ciente de que todos os dados desta vaga serão perdidos permanentemente e desejo continuar.
                          </label>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                          <Button variant="ghost" onClick={() => setDeleteOpen(false)}>Cancelar</Button>
                          <Button 
                            variant="destructive"
                            disabled={!confirmChecked}
                            onClick={() => setDeleteStep(2)}
                          >
                            Avançar
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          Para confirmar a exclusão definitiva, digite a palavra <strong className="text-foreground">EXCLUIR</strong> no campo abaixo:
                        </p>
                        <Input
                          placeholder="Digite EXCLUIR"
                          value={deleteConfirmText}
                          onChange={(e) => setDeleteConfirmText(e.target.value)}
                          className="w-full animate-in fade-in duration-200"
                        />
                        <div className="flex justify-end gap-2 pt-2">
                          <Button variant="ghost" onClick={() => setDeleteStep(1)} disabled={deletando}>Voltar</Button>
                          <Button
                            variant="destructive"
                            disabled={deleteConfirmText !== 'EXCLUIR' || deletando}
                            onClick={handleConfirmDelete}
                            className="gap-2"
                          >
                            {deletando && <Loader2 className="w-4 h-4 animate-spin" />}
                            {deletando ? 'Excluindo...' : 'Excluir Vaga'}
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  )
}
