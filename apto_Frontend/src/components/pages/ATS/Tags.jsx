import React, { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Search, Plus, Edit, Trash2, Tags, Save, X } from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { useToast } from '@/hooks/use-toast'

const FORM_INICIAL = {
  nome: '',
  descricao: '',
}

const extrairKeywords = (descricao) => {
  if (!descricao) return []
  return descricao
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export default function TagsPage() {
  const { hasPermission } = useAuth()
  const { empresaSelecionada } = useEmpresa()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [loadingForm, setLoadingForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [tags, setTags] = useState([])
  const [busca, setBusca] = useState('')
  const [form, setForm] = useState(FORM_INICIAL)
  const [modoFormulario, setModoFormulario] = useState(null)

  const canCreateTag = hasPermission('vagas.criar') || hasPermission('vagas.editar')
  const canEditTag = hasPermission('vagas.editar')
  const canDeleteTag = hasPermission('vagas.excluir') || hasPermission('vagas.editar')

  useEffect(() => {
    loadTags()
  }, [empresaSelecionada?.id])

  const loadTags = async () => {
    try {
      setLoading(true)
      const filtros = {}
      if (empresaSelecionada?.id) filtros.empresa_id = empresaSelecionada.id
      const data = await api.getTags(filtros)
      const lista = Array.isArray(data) ? data : data?.tags || []
      setTags(lista)
    } catch (err) {
      console.error('Erro ao carregar tags:', err)
      setTags([])
      toast({ title: 'Erro', description: err?.message || 'Erro ao carregar tags.', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  const tagsFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (!termo) return tags

    return tags.filter((tag) => {
      const nome = (tag.nome || '').toLowerCase()
      const descricao = (tag.descricao || '').toLowerCase()
      return nome.includes(termo) || descricao.includes(termo)
    })
  }, [tags, busca])

  const limparFormulario = () => {
    setForm(FORM_INICIAL)
    setEditingId(null)
    setModoFormulario(null)
    setLoadingForm(false)
  }

  const handleNovo = () => {
    if (!canCreateTag) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para criar grupos de tags.', variant: 'destructive' })
      return
    }

    setEditingId(null)
    setForm(FORM_INICIAL)
    setModoFormulario('novo')
  }

  const handleEditar = async (tag) => {
    if (!canEditTag) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para editar tags.', variant: 'destructive' })
      return
    }

    try {
      setLoadingForm(true)
      const queryParams = {}
      if (empresaSelecionada?.id) queryParams.empresa_id = empresaSelecionada.id
      const response = await api.getTag(tag.id, queryParams)
      const tagAtual = response?.id ? response : tag

      setEditingId(tagAtual.id)
      setForm({
        nome: tagAtual.nome || '',
        descricao: tagAtual.descricao || '',
      })
      setModoFormulario('editar')
    } catch (err) {
      toast({ title: 'Erro ao carregar grupo', description: err?.message || 'Erro ao carregar grupo de tags.', variant: 'destructive' })
    } finally {
      setLoadingForm(false)
    }
  }

  const handleSalvar = async () => {
    const nome = form.nome.trim()
    const descricao = form.descricao.trim()
    const keywords = extrairKeywords(descricao)

    if (!editingId && !canCreateTag) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para criar tags.', variant: 'destructive' })
      return
    }

    if (editingId && !canEditTag) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para editar tags.', variant: 'destructive' })
      return
    }

    if (!nome) {
      toast({ title: 'Campo obrigatório', description: 'Preencha o nome da tag.', variant: 'destructive' })
      return
    }

    if (!descricao || keywords.length === 0) {
      toast({ title: 'Palavras-chave obrigatórias', description: 'Informe a descrição com palavras-chave separadas por vírgula.', variant: 'destructive' })
      return
    }

    try {
      setSaving(true)
      const payload = { nome, descricao }
      if (empresaSelecionada?.id) {
        payload.empresa_id = empresaSelecionada.id
      }

      if (editingId) {
        await api.updateTag(editingId, payload)
        toast({ title: 'Sucesso', description: 'Tag atualizada com sucesso.' })
      } else {
        await api.createTag(payload)
        toast({ title: 'Sucesso', description: 'Tag criada com sucesso.' })
      }

      limparFormulario()
      await loadTags()
    } catch (err) {
      toast({ title: 'Erro ao salvar', description: err?.message || 'Erro ao salvar tag.', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  const handleExcluir = async (tag) => {
    if (!canDeleteTag) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para excluir tags.', variant: 'destructive' })
      return
    }

    if (!window.confirm(`Tem certeza que deseja excluir a tag ${tag.nome}?`)) return

    try {
      setDeletingId(tag.id)
      const queryParams = {}
      if (empresaSelecionada?.id) queryParams.empresa_id = empresaSelecionada.id
      await api.deleteTag(tag.id, queryParams)
      toast({ title: 'Sucesso', description: 'Tag excluída com sucesso.' })
      if (editingId === tag.id) {
        limparFormulario()
      }
      await loadTags()
    } catch (err) {
      toast({ title: 'Erro ao excluir', description: err?.message || 'Erro ao excluir tag.', variant: 'destructive' })
    } finally {
      setDeletingId(null)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  const keywordsPreview = extrairKeywords(form.descricao)

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Grupos de Tags</h1>
          <p className="text-muted-foreground mt-1">Cadastre grupos como Vendedor, Psicólogo ou Comercial e concentre na descrição todas as palavras-chave desse perfil.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="w-fit">
            {tags.length} grupo{tags.length === 1 ? '' : 's'} cadastrado{tags.length === 1 ? '' : 's'}
          </Badge>
          {!modoFormulario && (
            <Button className="gap-2" onClick={handleNovo} disabled={!canCreateTag}>
              <Plus className="w-4 h-4" />
              Novo grupo
            </Button>
          )}
        </div>
      </div>

      {modoFormulario && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <div>
              <div className="flex items-center gap-2">
                {editingId ? (
                  <>
                    <Edit className="w-5 h-5" />
                    <CardTitle>Editar Grupo de Tags</CardTitle>
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5" />
                    <CardTitle>Criar Novo Grupo</CardTitle>
                  </>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {editingId ? 'Modifique as informações do grupo' : 'Preencha os dados para criar um novo grupo de tags'}
              </p>
            </div>
            <Button variant="ghost" size="sm" className="gap-2" onClick={limparFormulario}>
              <X className="w-4 h-4" />
              Cancelar
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {loadingForm ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-10 w-48" />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label>Nome do grupo</Label>
                    <Input
                      placeholder="Ex.: Vendedor, Psicólogo, SDR"
                      value={form.nome}
                      onChange={(e) => setForm((prev) => ({ ...prev, nome: e.target.value }))}
                      disabled={saving}
                    />
                  </div>
                  <div>
                    <Label>Quantidade de palavras-chave</Label>
                    <div className="h-10 px-3 rounded-md border bg-muted/30 flex items-center text-sm text-muted-foreground">
                      {keywordsPreview.length} palavra{keywordsPreview.length === 1 ? '' : 's'}-chave detectada{keywordsPreview.length === 1 ? '' : 's'}
                    </div>
                  </div>
                </div>

                <div>
                  <Label>Descrição com palavras-chave</Label>
                  <Textarea
                    placeholder="Separe por vírgula. Ex.: vendas, prospecção, crm, atendimento ao cliente"
                    value={form.descricao}
                    onChange={(e) => setForm((prev) => ({ ...prev, descricao: e.target.value }))}
                    disabled={saving}
                    className="min-h-28"
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Cada grupo funciona como um perfil. Exemplo: grupo Vendedor com todas as tags relacionadas a vendedor.
                  </p>
                </div>

                {keywordsPreview.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {keywordsPreview.map((keyword) => (
                      <Badge key={keyword} variant="secondary">{keyword}</Badge>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <Button className="gap-2" onClick={handleSalvar} disabled={saving || (!editingId && !canCreateTag) || (editingId && !canEditTag)}>
                    {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    {editingId ? 'Salvar alterações' : 'Criar grupo'}
                  </Button>
                  <Button variant="outline" onClick={limparFormulario} disabled={saving}>
                    Cancelar
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {!modoFormulario && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Tags className="w-5 h-5 text-muted-foreground" />
              <CardTitle>Visualizar Grupos Cadastrados</CardTitle>
            </div>
          </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Buscar grupo</Label>
            <div className="relative mt-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Busque por nome do grupo ou palavras-chave"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
          </div>

          {tagsFiltradas.length === 0 ? (
            <div className="text-center py-10">
              <Tags className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
              <p className="text-muted-foreground">Nenhum grupo de tags encontrado.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {tagsFiltradas.map((tag) => {
                const keywords = Array.isArray(tag.keywords) && tag.keywords.length > 0
                  ? tag.keywords
                  : extrairKeywords(tag.descricao)

                return (
                  <Card key={tag.id} className="border-dashed hover:border-solid hover:shadow-md transition-all">
                    <CardContent className="pt-4 space-y-4">
                      <div className="space-y-1">
                        <p className="font-semibold text-lg">{tag.nome}</p>
                        <p className="text-sm text-muted-foreground">
                          {keywords.length} palavra{keywords.length === 1 ? '' : 's'}-chave
                        </p>
                      </div>

                      <div className="bg-muted/40 rounded-md p-3 border border-dashed border-muted-foreground/20">
                        <p className="text-sm text-foreground/75 whitespace-pre-wrap line-clamp-3">{tag.descricao}</p>
                      </div>

                      {keywords.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Palavras-chave</p>
                          <div className="flex flex-wrap gap-2">
                            {keywords.map((keyword) => (
                              <Badge key={`${tag.id}-${keyword}`} variant="secondary" className="text-xs">
                                {keyword}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex gap-2 pt-3 border-t">
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-2 flex-1"
                          onClick={() => handleEditar(tag)}
                          disabled={!canEditTag || deletingId === tag.id}
                        >
                          <Edit className="w-4 h-4" />
                          Editar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleExcluir(tag)}
                          disabled={!canDeleteTag || deletingId === tag.id}
                          title="Excluir grupo"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
      )}
    </div>
  )
}