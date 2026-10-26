import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Plus, Search, MapPin, Users, Calendar, DollarSign, Briefcase,
  Building2, Eye, Copy
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import api from '@/lib/api'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { useToast } from '@/hooks/use-toast'

const STATUS_OPTIONS = [
  { value: 'all', label: 'Todas' },
  { value: 'EM_ANDAMENTO', label: 'Em Andamento' },
  { value: 'PAUSADA', label: 'Pausada' },
  { value: 'CONCLUIDA', label: 'Concluída' },
  { value: 'CANCELADA', label: 'Cancelada' },
]

const STATUS_COLORS = {
  EM_ANDAMENTO: 'bg-green-100 text-green-800',
  PAUSADA: 'bg-yellow-100 text-yellow-800',
  CONCLUIDA: 'bg-gray-100 text-gray-800',
  CANCELADA: 'bg-red-100 text-red-800',
}

const STATUS_LABELS = {
  EM_ANDAMENTO: 'Em Andamento',
  PAUSADA: 'Pausada',
  CONCLUIDA: 'Concluída',
  CANCELADA: 'Cancelada',
}

const REGIME_LABELS = {
  PRESENCIAL: 'Presencial',
  HIBRIDO: 'Híbrido',
  HOME_OFFICE: 'Home Office',
}

