import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Save, RotateCcw, AlertCircle } from 'lucide-react'
import api from '@/lib/api'
import { useToast } from '@/hooks/use-toast'

const PERFIS_DISPONIVEIS = {
  ADMIN: 'Administrador do Sistema',
  ADMINISTRADOR_ATS: 'Administrador ATS',
  DECISOR: 'Decisor',
  ANALISTA: 'Analista',
  CONVIDADO: 'Convidado',
  PROFISSIONAL: 'Profissional',
  RESPONSAVEL: 'Responsável',
}

const PERMISSOES_DISPONIVEIS = {
  // Usuários
  'usuarios.visualizar': 'Visualizar usuários',
  'usuarios.criar': 'Criar usuários',
  'usuarios.editar': 'Editar usuários',
  'usuarios.excluir': 'Excluir usuários',

  // Empresas
  'empresas.visualizar': 'Visualizar empresas',
  'empresas.editar': 'Editar empresas',

  // Unidades
  'unidades.visualizar': 'Visualizar unidades',
  'unidades.editar': 'Editar unidades',

  // Vagas
  'vagas.visualizar': 'Visualizar vagas',
  'vagas.criar': 'Criar vagas',
  'vagas.editar': 'Editar vagas',
  'vagas.excluir': 'Excluir vagas',

  // Modelos de Mensagens
  'modelos_mensagens.visualizar': 'Visualizar modelos de mensagens',
  'modelos_mensagens.criar': 'Criar modelos de mensagens',
  'modelos_mensagens.editar': 'Editar modelos de mensagens',
  'modelos_mensagens.excluir': 'Excluir modelos de mensagens',

  // Candidatos
  'candidatos.visualizar': 'Visualizar candidatos',
  'candidatos.editar': 'Editar candidatos',

  // Avaliações
  'avaliacoes.visualizar': 'Visualizar avaliações',
  'avaliacoes.editar': 'Editar avaliações',

  // Dashboard e Acesso
  'dashboard.visualizar': 'Visualizar dashboard',
  'acessos.gerenciar': 'Gerenciar perfis e permissões',
  'auditoria.visualizar': 'Visualizar auditoria de acesso',
}

