import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Key, Plus, Edit, Search, ChevronLeft, ChevronRight } from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'

export default function GerenciarAcessos() {
  const { hasPermission } = useAuth()
  const navigate = useNavigate()
  const canGerenciarAcessos = hasPermission('acessos.gerenciar') || hasPermission('perfis.gerenciar')

  const [loading, setLoading] = useState(true)
  const [usuarios, setUsuarios] = useState([])
  const [total, setTotal] = useState(0)
  const [pagina, setPagina] = useState(1)
  const [filtros, setFiltros] = useState({
    busca: '',
    tipo_usuario: '',
  })
  const [perPage] = useState(15)

  const tiposUsuario = [
    'SUPERADMIN',
    'ADMIN',
    'ADMINISTRADOR_ATS',
    'DECISOR',
    'ANALISTA',
    'CONVIDADO',
    'PROFISSIONAL',
    'RESPONSAVEL',
  ]

  useEffect(() => {
    loadUsuarios()
  }, [pagina, filtros])

  const loadUsuarios = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: pagina,
        per_page: perPage,
        ...(filtros.busca && { busca: filtros.busca }),
        ...(filtros.tipo_usuario && { tipo_usuario: filtros.tipo_usuario }),
      })

      const response = await api.get(`/acessos/usuarios?${params}`)
      setUsuarios(response.usuarios || [])
      setTotal(response.total || 0)
    } catch (err) {
      console.error('Erro ao carregar usuários:', err)
      setUsuarios([])
    } finally {
      setLoading(false)
    }
  }

  const handleFiltroChange = (key, value) => {
    setFiltros(prev => ({ ...prev, [key]: value }))
    setPagina(1)
  }

  const limparFiltros = () => {
    setFiltros({ busca: '', tipo_usuario: '' })
    setPagina(1)
  }

  const totalPaginas = Math.ceil(total / perPage)

  const getPerfisColor = (count) => {
    if (count === 0) return 'bg-gray-100 text-gray-700'
    if (count <= 2) return 'bg-blue-100 text-blue-700'
    return 'bg-green-100 text-green-700'
  }

  if (loading && usuarios.length === 0) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map(i => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Key className="w-8 h-8" />
            Gerenciar Acessos
          </h1>
          <p className="text-muted-foreground mt-1">
            Configure perfis, permissões e escopos de acesso para cada usuário (incluindo modelos de mensagens)
          </p>
        </div>
        <Button onClick={() => navigate('/ats/acessos-copiar')} variant="outline" className="gap-2" disabled={!canGerenciarAcessos}>
          <Key className="w-4 h-4" />
          Copiar Acessos
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filtros e Busca</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2">
              <Label>Buscar usuário</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Nome, email ou CPF"
                  value={filtros.busca}
                  onChange={e => handleFiltroChange('busca', e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label>Tipo de Usuário</Label>
              <Select value={filtros.tipo_usuario} onValueChange={v => handleFiltroChange('tipo_usuario', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  {tiposUsuario.map(tipo => (
                    <SelectItem key={tipo} value={tipo}>
                      {tipo.replace(/_/g, ' ')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end gap-2">
              <Button variant="outline" onClick={limparFiltros} className="w-full">
                Limpar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Usuários ({total})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {usuarios.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground mb-4">Nenhum usuário encontrado</p>
            </div>
          ) : (
            <div className="space-y-2">
              {usuarios.map(usuario => (
                <div
                  key={usuario.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <div>
                        <h3 className="font-semibold">{usuario.nome}</h3>
                        <p className="text-sm text-muted-foreground">{usuario.email}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-3">
                      <Badge variant="outline">{usuario.tipo_usuario}</Badge>
                      {usuario.ativo ? (
                        <Badge className="bg-green-100 text-green-700">Ativo</Badge>
                      ) : (
                        <Badge className="bg-red-100 text-red-700">Inativo</Badge>
                      )}
                      <Badge className={getPerfisColor(usuario.perfis.length)}>
                        {usuario.perfis.length} perfil(is)
                      </Badge>
                      <Badge variant="secondary">
                        {usuario.permissoes?.length || 0} permissão(ões)
                      </Badge>
                    </div>
                  </div>

                  <Button
                    size="sm"
                    onClick={() => navigate(`/ats/acessos/${usuario.id}`)}
                    disabled={!canGerenciarAcessos}
                    className="gap-2"
                  >
                    <Edit className="w-4 h-4" />
                    Editar
                  </Button>
                </div>
              ))}
            </div>
          )}

          {totalPaginas > 1 && (
            <div className="flex items-center justify-between mt-6 pt-4 border-t">
              <p className="text-sm text-muted-foreground">
                Página {pagina} de {totalPaginas}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPagina(p => Math.max(1, p - 1))}
                  disabled={pagina === 1}
                  className="gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPagina(p => Math.min(totalPaginas, p + 1))}
                  disabled={pagina === totalPaginas}
                  className="gap-1"
                >
                  Próximo
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
