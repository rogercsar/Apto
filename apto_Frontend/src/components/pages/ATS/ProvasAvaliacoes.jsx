import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ClipboardList, Plus, Search, Edit, Trash2 } from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { useToast } from '@/hooks/use-toast'

const STATUS_COLORS = {
  ATIVA: 'bg-green-100 text-green-800',
  PAUSADA: 'bg-yellow-100 text-yellow-800',
  FINALIZADA: 'bg-gray-100 text-gray-800',
}

export default function ProvasAvaliacoes() {
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const { empresaSelecionada } = useEmpresa()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState(null)
  const [provas, setProvas] = useState([])
  const [filtros, setFiltros] = useState({
    busca: '',
    status: 'TODOS',
  })

  const canVisualizar = hasPermission('avaliacoes.visualizar') || hasPermission('avaliacoes.editar')
  const canCreate = hasPermission('avaliacoes.editar')
  const canEdit = hasPermission('avaliacoes.editar')
  const canDelete = hasPermission('avaliacoes.editar')

  useEffect(() => {
    loadProvas()
  }, [empresaSelecionada])

  const loadProvas = async () => {
    try {
      setLoading(true)
      if (!empresaSelecionada?.id) {
        setProvas([])
        return
      }
      const data = await api.getProvas(empresaSelecionada.id)
      setProvas(Array.isArray(data) ? data : [])
    } catch (err) {
      setProvas([])
      toast({
        title: 'Erro',
        description: err?.message || 'Erro ao carregar provas.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const provasFiltradas = useMemo(() => {
    const termo = (filtros.busca || '').trim().toLowerCase()
    return provas.filter((item) => {
      const statusOk = filtros.status === 'TODOS' || item.status === filtros.status
      if (!statusOk) return false
      if (!termo) return true

      const titulo = (item.titulo || '').toLowerCase()
      const descricao = (item.descricao || '').toLowerCase()
      return titulo.includes(termo) || descricao.includes(termo)
    })
  }, [provas, filtros])

  const handleDelete = async (prova) => {
    if (!canDelete) {
      toast({ title: 'Acesso negado', description: 'Sem permissao para excluir prova.', variant: 'destructive' })
      return
    }

    if (!window.confirm(`Tem certeza que deseja excluir a prova "${prova.titulo}"?`)) return

    try {
      setDeletingId(prova.id)
      await api.deleteProva(prova.id, empresaSelecionada?.id)
      toast({ title: 'Sucesso', description: 'Prova removida com sucesso.' })
      await loadProvas()
    } catch (err) {
      toast({ title: 'Erro ao excluir', description: err?.message || 'Falha ao excluir prova.', variant: 'destructive' })
    } finally {
      setDeletingId(null)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-28" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  if (!canVisualizar) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">Voce nao possui permissao para visualizar provas e avaliacoes.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Provas e Avaliacoes</h1>
          <p className="text-muted-foreground mt-1">Crie provas com perguntas objetivas e abertas, definindo gabarito e pontuacao.</p>
        </div>
        <Button className="gap-2" onClick={() => navigate('/ats/provas/novo')} disabled={!canCreate}>
          <Plus className="w-4 h-4" />
          Nova Prova
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-3">
              <Label>Buscar prova</Label>
              <div className="relative mt-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Busque por titulo ou descricao"
                  value={filtros.busca}
                  onChange={(e) => setFiltros((prev) => ({ ...prev, busca: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <Label>Status</Label>
              <Select value={filtros.status} onValueChange={(value) => setFiltros((prev) => ({ ...prev, status: value }))}>
                <SelectTrigger className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS">Todos</SelectItem>
                  <SelectItem value="ATIVA">Ativa</SelectItem>
                  <SelectItem value="PAUSADA">Pausada</SelectItem>
                  <SelectItem value="FINALIZADA">Finalizada</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {provasFiltradas.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <ClipboardList className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">Nenhuma prova encontrada.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {provasFiltradas.map((prova) => (
            <Card key={prova.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base truncate">{prova.titulo}</CardTitle>
                  <Badge className={STATUS_COLORS[prova.status] || 'bg-gray-100 text-gray-800'}>{prova.status}</Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground line-clamp-2">{prova.descricao || 'Sem descricao'}</p>

                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline">{prova.tipo}</Badge>
                  <Badge variant="secondary">{prova.total_perguntas || 0} pergunta(s)</Badge>
                  <Badge variant="outline">Min. {Number(prova.pontuacao_minima || 0).toFixed(0)}%</Badge>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={() => navigate(`/ats/provas/${prova.id}/editar`)}
                    disabled={!canEdit}
                  >
                    <Edit className="w-4 h-4" />
                    Editar
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 text-red-600"
                    onClick={() => handleDelete(prova)}
                    disabled={!canDelete || deletingId === prova.id}
                  >
                    <Trash2 className="w-4 h-4" />
                    {deletingId === prova.id ? 'Excluindo...' : 'Excluir'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
