import React, { useEffect, useMemo, useState, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Plus,
  Briefcase,
  Users,
  BarChart3,
  TrendingUp,
  Clock,
  DollarSign,
  Download,
  Filter,
  Search,
  UserCheck,
  Target,
  Award,
  Activity,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '@/lib/api'
import { useEmpresa } from '@/contexts/EmpresaContext'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'

const COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#0891b2', '#ea580c']
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab', 'Dom']

const STATUS_LABELS = {
  EM_ANDAMENTO: 'Em Andamento',
  CONCLUIDA: 'Concluida',
  PAUSADA: 'Pausada',
  CANCELADA: 'Cancelada',
}

const TIPO_EMPRESA_LABELS = {
  MATRIZ: 'Matriz',
  FILIAL: 'Filial',
  UNIDADE: 'Unidade',
}

const numberFormat = (v) => (typeof v === 'number' ? v.toLocaleString('pt-BR') : v || 0)

const getHeatColor = (value, max) => {
  if (!max || value <= 0) return 'bg-slate-100'
  const ratio = value / max
  if (ratio < 0.25) return 'bg-blue-100'
  if (ratio < 0.5) return 'bg-blue-300'
  if (ratio < 0.75) return 'bg-blue-500'
  return 'bg-blue-700'
}

export default function DashboardATS() {
  const { empresaSelecionada, empresasAcesso, selecionarEmpresa } = useEmpresa()
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('visao-geral')
  const [vagaSearch, setVagaSearch] = useState('')
  const [dashboard, setDashboard] = useState(null)
  const debounceTimerRef = useRef(null)
  const [filtrosDisponiveis, setFiltrosDisponiveis] = useState({
    unidades: [],
    responsaveis: [],
    areas: [],
    tipos_contrato: [],
    estados: [],
    cidades: [],
  })

  const [filtros, setFiltros] = useState({
    periodo: 'mes',
    empresa_filial_id: '',
    responsavel_id: '',
    status: '',
    area: '',
    tipo_contrato: '',
    estado: '',
    cidade: '',
    empresa_id: empresaSelecionada?.id,
  })

  const limparFiltros = () => {
    setFiltros({
      periodo: 'mes',
      empresa_filial_id: '',
      responsavel_id: '',
      status: '',
      area: '',
      tipo_contrato: '',
      estado: '',
      cidade: '',
      empresa_id: empresaSelecionada?.id || '',
    })
  }

  const temFiltroAtivo = Boolean(
    filtros.responsavel_id || filtros.area || filtros.tipo_contrato || filtros.estado || filtros.cidade || (filtros.periodo !== 'mes')
  )

  useEffect(() => {
    setFiltros((prev) => ({ ...prev, empresa_id: empresaSelecionada?.id || '' }))
  }, [empresaSelecionada?.id])

  useEffect(() => {
    // Debounce: aguarda 300ms após última mudança de filtros antes de carregar
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
    }
    
    debounceTimerRef.current = setTimeout(() => {
      loadDashboard()
    }, 300)

    // Cleanup: limpa o timer ao desmontar ou se filtros mudarem novamente
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }
    }
  }, [filtros])

  const loadDashboard = async () => {
    try {
      setLoading(true)
      const data = await api.getDashboardATS(filtros)
      setDashboard(data || {})
      setFiltrosDisponiveis({
        unidades: data?.filtros_disponiveis?.unidades || [],
        responsaveis: data?.filtros_disponiveis?.responsaveis || [],
        areas: data?.filtros_disponiveis?.areas || [],
        tipos_contrato: data?.filtros_disponiveis?.tipos_contrato || [],
        estados: data?.filtros_disponiveis?.estados || [],
        cidades: data?.filtros_disponiveis?.cidades || [],
      })
    } catch (err) {
      console.error('Erro ao carregar dashboard:', err)
      setDashboard({
        indicadores_gerais: {},
        funil_recrutamento: {},
        candidatos_por_etapa: [],
        indicadores_vagas: [],
        vagas_recentes: [],
        vagas_por_unidade: [],
        ranking_unidades: [],
        desempenho_equipe: [],
        evolucao_mensal: [],
        heatmap_atividade: [],
      })
    } finally {
      setLoading(false)
    }
  }

  const handleExportar = async () => {
    try {
      const data = await api.exportarDashboardATS(filtros)
      if (data?.url) {
        window.open(data.url, '_blank')
      }
    } catch (err) {
      console.error('Erro ao exportar:', err)
    }
  }

  const ind = dashboard?.indicadores_gerais || {}

  const cardsIndicadores = [
    { title: 'Vagas Abertas', value: ind.total_vagas_abertas ?? 0, icon: Briefcase, color: 'bg-blue-500' },
    { title: 'Vagas Concluidas', value: ind.total_vagas_concluidas ?? 0, icon: Target, color: 'bg-emerald-500' },
    { title: 'Pausadas/Canceladas', value: ind.total_vagas_pausadas_canceladas ?? 0, icon: Activity, color: 'bg-amber-500' },
    { title: 'Candidatos Inscritos', value: ind.total_candidatos_inscritos ?? 0, icon: Users, color: 'bg-green-500' },
    { title: 'Contratacoes', value: ind.total_contratacoes ?? 0, icon: UserCheck, color: 'bg-purple-500' },
    { title: 'Taxa Conversao', value: `${(ind.taxa_conversao ?? 0).toFixed(1)}%`, icon: TrendingUp, color: 'bg-orange-500' },
    { title: 'Tempo Medio (dias)', value: ind.tempo_medio_contratacao ?? 0, icon: Clock, color: 'bg-cyan-500' },
    {
      title: 'Custo por Contratacao',
      value: `R$ ${numberFormat(ind.custo_por_contratacao ?? 0)}`,
      icon: DollarSign,
      color: 'bg-rose-500',
    },
  ]

  const candidatosPorEtapa = dashboard?.candidatos_por_etapa || []
  const funilData = useMemo(() => {
    if (candidatosPorEtapa.length > 0) {
      return candidatosPorEtapa.map((item) => ({
        nome: item.nome,
        valor: item.valor,
      }))
    }

    const map = dashboard?.funil_recrutamento || {}
    return Object.entries(map).map(([nome, valor]) => ({ nome: nome.replace(/_/g, ' '), valor }))
  }, [candidatosPorEtapa, dashboard])
  const etapasChartData = useMemo(() => [...candidatosPorEtapa].slice(0, 10), [candidatosPorEtapa])
  const indicadoresVagas = dashboard?.indicadores_vagas || []
  const indicadoresVagasFiltrados = useMemo(() => {
    if (!vagaSearch.trim()) return indicadoresVagas

    const termo = vagaSearch.toLowerCase()
    return indicadoresVagas.filter((vaga) => (
      vaga.titulo?.toLowerCase().includes(termo) ||
      vaga.codigo?.toLowerCase().includes(termo) ||
      vaga.area_atuacao?.toLowerCase().includes(termo)
    ))
  }, [indicadoresVagas, vagaSearch])
  const vagasRecentes = dashboard?.vagas_recentes || []
  const vagasPorUnidade = dashboard?.vagas_por_unidade || []
  const rankingUnidades = dashboard?.ranking_unidades || []
  const desempenhoEquipe = dashboard?.desempenho_equipe || []
  const evolucaoMensal = dashboard?.evolucao_mensal || []
  const heatmap = dashboard?.heatmap_atividade || []

  const heatmapMax = heatmap.length > 0 ? Math.max(...heatmap.map((h) => h.valor || 0), 1) : 1
  const empresasFiltro = useMemo(() => empresasAcesso || [], [empresasAcesso])
  const topVagasPorCandidatos = useMemo(
    () => [...indicadoresVagasFiltrados].sort((a, b) => (b.total_candidatos || 0) - (a.total_candidatos || 0)).slice(0, 10),
    [indicadoresVagasFiltrados]
  )
  const comparativoOfertaPretensao = useMemo(
    () => indicadoresVagasFiltrados.slice(0, 10),
    [indicadoresVagasFiltrados]
  )
  const heatmapLookup = useMemo(() => {
    const lookup = {}
    heatmap.forEach((item) => {
      lookup[`${item.dia}-${item.hora}`] = item.valor
    })
    return lookup
  }, [heatmap])

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-96" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard de Recrutamento</h1>
          <p className="text-muted-foreground mt-1">Visao completa do ATS em abas por assunto</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportar} className="gap-2">
            <Download className="w-4 h-4" />
            Exportar
          </Button>
          <Link to="/ats/vagas/nova">
            <Button className="gap-2" size="sm">
              <Plus className="w-4 h-4" />
              Nova Vaga
            </Button>
          </Link>
        </div>
      </div>

      <Card className="shadow-xs border-border/80">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Filter className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-foreground">Filtros de Análise</span>
              {temFiltroAtivo && (
                <Badge variant="secondary" className="text-xs px-2 py-0.5">
                  Filtros ativos
                </Badge>
              )}
            </div>
            {temFiltroAtivo && (
              <Button
                variant="ghost"
                size="sm"
                onClick={limparFiltros}
                className="text-xs text-muted-foreground hover:text-foreground h-7 px-2"
              >
                Limpar filtros
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2.5">
            <Select value={filtros.periodo} onValueChange={(v) => setFiltros({ ...filtros, periodo: v })}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Período" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hoje">Hoje</SelectItem>
                <SelectItem value="semana">Semana</SelectItem>
                <SelectItem value="mes">Mês</SelectItem>
                <SelectItem value="trimestre">Trimestre</SelectItem>
                <SelectItem value="ano">Ano</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={filtros.empresa_id ? String(filtros.empresa_id) : 'all'}
              onValueChange={(v) => {
                if (v === 'all') {
                  setFiltros({ ...filtros, empresa_id: empresaSelecionada?.id || '' })
                  return
                }

                const empresa = empresasFiltro.find((item) => String(item.id) === v)
                if (empresa) {
                  selecionarEmpresa(empresa)
                }
                setFiltros({ ...filtros, empresa_id: v })
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Empresa" />
              </SelectTrigger>
              <SelectContent>
                {empresasFiltro.map((empresa) => (
                  <SelectItem key={empresa.id} value={String(empresa.id)}>{empresa.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filtros.responsavel_id || 'all'}
              onValueChange={(v) => setFiltros({ ...filtros, responsavel_id: v === 'all' ? '' : v })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Responsável" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos responsáveis</SelectItem>
                {filtrosDisponiveis.responsaveis.map((r) => (
                  <SelectItem key={r.id} value={String(r.id)}>{r.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filtros.area || 'all'} onValueChange={(v) => setFiltros({ ...filtros, area: v === 'all' ? '' : v })}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Área" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as áreas</SelectItem>
                {filtrosDisponiveis.areas.map((a) => (
                  <SelectItem key={a} value={a}>{a}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filtros.tipo_contrato || 'all'}
              onValueChange={(v) => setFiltros({ ...filtros, tipo_contrato: v === 'all' ? '' : v })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Tipo de contrato" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os contratos</SelectItem>
                {filtrosDisponiveis.tipos_contrato.map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filtros.estado || 'all'}
              onValueChange={(v) => setFiltros({ ...filtros, estado: v === 'all' ? '' : v, cidade: '' })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os estados</SelectItem>
                {filtrosDisponiveis.estados?.map((e) => (
                  <SelectItem key={e} value={e}>{e}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filtros.cidade || 'all'}
              onValueChange={(v) => setFiltros({ ...filtros, cidade: v === 'all' ? '' : v })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Cidade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as cidades</SelectItem>
                {filtrosDisponiveis.cidades?.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid grid-cols-2 lg:grid-cols-4 w-full">
          <TabsTrigger value="visao-geral">Visao Geral</TabsTrigger>
          <TabsTrigger value="por-vaga">Por Vaga</TabsTrigger>
          <TabsTrigger value="por-unidade">Por Unidade</TabsTrigger>
          <TabsTrigger value="equipe">Equipe e Heatmap</TabsTrigger>
        </TabsList>

        <TabsContent value="visao-geral" className="space-y-6 mt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {cardsIndicadores.map((card) => {
              const Icon = card.icon
              return (
                <Card key={card.title}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-xs font-medium text-muted-foreground">{card.title}</CardTitle>
                    <div className={`${card.color} p-1.5 rounded-lg`}>
                      <Icon className="w-3.5 h-3.5 text-white" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{card.value}</div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Funil de Recrutamento por Etapas Reais</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {funilData.length === 0 && <p className="text-sm text-muted-foreground">Sem dados</p>}
                  {funilData.map((item, idx) => {
                    const maxVal = Math.max(...funilData.map((f) => f.valor), 1)
                    const width = Math.max((item.valor / maxVal) * 100, 8)
                    return (
                      <div key={item.nome} className="flex items-center gap-3">
                        <span className="text-xs w-8 text-right text-muted-foreground">{idx + 1}.</span>
                        <span className="text-sm w-40 text-right truncate">{item.nome}</span>
                        <div className="flex-1 h-8 bg-muted rounded-md overflow-hidden">
                          <div
                            className="h-full rounded-md flex items-center justify-end px-2 text-white text-xs font-semibold"
                            style={{ width: `${width}%`, backgroundColor: COLORS[idx % COLORS.length] }}
                          >
                            {item.valor}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Distribuicao por Etapa do Fluxo</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                {candidatosPorEtapa.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={candidatosPorEtapa} dataKey="valor" nameKey="nome" cx="50%" cy="50%" outerRadius={100}>
                        {candidatosPorEtapa.map((_, i) => (
                          <Cell key={`etapa-${i}`} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">Sem dados</div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Vagas por Empresa / Filial</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                {vagasPorUnidade.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={vagasPorUnidade}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="nome" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="abertas" fill="#2563eb" name="Abertas" />
                      <Bar dataKey="concluidas" fill="#16a34a" name="Concluidas" />
                      <Bar dataKey="pausadas" fill="#d97706" name="Pausadas" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">Sem dados</div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Evolucao Mensal</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                {evolucaoMensal.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={evolucaoMensal}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="mes" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="inscricoes" stroke="#2563eb" strokeWidth={2} name="Inscricoes" />
                      <Line type="monotone" dataKey="contratacoes" stroke="#16a34a" strokeWidth={2} name="Contratacoes" />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">Sem dados</div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Vagas Recentes</CardTitle>
              <Link to="/ats/vagas">
                <Button variant="ghost" size="sm">Ver todas</Button>
              </Link>
            </CardHeader>
            <CardContent>
              {vagasRecentes.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Vaga</TableHead>
                        <TableHead>Area</TableHead>
                        <TableHead>Candidatos</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Data</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {vagasRecentes.slice(0, 10).map((vaga) => (
                        <TableRow key={vaga.id || vaga.vaga_id}>
                          <TableCell className="font-medium">{vaga.titulo}</TableCell>
                          <TableCell>{vaga.area_atuacao || '-'}</TableCell>
                          <TableCell>{vaga.total_candidatos ?? 0}</TableCell>
                          <TableCell>
                            <Badge variant={vaga.status === 'EM_ANDAMENTO' ? 'default' : 'secondary'}>
                              {STATUS_LABELS[vaga.status] || vaga.status || '-'}
                            </Badge>
                          </TableCell>
                          <TableCell>{vaga.data_publicacao ? new Date(vaga.data_publicacao).toLocaleDateString('pt-BR') : '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="text-muted-foreground">Sem vagas para exibir</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="por-vaga" className="space-y-6 mt-6">
          <Card>
            <CardContent className="pt-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 max-w-xl">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar vaga por titulo, codigo ou area..."
                    className="pl-10"
                    value={vagaSearch}
                    onChange={(e) => setVagaSearch(e.target.value)}
                  />
                </div>
                <div className="text-sm text-muted-foreground">
                  {indicadoresVagasFiltrados.length} de {indicadoresVagas.length} vagas
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Indicadores por Vaga</CardTitle>
            </CardHeader>
            <CardContent>
              {indicadoresVagasFiltrados.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Vaga</TableHead>
                        <TableHead className="text-right">Candidatos</TableHead>
                        <TableHead className="text-right">Visualizacoes</TableHead>
                        <TableHead className="text-right">Taxa Abandono</TableHead>
                        <TableHead className="text-right">Tempo Medio</TableHead>
                        <TableHead className="text-right">Salario Ofertado</TableHead>
                        <TableHead className="text-right">Pretensao Media</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {indicadoresVagasFiltrados.map((v) => (
                        <TableRow key={v.id || v.vaga_id}>
                          <TableCell className="font-medium">
                            <Link to={`/ats/vagas/${v.id || v.vaga_id}`} className="hover:underline">
                              {v.titulo}
                            </Link>
                          </TableCell>
                          <TableCell className="text-right">{numberFormat(v.total_candidatos)}</TableCell>
                          <TableCell className="text-right">{numberFormat(v.visualizacoes)}</TableCell>
                          <TableCell className="text-right">{(v.taxa_abandono ?? 0).toFixed(1)}%</TableCell>
                          <TableCell className="text-right">{numberFormat(v.tempo_medio)} d</TableCell>
                          <TableCell className="text-right">R$ {numberFormat(v.salario_ofertado)}</TableCell>
                          <TableCell className="text-right">R$ {numberFormat(v.pretensao_media)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="text-muted-foreground">Sem dados por vaga</p>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Top vagas por candidatos</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                {topVagasPorCandidatos.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topVagasPorCandidatos}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="titulo" hide />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="total_candidatos" fill="#2563eb" name="Candidatos" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">Sem dados</div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Oferta vs Pretensao</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                {comparativoOfertaPretensao.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={comparativoOfertaPretensao}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="titulo" hide />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="salario_ofertado" fill="#16a34a" name="Salario ofertado" />
                      <Bar dataKey="pretensao_media" fill="#d97706" name="Pretensao media" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">Sem dados</div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Fases Reais do Processo (candidato_vaga)</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                {etapasChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={etapasChartData} layout="vertical" margin={{ left: 20, right: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" />
                      <YAxis dataKey="nome" type="category" width={170} />
                      <Tooltip />
                      <Bar dataKey="valor" fill="#0891b2" name="Candidatos" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">Sem dados de etapas</div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Resumo do Funil por Etapa</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {funilData.map((item) => {
                    return (
                      <div key={item.nome} className="flex items-center justify-between p-2 rounded-md bg-muted/40">
                        <span className="text-sm">{item.nome}</span>
                        <Badge variant="secondary">{numberFormat(item?.valor ?? 0)}</Badge>
                      </div>
                    )
                  })}
                  {funilData.length === 0 && <p className="text-sm text-muted-foreground">Sem dados de funil</p>}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="por-unidade" className="space-y-6 mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Contratacoes por Empresa / Filial</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                {vagasPorUnidade.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={vagasPorUnidade} dataKey="contratacoes" nameKey="nome" cx="50%" cy="50%" outerRadius={100}>
                        {vagasPorUnidade.map((_, i) => (
                          <Cell key={`uni-${i}`} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">Sem dados</div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Tempo medio por Empresa / Filial</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                {vagasPorUnidade.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={vagasPorUnidade}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="nome" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="tempo_medio_contratacao" fill="#0891b2" name="Dias" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">Sem dados</div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Ranking de Desempenho por Empresa / Filial</CardTitle>
            </CardHeader>
            <CardContent>
              {rankingUnidades.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Posicao</TableHead>
                        <TableHead>Empresa</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead className="text-right">Contratacoes</TableHead>
                        <TableHead className="text-right">Eficiencia</TableHead>
                        <TableHead className="text-right">Tempo Medio</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rankingUnidades.map((u, idx) => (
                        <TableRow key={u.id}>
                          <TableCell>{idx + 1}</TableCell>
                          <TableCell className="font-medium">{u.nome}</TableCell>
                          <TableCell>{TIPO_EMPRESA_LABELS[u.tipo] || (u.is_filial ? 'Filial' : 'Matriz')}</TableCell>
                          <TableCell className="text-right">{numberFormat(u.contratacoes)}</TableCell>
                          <TableCell className="text-right">{(u.eficiencia ?? 0).toFixed(1)}%</TableCell>
                          <TableCell className="text-right">{numberFormat(u.tempo_medio)} d</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="text-muted-foreground">Sem ranking de unidades</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="equipe" className="space-y-6 mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Desempenho da Equipe</CardTitle>
              </CardHeader>
              <CardContent>
                {desempenhoEquipe.length > 0 ? (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Analista</TableHead>
                          <TableHead className="text-right">Vagas</TableHead>
                          <TableHead className="text-right">Triagens</TableHead>
                          <TableHead className="text-right">Entrevistas</TableHead>
                          <TableHead className="text-right">SLA</TableHead>
                          <TableHead className="text-right">Aprovacao</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {desempenhoEquipe.map((a) => (
                          <TableRow key={a.id || a.analista_id}>
                            <TableCell className="font-medium">{a.nome || a.analista}</TableCell>
                            <TableCell className="text-right">{numberFormat(a.vagas)}</TableCell>
                            <TableCell className="text-right">{numberFormat(a.triagens)}</TableCell>
                            <TableCell className="text-right">{numberFormat(a.entrevistas)}</TableCell>
                            <TableCell className="text-right">{numberFormat(a.sla_resposta)} d</TableCell>
                            <TableCell className="text-right">{(a.taxa_aprovacao ?? 0).toFixed(1)}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <p className="text-muted-foreground">Sem dados de equipe</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Vagas por Analista</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                {desempenhoEquipe.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={desempenhoEquipe}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="nome" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="vagas" fill="#2563eb" name="Vagas" />
                      <Bar dataKey="entrevistas" fill="#7c3aed" name="Entrevistas" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">Sem dados</div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Heatmap de Atividade (Inscricoes por dia/hora)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <div className="min-w-[880px]">
                  <div className="grid grid-cols-[70px_repeat(12,minmax(50px,1fr))] gap-1 mb-2 text-xs text-muted-foreground">
                    <div></div>
                    {[8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map((h) => (
                      <div key={h} className="text-center">{h}h</div>
                    ))}
                  </div>
                  {DIAS.map((diaNome, diaIdx) => (
                    <div key={diaNome} className="grid grid-cols-[70px_repeat(12,minmax(50px,1fr))] gap-1 mb-1">
                      <div className="text-xs text-muted-foreground flex items-center">{diaNome}</div>
                      {[8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map((hora) => {
                        const valor = heatmapLookup[`${diaIdx}-${hora}`] || 0
                        return (
                          <div
                            key={`${diaIdx}-${hora}`}
                            className={`h-8 rounded ${getHeatColor(valor, heatmapMax)} border border-white/60`}
                            title={`${diaNome} ${hora}h: ${valor}`}
                          />
                        )
                      })}
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                Quanto mais escuro, maior o volume de inscricoes no horario.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
