import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Save, MessageSquareText } from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { useToast } from '@/hooks/use-toast'

const FORM_INICIAL = {
  nome: '',
  status: 'ATIVO',
  descricao: '',
}

const toFriendlyTagSyntax = (texto = '') => {
  return String(texto).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, '#$1')
}

const extractTags = (texto) => {
  if (!texto) return []
  const regex = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}|(?<![a-zA-Z0-9_])#([a-zA-Z][a-zA-Z0-9_]*)/g
  const tags = []
  let match = regex.exec(texto)
  while (match) {
    const chave = (match[1] || match[2] || '').trim()
    if (chave) tags.push(chave)
    match = regex.exec(texto)
  }
  return [...new Set(tags)]
}

export default function ModeloMensagemEdicao() {
  const navigate = useNavigate()
  const { id } = useParams()
  const { hasPermission } = useAuth()
  const { empresaSelecionada } = useEmpresa()
  const { toast } = useToast()

  const isNovo = !id || id === 'novo'

  const canCreate =
    hasPermission('modelos_mensagens.criar') ||
    hasPermission('modelos_mensagens.editar')
  const canEdit = hasPermission('modelos_mensagens.editar')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [tagsDisponiveis, setTagsDisponiveis] = useState([])
  const [form, setForm] = useState(FORM_INICIAL)

  useEffect(() => {
    carregarDados()
  }, [id, empresaSelecionada?.id])

  const carregarDados = async () => {
    try {
      setLoading(true)

      const queryParams = {}
      if (empresaSelecionada?.id) queryParams.empresa_id = empresaSelecionada.id

      try {
        const tagsData = await api.getTagsDisponiveisModeloMensagem(queryParams)
        setTagsDisponiveis(tagsData?.tags || [])
      } catch {
        setTagsDisponiveis([])
      }

      if (isNovo) {
        setForm(FORM_INICIAL)
        return
      }

      const modelo = await api.getModeloMensagem(Number(id), queryParams)
      setForm({
        nome: modelo?.nome || '',
        status: (modelo?.status || 'ATIVO').toUpperCase(),
        descricao: toFriendlyTagSyntax(modelo?.descricao || ''),
      })
    } catch (err) {
      toast({ title: 'Erro', description: err?.message || 'Erro ao carregar modelo.', variant: 'destructive' })
      navigate('/ats/modelos-mensagens')
    } finally {
      setLoading(false)
    }
  }

  const tagsDetectadas = useMemo(() => extractTags(form.descricao), [form.descricao])

  const handleSalvar = async () => {
    if (isNovo && !canCreate) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para criar modelos.', variant: 'destructive' })
      return
    }

    if (!isNovo && !canEdit) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para editar modelos.', variant: 'destructive' })
      return
    }

    const nome = (form.nome || '').trim()
    const descricao = (form.descricao || '').trim()

    if (!nome) {
      toast({ title: 'Campo obrigatório', description: 'Preencha o nome do modelo.', variant: 'destructive' })
      return
    }

    if (!descricao) {
      toast({ title: 'Campo obrigatório', description: 'Preencha a descrição/corpo da mensagem.', variant: 'destructive' })
      return
    }

    const payload = {
      nome,
      status: (form.status || 'ATIVO').toUpperCase(),
      descricao,
    }
    
    if (empresaSelecionada?.id) {
      payload.empresa_id = empresaSelecionada.id
    }

    try {
      setSaving(true)
      if (isNovo) {
        await api.createModeloMensagem(payload)
        toast({ title: 'Sucesso', description: 'Modelo criado com sucesso.' })
      } else {
        await api.updateModeloMensagem(Number(id), payload)
        toast({ title: 'Sucesso', description: 'Modelo atualizado com sucesso.' })
      }
      navigate('/ats/modelos-mensagens')
    } catch (err) {
      toast({ title: 'Erro ao salvar', description: err?.message || 'Erro ao salvar modelo.', variant: 'destructive' })
    } finally {
      setSaving(false)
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
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{isNovo ? 'Novo Modelo de Mensagem' : 'Editar Modelo de Mensagem'}</h1>
          <p className="text-muted-foreground mt-1">Use placeholders no formato #candidato_nome para substituir automaticamente.</p>
        </div>
        <Button variant="outline" className="gap-2" onClick={() => navigate('/ats/modelos-mensagens')}>
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </Button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Dados do Modelo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Nome *</Label>
                <Input
                  placeholder="Ex.: Convite para entrevista"
                  value={form.nome}
                  onChange={(e) => setForm((prev) => ({ ...prev, nome: e.target.value }))}
                  disabled={saving}
                />
              </div>

              <div>
                <Label>Status *</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => setForm((prev) => ({ ...prev, status: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ATIVO">Ativo</SelectItem>
                    <SelectItem value="INATIVO">Inativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Descrição / Corpo da Mensagem *</Label>
              <Textarea
                className="min-h-56"
                placeholder="Ola #candidato_nome, sua candidatura para #vaga_titulo foi atualizada para #etapa_atual_nome."
                value={form.descricao}
                onChange={(e) => setForm((prev) => ({ ...prev, descricao: e.target.value }))}
                disabled={saving}
              />
            </div>

            <div className="flex gap-2">
              <Button className="gap-2" onClick={handleSalvar} disabled={saving}>
                <Save className="w-4 h-4" />
                {saving ? 'Salvando...' : 'Salvar'}
              </Button>
              <Button variant="outline" onClick={() => navigate('/ats/modelos-mensagens')} disabled={saving}>
                Cancelar
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tags no texto</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {tagsDetectadas.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma tag detectada no corpo.</p>
            ) : (
              <div className="flex flex-wrap gap-1">
                {tagsDetectadas.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-[10px]">{`#${tag}`}</Badge>
                ))}
              </div>
            )}

            <div className="pt-2 border-t">
              <p className="text-xs font-medium text-muted-foreground mb-2">Tags disponiveis</p>
              {tagsDisponiveis.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nao foi possivel carregar as tags sugeridas.</p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {tagsDisponiveis.map((tag) => (
                    <Badge key={tag} variant="outline" className="text-[10px]">{`#${tag}`}</Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 border-t text-xs text-muted-foreground flex items-start gap-2">
              <MessageSquareText className="w-4 h-4 mt-0.5" />
              <p>As tags serao substituidas automaticamente com dados de candidato, vaga e candidatura no envio/renderizacao. O formato legado {'{{tag}}'} tambem continua funcionando.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