export default function Vagas() {
  const { empresaSelecionada } = useEmpresa()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [vagas, setVagas] = useState([])
  const [loading, setLoading] = useState(true)
  const [duplicando, setDuplicando] = useState(null)

  

  useEffect(() => {
    loadVagas()
  }, [statusFilter, empresaSelecionada?.id])

  const loadVagas = async () => {
    try {
      setLoading(true)
      const filtros = {}
      if (statusFilter !== 'all') filtros.status = statusFilter
      if (empresaSelecionada?.id) filtros.empresa_id = empresaSelecionada.id
      const data = await api.getVagas(filtros)
      setVagas(Array.isArray(data) ? data : data?.vagas || [])
    } catch (err) {
      console.error('Erro ao carregar vagas:', err)
      setVagas([])
    } finally {
      setLoading(false)
    }
  }

  const handleDuplicar = async (e, vagaId) => {
    e.preventDefault()
    e.stopPropagation()

    try {
      setDuplicando(vagaId)
      const resposta = await api.duplicarVaga(vagaId)
      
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
      setDuplicando(null)
    }
  }

  const filteredVagas = vagas.filter((vaga) => {
    if (!searchTerm) return true
    const term = searchTerm.toLowerCase()
    return (
      vaga.titulo?.toLowerCase().includes(term) ||
      vaga.codigo?.toLowerCase().includes(term) ||
      vaga.area_atuacao?.toLowerCase().includes(term)
    )
  })

  const formatSalario = (vaga) => {
    if (vaga.salario_minimo && vaga.salario_maximo) {
      return `R$ ${Number(vaga.salario_minimo).toLocaleString('pt-BR')} - R$ ${Number(vaga.salario_maximo).toLocaleString('pt-BR')}`
    }
    if (vaga.salario_minimo) return `R$ ${Number(vaga.salario_minimo).toLocaleString('pt-BR')}`
    if (vaga.salario_maximo) return `Até R$ ${Number(vaga.salario_maximo).toLocaleString('pt-BR')}`
    return null
  }

  const formatLocalidade = (vaga) => {
    if (vaga.cidade && vaga.estado) return `${vaga.cidade}, ${vaga.estado}`
    if (vaga.cidade) return vaga.cidade
    if (vaga.estado) return vaga.estado
    if (vaga.endereco) return vaga.endereco
    return null
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Vagas</h1>
          <p className="text-muted-foreground mt-1">Gerencie todas as vagas de recrutamento</p>
        </div>
        <Link to="/ats/vagas/nova" className="w-full sm:w-auto">
          <Button className="gap-2 w-full sm:w-auto">
            <Plus className="w-4 h-4" />
            Nova Vaga
          </Button>
        </Link>
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por título, código ou área..."
                className="pl-10"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Vagas Grid */}
      {loading ? (
        <div className="grid gap-4">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-36" />)}
        </div>
      ) : filteredVagas.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Briefcase className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">Nenhuma vaga encontrada</p>
            <Link to="/ats/vagas/nova">
              <Button className="mt-4 gap-2" size="sm">
                <Plus className="w-4 h-4" />
                Criar primeira vaga
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredVagas.map((vaga) => {
            const salario = formatSalario(vaga)
            const localidade = formatLocalidade(vaga)
            return (
              <Link key={vaga.id} to={`/ats/vagas/${vaga.id}`}>
                <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        {/* Título + Status + Código */}
                        <div className="flex flex-col items-start gap-2 mb-1 sm:flex-row sm:items-center">
                          <h3 className="text-base sm:text-lg font-semibold break-words leading-tight">{vaga.titulo}</h3>
                          <Badge className={STATUS_COLORS[vaga.status] || 'bg-blue-100 text-blue-800'}>
                            {STATUS_LABELS[vaga.status] || vaga.status}
                          </Badge>
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground mb-3 break-all">{vaga.codigo || `VAG-${vaga.id}`}</p>

                        {/* Info Row */}
                        <div className="flex flex-wrap gap-2 text-xs sm:text-sm">
                          {localidade && (
                            <div className="flex items-start gap-1 text-muted-foreground min-w-0">
                              <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
                              <span className="break-words">{localidade}</span>
                              {vaga.regime_trabalho && (
                                <span className="ml-1 text-xs break-words">({REGIME_LABELS[vaga.regime_trabalho] || vaga.regime_trabalho})</span>
                              )}
                            </div>
                          )}
                          {vaga.area_atuacao && (
                            <div className="flex items-start gap-1 text-muted-foreground min-w-0">
                              <Briefcase className="w-4 h-4 mt-0.5 shrink-0" />
                              <span className="break-words">{vaga.area_atuacao}</span>
                            </div>
                          )}
                          {vaga.unidade_nome && (
                            <div className="flex items-start gap-1 text-muted-foreground min-w-0">
                              <Building2 className="w-4 h-4 mt-0.5 shrink-0" />
                              <span className="break-words">{vaga.unidade_nome}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Users className="w-4 h-4 shrink-0" />
                            <span>{vaga.total_candidatos ?? 0} candidatos</span>
                          </div>
                          {vaga.data_publicacao && (
                            <div className="flex items-center gap-1 text-muted-foreground">
                              <Calendar className="w-4 h-4 shrink-0" />
                              {new Date(vaga.data_publicacao).toLocaleDateString('pt-BR')}
                            </div>
                          )}
                          {vaga.total_visualizacoes > 0 && (
                            <div className="flex items-center gap-1 text-muted-foreground">
                              <Eye className="w-4 h-4 shrink-0" />
                              {vaga.total_visualizacoes} visualizações
                            </div>
                          )}
                        </div>

                        {/* Salário, Comissão, Benefícios (§5.1) */}
                        <div className="flex flex-wrap gap-2 mt-3">
                          {salario && (
                            <div className="flex items-center gap-1 text-xs sm:text-sm font-medium text-green-700">
                              <DollarSign className="w-4 h-4 shrink-0" />
                              {salario}
                            </div>
                          )}
                          {vaga.margem_comissao && (
                            <Badge variant="outline" className="text-xs">
                              Comissão: {vaga.margem_comissao}%
                            </Badge>
                          )}
                          {vaga.beneficios && Array.isArray(vaga.beneficios) && vaga.beneficios.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {vaga.beneficios.slice(0, 4).map((b, i) => (
                                <Badge key={i} variant="secondary" className="text-xs">
                                  {b}
                                </Badge>
                              ))}
                              {vaga.beneficios.length > 4 && (
                                <Badge variant="secondary" className="text-xs">
                                  +{vaga.beneficios.length - 4}
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Botão de Duplicar */}
                    <div className="mt-4 pt-4 border-t flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 gap-2"
                        onClick={(e) => handleDuplicar(e, vaga.id)}
                        disabled={duplicando === vaga.id}
                      >
                        <Copy className="w-4 h-4" />
                        {duplicando === vaga.id ? 'Duplicando...' : 'Duplicar'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