export default function AcessoDetalhes() {
  const { usuarioId } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [usuario, setUsuario] = useState(null)

  const [perfisChecked, setPerfisChecked] = useState({})
  const [permissoesChecked, setPermissoesChecked] = useState({})
  const [empresasChecked, setEmpresasChecked] = useState({})
  const [unidadesChecked, setUnidadesChecked] = useState({})

  const [empresasList, setEmpresasList] = useState([])
  const [unidadesList, setUnidadesList] = useState([])

  useEffect(() => {
    loadDados()
  }, [usuarioId])

  const loadDados = async () => {
    try {
      setLoading(true)

      // Buscar dados do usuário
      const response = await api.get(`/acessos/usuarios/${usuarioId}`)
      setUsuario(response)

      // Inicializar checkboxes
      const perfisMap = {}
      response.perfis?.forEach(p => {
        perfisMap[p] = true
      })
      setPerfisChecked(perfisMap)

      const permissoesMap = {}
      response.permissoes?.forEach(p => {
        permissoesMap[p] = true
      })
      setPermissoesChecked(permissoesMap)

      const empresasMap = {}
      response.empresas?.forEach(e => {
        empresasMap[e.id] = true
      })
      setEmpresasChecked(empresasMap)

      const unidadesMap = {}
      response.unidades?.forEach(u => {
        unidadesMap[u.id] = true
      })
      setUnidadesChecked(unidadesMap)

      // Buscar listas de empresas e unidades
      const [empresas, unidades] = await Promise.all([
        api.get('/empresas'),
        api.get('/unidades'),
      ])
      setEmpresasList(Array.isArray(empresas) ? empresas : empresas?.empresas || [])
      setUnidadesList(Array.isArray(unidades) ? unidades : unidades?.unidades || [])
    } catch (err) {
      console.error('Erro ao carregar dados:', err)
      toast({
        title: 'Erro',
        description: 'Não foi possível carregar os dados do usuário',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    try {
      setSaving(true)

      // Preparar dados
      const perfis = Object.keys(perfisChecked).filter(k => perfisChecked[k])
      const permissoes = Object.keys(permissoesChecked).filter(k => permissoesChecked[k])
      const empresas = Object.keys(empresasChecked)
        .filter(k => empresasChecked[k])
        .map(Number)
      const unidades = Object.keys(unidadesChecked)
        .filter(k => unidadesChecked[k])
        .map(Number)

      // Salvar perfis
      if (perfis.length > 0 || Object.keys(perfisChecked).length > 0) {
        await api.put(`/acessos/usuarios/${usuarioId}/perfis`, { perfis })
      }

      // Salvar permissões
      if (permissoes.length > 0 || Object.keys(permissoesChecked).length > 0) {
        await api.put(`/acessos/usuarios/${usuarioId}/permissoes`, { permissoes })
      }

      // Salvar escopo (empresas e unidades)
      await api.put(`/acessos/usuarios/${usuarioId}/escopo`, {
        empresa_ids: empresas,
        unidade_ids: unidades,
      })

      toast({
        title: 'Sucesso',
        description: 'Acessos atualizados com sucesso',
      })

      // Recarregar dados
      await loadDados()
    } catch (err) {
      console.error('Erro ao salvar:', err)
      toast({
        title: 'Erro',
        description: 'Não foi possível salvar as alterações',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async () => {
    if (window.confirm('Descartar alterações?')) {
      await loadDados()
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

  if (!usuario) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
        <h2 className="text-xl font-bold mb-2">Usuário não encontrado</h2>
        <Button onClick={() => navigate('/ats/acessos')}>Voltar</Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={() => navigate('/ats/acessos')} className="gap-2">
        <ArrowLeft className="w-4 h-4" />
        Voltar
      </Button>

      <div>
        <h1 className="text-3xl font-bold">{usuario.nome}</h1>
        <p className="text-muted-foreground mt-1">{usuario.email}</p>
        <div className="flex gap-2 mt-3">
          <Badge variant="outline">{usuario.tipo_usuario}</Badge>
          {usuario.ativo ? (
            <Badge className="bg-green-100 text-green-700">Ativo</Badge>
          ) : (
            <Badge className="bg-red-100 text-red-700">Inativo</Badge>
          )}
        </div>
      </div>

      {/* Perfis */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Perfis de Acesso</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Object.entries(PERFIS_DISPONIVEIS).map(([codigo, nome]) => (
              <div key={codigo} className="flex items-center gap-3">
                <Checkbox
                  id={`perfil-${codigo}`}
                  checked={perfisChecked[codigo] || false}
                  onCheckedChange={checked => {
                    setPerfisChecked(prev => ({
                      ...prev,
                      [codigo]: checked,
                    }))
                  }}
                />
                <Label htmlFor={`perfil-${codigo}`} className="cursor-pointer flex-1">
                  <span className="font-medium">{codigo}</span>
                  <span className="text-muted-foreground ml-2">- {nome}</span>
                </Label>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Permissões Específicas */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Permissões Específicas</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(PERMISSOES_DISPONIVEIS).map(([codigo, nome]) => (
              <div key={codigo} className="flex items-center gap-3">
                <Checkbox
                  id={`permissao-${codigo}`}
                  checked={permissoesChecked[codigo] || false}
                  onCheckedChange={checked => {
                    setPermissoesChecked(prev => ({
                      ...prev,
                      [codigo]: checked,
                    }))
                  }}
                />
                <Label htmlFor={`permissao-${codigo}`} className="cursor-pointer flex-1">
                  <span className="text-sm">{nome}</span>
                </Label>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Escopo: Empresas */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Acesso a Empresas</CardTitle>
        </CardHeader>
        <CardContent>
          {empresasList.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma empresa configurada</p>
          ) : (
            <div className="space-y-3">
              {empresasList.map(empresa => (
                <div key={empresa.id} className="flex items-center gap-3">
                  <Checkbox
                    id={`empresa-${empresa.id}`}
                    checked={empresasChecked[empresa.id] || false}
                    onCheckedChange={checked => {
                      setEmpresasChecked(prev => ({
                        ...prev,
                        [empresa.id]: checked,
                      }))
                    }}
                  />
                  <Label htmlFor={`empresa-${empresa.id}`} className="cursor-pointer flex-1">
                    {empresa.nome || empresa.nome_fantasia}
                  </Label>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Escopo: Unidades */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Acesso a Unidades</CardTitle>
        </CardHeader>
        <CardContent>
          {unidadesList.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma unidade configurada</p>
          ) : (
            <div className="space-y-3">
              {unidadesList.map(unidade => (
                <div key={unidade.id} className="flex items-center gap-3">
                  <Checkbox
                    id={`unidade-${unidade.id}`}
                    checked={unidadesChecked[unidade.id] || false}
                    onCheckedChange={checked => {
                      setUnidadesChecked(prev => ({
                        ...prev,
                        [unidade.id]: checked,
                      }))
                    }}
                  />
                  <Label htmlFor={`unidade-${unidade.id}`} className="cursor-pointer flex-1">
                    {unidade.nome}
                  </Label>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Botões de Ação */}
      <div className="flex gap-3">
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          <Save className="w-4 h-4" />
          {saving ? 'Salvando...' : 'Salvar Alterações'}
        </Button>
        <Button variant="outline" onClick={handleReset} disabled={saving} className="gap-2">
          <RotateCcw className="w-4 h-4" />
          Descartar Alterações
        </Button>
      </div>
    </div>
  )
}
