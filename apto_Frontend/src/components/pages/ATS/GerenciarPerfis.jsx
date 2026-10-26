import React, { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Checkbox } from '@/components/ui/checkbox'
import { Plus, Edit, Trash2, ArrowLeft, Save } from 'lucide-react'
import api from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'

const MODULO_LABELS = {
  vagas: 'Vagas',
  tags: 'Tags',
  fluxo_etapas: 'Fluxo de Etapas',
  modelos_mensagens: 'Modelos de Mensagens',
  candidatos: 'Candidatos',
  avaliacoes: 'Avaliações',
  empresas: 'Empresas',
  unidades: 'Unidades',
  usuarios: 'Usuários',
  dashboard: 'Dashboard',
  perfis: 'Perfis de Acesso',
  auditoria: 'Auditoria',
  fluxos: 'Fluxos',
  whatsapp: 'WhatsApp',
  acessos: 'Acessos',
  outros: 'Outros'
}

const ACAO_LABELS = {
  visualizar: 'Visualizar',
  criar: 'Criar',
  editar: 'Editar',
  excluir: 'Excluir',
  gerenciar: 'Gerenciar'
}

const getModuloPermissao = (codigo = '') => {
  const [modulo] = codigo.split('.')
  return modulo || 'outros'
}

const getNomePermissao = (permissao) => {
  if (permissao?.nome) return permissao.nome

  const [modulo, acao] = (permissao?.codigo || '').split('.')
  if (!modulo && !acao) return 'Permissão'

  const moduloLabel = MODULO_LABELS[modulo] || modulo || 'Módulo'
  const acaoLabel = ACAO_LABELS[acao] || acao || 'Ação'
  return `${acaoLabel} ${moduloLabel}`
}

