import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Building2, Plus, Edit, Trash2 } from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { useToast } from '@/hooks/use-toast'

export default function Unidades() {
  const { hasPermission } = useAuth()
  const { empresaSelecionada } = useEmpresa()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [unidades, setUnidades] = useState([])
  const [filtros, setFiltros] = useState({
    nome: '',
    status: '',
  })
  const selectedEmpresaId = empresaSelecionada?.id || null

  const canCreateUnidade = hasPermission('unidades.criar')
  const canEditUnidade = hasPermission('unidades.editar')
  const canDeleteUnidade = hasPermission('unidades.excluir')

  useEffect(() => {
    const carregar = async () => {
      setLoading(true)
      // Resetar filtros quando muda a empresa
      const filtrosLimpos = { nome: '', status: '' }
      setFiltros(filtrosLimpos)
      await loadUnidades(selectedEmpresaId, filtrosLimpos)
      setLoading(false)
    }
    carregar()
  }, [selectedEmpresaId])

  const loadUnidades = async (empresaId, filtrosAtuais = filtros) => {
    try {
      if (!empresaId) {
        console.log('[Unidades] Sem empresaId, limpando unidades')
        setUnidades([])
        return
      }

      console.log('[Unidades] Carregando unidades para empresa:', empresaId)
      console.log('[Unidades] Filtros:', { empresa_id: empresaId, nome: filtrosAtuais.nome, status: filtrosAtuais.status })
      
      const response = await api.getUnidades({
        empresa_id: empresaId,
        nome: filtrosAtuais.nome,
        status: filtrosAtuais.status,
      })
      console.log('[Unidades] Resposta do Backend:', response)
      const lista = Array.isArray(response) ? response : response?.empresas || response?.unidades || []
      console.log('[Unidades] Lista processada:', lista.length, 'unidades')
      setUnidades(lista)
    } catch (err) {
      console.error('[Unidades] Erro ao carregar unidades:', err)
      setUnidades([])
    }
  }

  const handleApplyFiltros = () => {
    if (!selectedEmpresaId) {
      toast({ title: 'Selecione uma empresa', description: 'Escolha uma empresa para carregar as unidades.' })
      return
    }
    loadUnidades(selectedEmpresaId)
  }

  const handleLimparFiltros = () => {
    const limpos = { nome: '', status: '' }
    setFiltros(limpos)
    if (selectedEmpresaId) {
      loadUnidades(selectedEmpresaId, limpos)
    }
  }

  const handleDeleteUnidade = async (unidade) => {
    if (!canDeleteUnidade) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para excluir unidades.', variant: 'destructive' })
      return
    }

    const nome = unidade.nome_fantasia || unidade.razao_social || unidade.nome
    if (!window.confirm(`Tem certeza que deseja excluir ${nome}?`)) return

    try {
      await api.deleteUnidade(unidade.id)
      toast({ title: 'Sucesso', description: `${nome} foi excluída com sucesso.` })
      await loadUnidades(selectedEmpresaId)
    } catch (err) {
      toast({ title: 'Erro ao excluir', description: err?.message || 'Erro ao excluir unidade.', variant: 'destructive' })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Unidades</h1>
        <p className="text-muted-foreground mt-1">Cadastre e gerencie as unidades da empresa</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Unidades</CardTitle>
          <Button size="sm" className="gap-2" onClick={() => navigate('/ats/unidades/nova')} disabled={!canCreateUnidade || !selectedEmpresaId}>
            <Plus className="w-4 h-4" />Nova Unidade
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
            <div className="md:col-span-3">
              <Label>Buscar por nome</Label>
              <Input
                placeholder="Nome, razao social ou fantasia"
                value={filtros.nome}
                onChange={(e) => setFiltros({ ...filtros, nome: e.target.value })}
                disabled={!selectedEmpresaId}
              />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={filtros.status || 'TODOS'} onValueChange={(v) => setFiltros({ ...filtros, status: v === 'TODOS' ? '' : v })} disabled={!selectedEmpresaId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS">Todos</SelectItem>
                  <SelectItem value="ATIVA">Ativa</SelectItem>
                  <SelectItem value="INATIVA">Inativa</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2 mb-4">
            <Button size="sm" variant="outline" onClick={handleApplyFiltros} disabled={!selectedEmpresaId}>Filtrar</Button>
            <Button size="sm" variant="ghost" onClick={handleLimparFiltros} disabled={!selectedEmpresaId}>Limpar</Button>
          </div>

          {!selectedEmpresaId ? (
            <div className="text-center py-8">
              <Building2 className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
              <p className="text-muted-foreground">Selecione uma empresa para carregar as unidades</p>
            </div>
          ) : unidades.length === 0 ? (
            <div className="text-center py-8">
              <Building2 className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
              <p className="text-muted-foreground">Nenhuma unidade cadastrada</p>
              <Button className="mt-4 gap-2" size="sm" onClick={() => navigate('/ats/unidades/nova')} disabled={!canCreateUnidade || !selectedEmpresaId}>
                <Plus className="w-4 h-4" />Cadastrar Unidade
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {unidades.map((u) => {
                const statusNormalizado = (u.status || 'ATIVA').toUpperCase()

                return (
                  <div key={u.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Building2 className="w-4 h-4 text-gray-400" />
                        <span className="font-semibold">{u.nome_fantasia || u.razao_social || u.nome}</span>
                        <Badge variant={statusNormalizado === 'ATIVA' ? 'default' : 'secondary'}>
                          {statusNormalizado === 'ATIVA' ? 'Ativa' : 'Inativa'}
                        </Badge>
                        <Badge variant="outline">UNIDADE</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {u.cnpj && <span>{u.cnpj} - </span>}
                        {u.email && <span>{u.email}</span>}
                      </p>
                      {u.cidade && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {u.endereco && `${u.endereco}, `}{u.bairro && `${u.bairro}, `}{u.cidade}/{u.estado}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => navigate(`/ats/unidades/${u.id}/editar`)} disabled={!canEditUnidade}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDeleteUnidade(u)} disabled={!canDeleteUnidade}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
