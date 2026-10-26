import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { MessageSquareText, Plus, Search, Edit, Trash2 } from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { useToast } from '@/hooks/use-toast'

const STATUS_COLORS = {
  ATIVO: 'bg-green-100 text-green-800',
  INATIVO: 'bg-gray-100 text-gray-800',
}

const toFriendlyTagSyntax = (texto = '') => {
  return String(texto).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, '#$1')
}

export default function ModelosMensagens() {
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const { empresaSelecionada } = useEmpresa()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState(null)
  const [modelos, setModelos] = useState([])
  const [filtros, setFiltros] = useState({
    busca: '',
    status: 'TODOS',
  })

  const canCreate =
    hasPermission('modelos_mensagens.criar') ||
    hasPermission('modelos_mensagens.editar')
  const canEdit = hasPermission('modelos_mensagens.editar')
  const canDelete =
    hasPermission('modelos_mensagens.excluir') ||
    hasPermission('modelos_mensagens.editar')

  useEffect(() => {
    loadModelos()
  }, [filtros.status, empresaSelecionada?.id])

  const loadModelos = async () => {
    try {
      setLoading(true)
      const backendFiltro = {}
      if (filtros.status !== 'TODOS') {
        backendFiltro.status = filtros.status
      }
      if (empresaSelecionada?.id) {
        backendFiltro.empresa_id = empresaSelecionada.id
      }

      const data = await api.getModelosMensagens(backendFiltro)
      const lista = Array.isArray(data) ? data : data?.modelos || []
      setModelos(lista)
    } catch (err) {
      console.error('Erro ao carregar modelos de mensagens:', err)
      setModelos([])
      toast({
        title: 'Erro',
        description: err?.message || 'Erro ao carregar modelos de mensagens.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const modelosFiltrados = useMemo(() => {
    const termo = (filtros.busca || '').trim().toLowerCase()
    if (!termo) return modelos

    return modelos.filter((item) => {
      const nome = (item.nome || '').toLowerCase()
      const descricao = (item.descricao || '').toLowerCase()
      return nome.includes(termo) || descricao.includes(termo)
    })
  }, [modelos, filtros.busca])

  const handleDelete = async (modelo) => {
    if (!canDelete) {
      toast({
        title: 'Acesso negado',
        description: 'Sem permissão para excluir modelos.',
        variant: 'destructive',
      })
      return
    }

    if (!window.confirm(`Tem certeza que deseja excluir o modelo ${modelo.nome}?`)) return

    try {
      setDeletingId(modelo.id)
      const queryParams = {}
      if (empresaSelecionada?.id) queryParams.empresa_id = empresaSelecionada.id
      await api.deleteModeloMensagem(modelo.id, queryParams)
      toast({ title: 'Sucesso', description: 'Modelo removido com sucesso.' })
      await loadModelos()
    } catch (err) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Erro ao excluir modelo.',
        variant: 'destructive',
      })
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Modelos de Mensagens</h1>
          <p className="text-muted-foreground mt-1">Gerencie templates com placeholders dinamicos no formato #nomedoatributo.</p>
        </div>
        <Button className="gap-2" onClick={() => navigate('/ats/modelos-mensagens/novo')} disabled={!canCreate}>
          <Plus className="w-4 h-4" />
          Novo Modelo
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-3">
              <Label>Buscar modelo</Label>
              <div className="relative mt-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Busque por nome ou conteudo"
                  value={filtros.busca}
                  onChange={(e) => setFiltros((prev) => ({ ...prev, busca: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <Label>Status</Label>
              <Select
                value={filtros.status}
                onValueChange={(value) => setFiltros((prev) => ({ ...prev, status: value }))}
              >
                <SelectTrigger className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS">Todos</SelectItem>
                  <SelectItem value="ATIVO">Ativo</SelectItem>
                  <SelectItem value="INATIVO">Inativo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {modelosFiltrados.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <MessageSquareText className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">Nenhum modelo encontrado.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {modelosFiltrados.map((modelo) => (
            <Card key={modelo.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base truncate">{modelo.nome}</CardTitle>
                  <Badge className={STATUS_COLORS[modelo.status] || 'bg-gray-100 text-gray-800'}>{modelo.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground line-clamp-3">{toFriendlyTagSyntax(modelo.descricao)}</p>

                <div className="flex flex-wrap gap-1">
                  {(modelo.tags || []).length === 0 ? (
                    <span className="text-xs text-muted-foreground">Sem tags detectadas</span>
                  ) : (
                    modelo.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-[10px]">{`#${tag}`}</Badge>
                    ))
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={() => navigate(`/ats/modelos-mensagens/${modelo.id}/editar`)}
                    disabled={!canEdit}
                  >
                    <Edit className="w-4 h-4" />
                    Editar
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 text-red-600"
                    onClick={() => handleDelete(modelo)}
                    disabled={!canDelete || deletingId === modelo.id}
                  >
                    <Trash2 className="w-4 h-4" />
                    {deletingId === modelo.id ? 'Excluindo...' : 'Excluir'}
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