export default function GerenciarPerfis() {
  const { toast } = useToast()
  const { hasPermission } = useAuth()
  const canGerenciarPerfis = hasPermission('acessos.gerenciar') || hasPermission('perfis.gerenciar')

  const [loading, setLoading] = useState(true)
  const [perfis, setPerfis] = useState([])
  const [permissoes, setPermissoes] = useState([])
  
  const [showing, setShowing] = useState('list') // 'list', 'create', 'edit'
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  
  const [formData, setFormData] = useState({
    codigo: '',
    nome: '',
    descricao: '',
    permissao_ids: []
  })

  useEffect(() => {
    loadDados()
  }, [])

  const loadDados = async () => {
    try {
      setLoading(true)

      const [perfisRes, permissoesRes] = await Promise.all([
        api.get('/perfis'),
        api.get('/permissoes')
      ])
      
      setPerfis(Array.isArray(perfisRes) ? perfisRes : [])
      setPermissoes(Array.isArray(permissoesRes) ? permissoesRes : [])
    } catch (err) {
      console.error('Erro ao carregar:', err)
      toast({
        title: 'Erro',
        description: 'Não foi possível carregar os dados',
        variant: 'destructive'
      })
    } finally {
      setLoading(false)
    }
  }

  const handleNovoClick = () => {
    if (!canGerenciarPerfis) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para criar perfis.', variant: 'destructive' })
      return
    }

    setFormData({ codigo: '', nome: '', descricao: '', permissao_ids: [] })
    setEditingId(null)
    setShowing('create')
  }

  const handleEditClick = async (id) => {
    if (!canGerenciarPerfis) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para editar perfis.', variant: 'destructive' })
      return
    }

    try {
      const perfil = await api.get(`/perfis/${id}`)
      setFormData({
        codigo: perfil.codigo,
        nome: perfil.nome,
        descricao: perfil.descricao || '',
        permissao_ids: perfil.permissoes.map(p => p.id)
      })
      setEditingId(id)
      setShowing('create')
    } catch (err) {
      toast({
        title: 'Erro',
        description: 'Não foi possível carregar o perfil',
        variant: 'destructive'
      })
    }
  }

  const handleSave = async () => {
    if (!canGerenciarPerfis) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para salvar perfis.', variant: 'destructive' })
      return
    }

    if (!formData.nome || !formData.codigo) {
      toast({
        title: 'Erro',
        description: 'Nome e código são obrigatórios',
        variant: 'destructive'
      })
      return
    }

    try {
      setSaving(true)
      
      if (editingId) {
        // Atualizar
        await api.put(`/perfis/${editingId}`, formData)
        toast({ title: 'Sucesso', description: 'Perfil atualizado com sucesso' })
      } else {
        // Criar
        await api.post('/perfis', formData)
        toast({ title: 'Sucesso', description: 'Perfil criado com sucesso' })
      }

      window.dispatchEvent(new CustomEvent('auth:refresh-permissions'))
      
      setShowing('list')
      await loadDados()
    } catch (err) {
      toast({
        title: 'Erro',
        description: err?.response?.data?.erro || 'Erro ao salvar',
        variant: 'destructive'
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    if (!canGerenciarPerfis) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para excluir perfis.', variant: 'destructive' })
      return
    }

    if (!window.confirm('Tem certeza que deseja deletar este perfil?')) return

    try {
      await api.delete(`/perfis/${id}`)
      toast({ title: 'Sucesso', description: 'Perfil deletado com sucesso' })
      window.dispatchEvent(new CustomEvent('auth:refresh-permissions'))
      await loadDados()
    } catch (err) {
      toast({
        title: 'Erro',
        description: 'Erro ao deletar perfil',
        variant: 'destructive'
      })
    }
  }

  const togglePermissao = (permissaoId) => {
    if (!canGerenciarPerfis) {
      return
    }

    setFormData(prev => ({
      ...prev,
      permissao_ids: prev.permissao_ids.includes(permissaoId)
        ? prev.permissao_ids.filter(id => id !== permissaoId)
        : [...prev.permissao_ids, permissaoId]
    }))
  }

  const permissoesAgrupadas = permissoes.reduce((acc, permissao) => {
    const modulo = getModuloPermissao(permissao.codigo)
    if (!acc[modulo]) acc[modulo] = []
    acc[modulo].push(permissao)
    return acc
  }, {})

  const modulosOrdenados = Object.keys(permissoesAgrupadas).sort((a, b) => {
    const aLabel = MODULO_LABELS[a] || a
    const bLabel = MODULO_LABELS[b] || b
    return aLabel.localeCompare(bLabel, 'pt-BR')
  })

  if (loading) {
    return <Skeleton className="h-96" />
  }

  // === Tela de Listagem ===
  if (showing === 'list') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Gerenciar Perfis de Acesso</h1>
            <p className="text-muted-foreground mt-1">
              Crie e configure perfis personalizados com permissões específicas
            </p>
          </div>
          <Button onClick={handleNovoClick} className="gap-2" disabled={!canGerenciarPerfis}>
            <Plus className="w-4 h-4" />
            Novo Perfil
          </Button>
        </div>

        {perfis.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center py-12">
              <p className="text-muted-foreground mb-4">Nenhum perfil criado ainda</p>
              <Button onClick={handleNovoClick} disabled={!canGerenciarPerfis}>Criar Primeiro Perfil</Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {perfis.map(perfil => (
              <Card key={perfil.id} className="hover:shadow-md transition">
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold">{perfil.nome}</h3>
                        <Badge variant="outline">{perfil.codigo}</Badge>
                      </div>
                      {perfil.descricao && (
                        <p className="text-sm text-muted-foreground mb-3">{perfil.descricao}</p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        {perfil.permissoes.map(perm => (
                          <Badge key={perm.id} variant="secondary" className="text-xs">
                            {perm.nome}
                          </Badge>
                        ))}
                        {perfil.permissoes.length === 0 && (
                          <span className="text-xs text-muted-foreground">Sem permissões</span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEditClick(perfil.id)}
                        disabled={!canGerenciarPerfis}
                        className="gap-1"
                      >
                        <Edit className="w-4 h-4" />
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDelete(perfil.id)}
                        disabled={!canGerenciarPerfis}
                        className="gap-1"
                      >
                        <Trash2 className="w-4 h-4" />
                        Deletar
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    )
  }

  // === Tela de Criar/Editar ===
  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={() => setShowing('list')} className="gap-2">
        <ArrowLeft className="w-4 h-4" />
        Voltar
      </Button>

      <div>
        <h1 className="text-3xl font-bold">
          {editingId ? 'Editar Perfil' : 'Novo Perfil'}
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Informações Básicas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="nome">Nome *</Label>
            <Input
              id="nome"
              placeholder="Ex: Gerente de Vagas"
              value={formData.nome}
              onChange={e => setFormData(prev => ({ ...prev, nome: e.target.value }))}
              disabled={saving || !canGerenciarPerfis}
            />
          </div>

          <div>
            <Label htmlFor="codigo">Código *</Label>
            <Input
              id="codigo"
              placeholder="Ex: GERENTE_VAGAS"
              value={formData.codigo}
              onChange={e => setFormData(prev => ({ ...prev, codigo: e.target.value.toUpperCase() }))}
              disabled={editingId ? true : saving || !canGerenciarPerfis}
              maxLength={50}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Identificador único (não pode ser alterado após criação)
            </p>
          </div>

          <div>
            <Label htmlFor="descricao">Descrição</Label>
            <textarea
              id="descricao"
              placeholder="Descreva o propósito deste perfil"
              value={formData.descricao}
              onChange={e => setFormData(prev => ({ ...prev, descricao: e.target.value }))}
              disabled={saving || !canGerenciarPerfis}
              className="w-full px-3 py-2 border rounded-md border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Permissões</CardTitle>
          <p className="text-sm text-muted-foreground">
            Selecione quais ações este perfil pode executar, agrupadas por módulo
          </p>
        </CardHeader>
        <CardContent>
          {permissoes.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma permissão disponível</p>
          ) : (
            <div className="space-y-4">
              {modulosOrdenados.map(modulo => {
                const permissoesDoModulo = [...permissoesAgrupadas[modulo]].sort((a, b) =>
                  getNomePermissao(a).localeCompare(getNomePermissao(b), 'pt-BR')
                )

                return (
                  <div key={modulo} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                        {MODULO_LABELS[modulo] || modulo}
                      </h3>
                      <Badge variant="outline" className="text-xs">
                        {permissoesDoModulo.length} permissões
                      </Badge>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {permissoesDoModulo.map(perm => (
                        <div key={perm.id} className="flex items-start gap-3 p-3 border rounded-lg hover:bg-gray-50">
                          <Checkbox
                            id={`perm-${perm.id}`}
                            checked={formData.permissao_ids.includes(perm.id)}
                            onCheckedChange={() => togglePermissao(perm.id)}
                            disabled={saving || !canGerenciarPerfis}
                          />
                          <label htmlFor={`perm-${perm.id}`} className="flex-1 cursor-pointer">
                            <p className="font-medium text-sm">{getNomePermissao(perm)}</p>
                            <p className="text-[11px] text-muted-foreground mb-1">{perm.codigo}</p>
                            {perm.descricao && (
                              <p className="text-xs text-muted-foreground">{perm.descricao}</p>
                            )}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button onClick={handleSave} disabled={saving || !canGerenciarPerfis} className="gap-2">
          <Save className="w-4 h-4" />
          {saving ? 'Salvando...' : 'Salvar Perfil'}
        </Button>
        <Button variant="outline" onClick={() => setShowing('list')} disabled={saving} className="gap-2">
          Cancelar
        </Button>
      </div>
    </div>
  )
}
