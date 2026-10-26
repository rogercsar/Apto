import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Building2, Plus, Edit, Search, Trash2 } from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { useToast } from '@/hooks/use-toast'

export default function Empresas() {
  const { hasPermission } = useAuth()
  const { empresaSelecionada } = useEmpresa()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [empresas, setEmpresas] = useState([])
  const [deletingId, setDeletingId] = useState(null)
  const [filtros, setFiltros] = useState({
    busca: '',
    status: 'TODOS',
  })

  const canCreateEmpresa = hasPermission('empresas.criar')
  const canEditEmpresa = hasPermission('empresas.editar')
  const canDeleteEmpresa = hasPermission('empresas.excluir')

  useEffect(() => {
    loadEmpresas()
  }, [empresaSelecionada?.id])

  const loadEmpresas = async () => {
    try {
      setLoading(true)
      const filtros = {}
      if (empresaSelecionada?.id) {
        // Buscar hierarquia completa: ancestrais + a empresa + descendentes
        filtros.incluir_hierarquia_empresa = empresaSelecionada.id
      }
      const data = await api.getEmpresas(filtros)
      const lista = Array.isArray(data) ? data : data?.empresas || []
      console.log('[Empresas] Empresas carregadas:', lista.length)
      setEmpresas(lista)
    } catch (err) {
      console.error('Erro ao carregar empresas:', err)
      setEmpresas([])
    } finally {
      setLoading(false)
    }
  }

  const empresasFiltradas = useMemo(() => {
    const termo = filtros.busca.trim().toLowerCase()

    // Filtrar apenas matrizes e filiais (ocultando unidades)
    const baseEmpresas = empresas.filter((emp) => {
      const tipo = (emp.tipo || 'MATRIZ').toUpperCase()
      return tipo === 'MATRIZ' || tipo === 'FILIAL'
    })

    let resultado = baseEmpresas
    
    // Se houver termo de busca, filtrar e depois adicionar hierarquia
    if (termo) {
      const empresasEncontradas = baseEmpresas.filter((emp) => {
        const nome = (emp.nome || '').toLowerCase()
        const razao = (emp.razao_social || '').toLowerCase()
        const fantasia = (emp.nome_fantasia || '').toLowerCase()
        const cnpj = (emp.cnpj || '').toLowerCase()
        return [nome, razao, fantasia, cnpj].some((v) => v.includes(termo))
      })
      
      // Se encontrou algo, adicionar a empresa e seus descendentes (sem ancestrais)
      const idsAadicionar = new Set()
      empresasEncontradas.forEach(emp => {
        idsAadicionar.add(emp.id)
        // Adicionar APENAS descendentes (filhas, netas, etc.)
        const addDescendentes = (empId) => {
          baseEmpresas.forEach(e => {
            if (e.empresa_pai_id === empId && !idsAadicionar.has(e.id)) {
              idsAadicionar.add(e.id)
              addDescendentes(e.id)
            }
          })
        }
        addDescendentes(emp.id)
      })
      
      resultado = baseEmpresas.filter(e => idsAadicionar.has(e.id))
    }

    // Aplicar filtro de status
    resultado = resultado.filter((emp) => {
      const status = (emp.status || 'ATIVA').toUpperCase()
      return filtros.status === 'TODOS' || status === filtros.status
    })

    return resultado
  }, [empresas, filtros])

  const limparFiltros = () => {
    setFiltros({ busca: '', status: 'TODOS' })
  }

  const handleDeleteEmpresa = async (empresa) => {
    if (!canDeleteEmpresa) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para excluir empresas.', variant: 'destructive' })
      return
    }

    const nome = empresa.nome_fantasia || empresa.razao_social || empresa.nome || 'esta empresa'
    if (!window.confirm(`Tem certeza que deseja excluir ${nome}?`)) return

    try {
      setDeletingId(empresa.id)
      await api.deleteEmpresa(empresa.id)
      toast({ title: 'Sucesso', description: `${nome} foi excluída com sucesso.` })
      await loadEmpresas()
    } catch (err) {
      toast({ title: 'Erro ao excluir', description: err?.message || 'Erro ao excluir empresa.', variant: 'destructive' })
    } finally {
      setDeletingId(null)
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
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Empresas</h1>
          <p className="text-muted-foreground mt-1">Grid com filtros para consulta e atalho para tela dedicada de edição</p>
        </div>
        <Button className="gap-2" onClick={() => navigate('/ats/empresas/nova')} disabled={!canCreateEmpresa}>
          <Plus className="w-4 h-4" />
          Nova Empresa
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-3">
              <Label>Buscar</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Nome, razão social, fantasia ou CNPJ"
                  value={filtros.busca}
                  onChange={(e) => setFiltros((prev) => ({ ...prev, busca: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={filtros.status} onValueChange={(v) => setFiltros((prev) => ({ ...prev, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS">Todos</SelectItem>
                  <SelectItem value="ATIVA">Ativa</SelectItem>
                  <SelectItem value="INATIVA">Inativa</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            <Button variant="ghost" size="sm" onClick={limparFiltros}>Limpar filtros</Button>
          </div>
        </CardContent>
      </Card>

      {empresasFiltradas.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Building2 className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">Nenhuma empresa encontrada para os filtros atuais.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {empresasFiltradas.map((emp) => {
            const statusNormalizado = (emp.status || 'ATIVA').toUpperCase()

            return (
            <Card key={emp.id} className="h-full">
              <CardContent className="pt-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{emp.nome_fantasia || emp.razao_social || emp.nome}</p>
                    <p className="text-sm text-muted-foreground truncate">{emp.razao_social || emp.nome || 'Sem razão social'}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1"
                      onClick={() => navigate(`/ats/empresas/${emp.id}/editar`)}
                      disabled={!canEditEmpresa || deletingId === emp.id}
                    >
                      <Edit className="w-4 h-4" />
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteEmpresa(emp)}
                      disabled={!canDeleteEmpresa || deletingId === emp.id}
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Badge variant={statusNormalizado === 'ATIVA' ? 'default' : 'secondary'}>
                    {statusNormalizado}
                  </Badge>
                </div>

                <div className="text-sm text-muted-foreground space-y-1">
                  <p>CNPJ: {emp.cnpj || '—'}</p>
                  <p>E-mail: {emp.email || '—'}</p>
                  <p>Telefone: {emp.telefone || '—'}</p>
                  <p>
                    {emp.cidade || '—'}
                    {emp.estado ? `/${emp.estado}` : ''}
                  </p>
                </div>
              </CardContent>
            </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
