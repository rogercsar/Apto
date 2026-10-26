import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Checkbox } from '@/components/ui/checkbox'
import { ArrowLeft, Save, Plus, Trash2 } from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { useToast } from '@/hooks/use-toast'

const TIPOS_PERGUNTA = [
  { value: 'MULTIPLA_ESCOLHA', label: 'Múltipla escolha' },
  { value: 'VERDADEIRO_FALSO', label: 'Verdadeiro/Falso' },
  { value: 'ABERTA', label: 'Dissertativa / Aberta' },
]

const FORM_INICIAL = {
  titulo: '',
  descricao: '',
  tipo: 'OBJETIVA',
  status: 'ATIVA',
  tempo_limite: '',
  pontuacao_minima: 60,
  perguntas: [],
}

const createNovaPergunta = () => ({
  id: null,
  key: `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  texto: '',
  tipo: 'MULTIPLA_ESCOLHA',
  pontuacao: 1,
  justificativa: '',
  opcoes: [
    { key: `o_${Date.now()}_1`, texto: '', eh_correta: false },
    { key: `o_${Date.now()}_2`, texto: '', eh_correta: false },
  ],
})

export default function ProvaAvaliacaoEdicao() {
  const navigate = useNavigate()
  const { id } = useParams()
  const { hasPermission } = useAuth()
  const { empresaSelecionada } = useEmpresa()
  const { toast } = useToast()

  const isNovo = !id || id === 'novo'
  const canEdit = hasPermission('avaliacoes.editar')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(FORM_INICIAL)

  useEffect(() => {
    carregarDados()
  }, [id, empresaSelecionada])

  const carregarDados = async () => {
    try {
      setLoading(true)
      if (isNovo) {
        setForm(FORM_INICIAL)
        return
      }

      const prova = await api.getProva(Number(id), empresaSelecionada?.id)
      setForm({
        titulo: prova?.titulo || '',
        descricao: prova?.descricao || '',
        tipo: prova?.tipo || 'OBJETIVA',
        status: prova?.status || 'ATIVA',
        tempo_limite: prova?.tempo_limite ? Math.round(prova.tempo_limite / 60) : '',
        pontuacao_minima: prova?.pontuacao_minima ?? 60,
        perguntas: (prova?.perguntas || []).map((p) => ({
          id: p.id,
          key: `p_${p.id}`,
          texto: p.texto || '',
          tipo: p.tipo || 'MULTIPLA_ESCOLHA',
          pontuacao: p.pontuacao ?? 1,
          justificativa: p.justificativa || '',
          opcoes: (p.opcoes || []).map((o) => ({
            id: o.id,
            key: `o_${o.id}`,
            texto: o.texto || '',
            eh_correta: !!o.eh_correta,
          })),
        })),
      })
    } catch (err) {
      toast({ title: 'Erro', description: err?.message || 'Erro ao carregar prova.', variant: 'destructive' })
      navigate('/ats/provas')
    } finally {
      setLoading(false)
    }
  }

  const pontuacaoMaxima = useMemo(() => {
    return (form.perguntas || []).reduce((acc, p) => acc + Number(p.pontuacao || 0), 0)
  }, [form.perguntas])

  const atualizarPergunta = (idx, patch) => {
    setForm((prev) => {
      const perguntas = [...prev.perguntas]
      perguntas[idx] = { ...perguntas[idx], ...patch }
      return { ...prev, perguntas }
    })
  }

  const adicionarPergunta = () => {
    setForm((prev) => ({ ...prev, perguntas: [...prev.perguntas, createNovaPergunta()] }))
  }

  const removerPergunta = (idx) => {
    setForm((prev) => ({ ...prev, perguntas: prev.perguntas.filter((_, i) => i !== idx) }))
  }

  const adicionarOpcao = (idxPergunta) => {
    setForm((prev) => {
      const perguntas = [...prev.perguntas]
      const pergunta = perguntas[idxPergunta]
      pergunta.opcoes = [...(pergunta.opcoes || []), { key: `o_${Date.now()}`, texto: '', eh_correta: false }]
      return { ...prev, perguntas }
    })
  }

  const removerOpcao = (idxPergunta, idxOpcao) => {
    setForm((prev) => {
      const perguntas = [...prev.perguntas]
      const pergunta = perguntas[idxPergunta]
      pergunta.opcoes = (pergunta.opcoes || []).filter((_, i) => i !== idxOpcao)
      return { ...prev, perguntas }
    })
  }

  const atualizarOpcao = (idxPergunta, idxOpcao, patch) => {
    setForm((prev) => {
      const perguntas = [...prev.perguntas]
      const pergunta = { ...perguntas[idxPergunta] }
      const opcoes = [...(pergunta.opcoes || [])]
      opcoes[idxOpcao] = { ...opcoes[idxOpcao], ...patch }

      if (patch.eh_correta === true && ['MULTIPLA_ESCOLHA', 'VERDADEIRO_FALSO'].includes(pergunta.tipo)) {
        pergunta.opcoes = opcoes.map((op, i) => ({ ...op, eh_correta: i === idxOpcao }))
      } else {
        pergunta.opcoes = opcoes
      }

      perguntas[idxPergunta] = pergunta
      return { ...prev, perguntas }
    })
  }

  const handleSalvar = async () => {
    if (!canEdit) {
      toast({ title: 'Acesso negado', description: 'Sem permissao para editar provas.', variant: 'destructive' })
      return
    }

    const titulo = (form.titulo || '').trim()
    if (!titulo) {
      toast({ title: 'Campo obrigatorio', description: 'Titulo da prova e obrigatorio.', variant: 'destructive' })
      return
    }

    for (let i = 0; i < form.perguntas.length; i += 1) {
      const p = form.perguntas[i]
      if (!(p.texto || '').trim()) {
        toast({ title: 'Pergunta incompleta', description: `Preencha o texto da pergunta ${i + 1}.`, variant: 'destructive' })
        return
      }

      if (['MULTIPLA_ESCOLHA', 'VERDADEIRO_FALSO'].includes(p.tipo)) {
        const opcoesValidas = (p.opcoes || []).filter((o) => (o.texto || '').trim())
        const corretas = opcoesValidas.filter((o) => o.eh_correta)
        if (opcoesValidas.length < 2) {
          toast({ title: 'Pergunta objetiva', description: `A pergunta ${i + 1} precisa de pelo menos 2 opcoes.`, variant: 'destructive' })
          return
        }
        if (corretas.length !== 1) {
          toast({ title: 'Gabarito obrigatorio', description: `Marque exatamente 1 resposta correta na pergunta ${i + 1}.`, variant: 'destructive' })
          return
        }
      }
    }

    const payload = {
      titulo,
      descricao: form.descricao || null,
      tipo: form.tipo,
      status: form.status,
      tempo_limite: form.tempo_limite ? Number(form.tempo_limite) * 60 : null,
      pontuacao_minima: Number(form.pontuacao_minima || 0),
      perguntas: form.perguntas.map((p, idx) => ({
        id: p.id || undefined,
        texto: p.texto,
        tipo: p.tipo,
        pontuacao: Number(p.pontuacao || 0),
        justificativa: p.justificativa || null,
        ordem: idx + 1,
        opcoes: ['MULTIPLA_ESCOLHA', 'VERDADEIRO_FALSO'].includes(p.tipo)
          ? (p.opcoes || [])
              .filter((o) => (o.texto || '').trim())
              .map((o, opIdx) => ({
                id: o.id || undefined,
                texto: o.texto,
                eh_correta: !!o.eh_correta,
                ordem: opIdx + 1,
              }))
          : [],
      })),
    }

    try {
      setSaving(true)
      if (isNovo) {
        await api.createProva(payload, empresaSelecionada?.id)
        toast({ title: 'Sucesso', description: 'Prova criada com sucesso.' })
      } else {
        await api.updateProva(Number(id), payload, empresaSelecionada?.id)
        toast({ title: 'Sucesso', description: 'Prova atualizada com sucesso.' })
      }
      navigate('/ats/provas')
    } catch (err) {
      toast({ title: 'Erro ao salvar', description: err?.message || 'Falha ao salvar prova.', variant: 'destructive' })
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
          <h1 className="text-3xl font-bold">{isNovo ? 'Nova Prova' : 'Editar Prova'}</h1>
          <p className="text-muted-foreground mt-1">Configure perguntas, opcoes e gabarito da avaliacao.</p>
        </div>
        <Button variant="outline" className="gap-2" onClick={() => navigate('/ats/provas')}>
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dados Gerais</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Titulo *</Label>
              <Input value={form.titulo} onChange={(e) => setForm((prev) => ({ ...prev, titulo: e.target.value }))} />
            </div>

            <div>
              <Label>Tipo</Label>
              <Select value={form.tipo} onValueChange={(value) => setForm((prev) => ({ ...prev, tipo: value }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="OBJETIVA">Objetiva</SelectItem>
                  <SelectItem value="DESCRITIVA">Descritiva</SelectItem>
                  <SelectItem value="MIXTA">Mista</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>Descricao</Label>
            <Textarea value={form.descricao} onChange={(e) => setForm((prev) => ({ ...prev, descricao: e.target.value }))} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(value) => setForm((prev) => ({ ...prev, status: value }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ATIVA">Ativa</SelectItem>
                  <SelectItem value="PAUSADA">Pausada</SelectItem>
                  <SelectItem value="FINALIZADA">Finalizada</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Pontuacao minima (%)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={form.pontuacao_minima}
                onChange={(e) => setForm((prev) => ({ ...prev, pontuacao_minima: e.target.value }))}
              />
            </div>

            <div>
              <Label>Tempo limite (minutos)</Label>
              <Input
                type="number"
                min={0}
                value={form.tempo_limite}
                onChange={(e) => setForm((prev) => ({ ...prev, tempo_limite: e.target.value }))}
              />
            </div>
          </div>

          <p className="text-sm text-muted-foreground">Pontuacao maxima da prova: {pontuacaoMaxima}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Perguntas</CardTitle>
          <Button type="button" variant="outline" className="gap-2" onClick={adicionarPergunta}>
            <Plus className="w-4 h-4" />
            Adicionar pergunta
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {form.perguntas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma pergunta adicionada.</p>
          ) : (
            form.perguntas.map((p, idx) => {
              const isObjetiva = ['MULTIPLA_ESCOLHA', 'VERDADEIRO_FALSO'].includes(p.tipo)

              return (
                <div key={p.key || p.id || idx} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold">Pergunta {idx + 1}</h3>
                    <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => removerPergunta(idx)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  <div>
                    <Label>Texto *</Label>
                    <Textarea value={p.texto} onChange={(e) => atualizarPergunta(idx, { texto: e.target.value })} />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>Tipo</Label>
                      <Select value={p.tipo} onValueChange={(value) => atualizarPergunta(idx, { tipo: value })}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TIPOS_PERGUNTA.map((item) => (
                            <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label>Pontuacao</Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.5"
                        value={p.pontuacao}
                        onChange={(e) => atualizarPergunta(idx, { pontuacao: e.target.value })}
                      />
                    </div>
                  </div>

                  {!isObjetiva && (
                    <div>
                      <Label>Resposta esperada / Justificativa</Label>
                      <Textarea
                        value={p.justificativa || ''}
                        onChange={(e) => atualizarPergunta(idx, { justificativa: e.target.value })}
                      />
                    </div>
                  )}

                  {isObjetiva && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label>Opcoes de resposta</Label>
                        <Button type="button" variant="outline" size="sm" onClick={() => adicionarOpcao(idx)}>Adicionar opcao</Button>
                      </div>

                      {(p.opcoes || []).map((op, opIdx) => (
                        <div key={op.key || op.id || opIdx} className="flex items-center gap-3 border rounded p-2">
                          <Checkbox
                            checked={!!op.eh_correta}
                            onCheckedChange={(checked) => atualizarOpcao(idx, opIdx, { eh_correta: !!checked })}
                          />
                          <Input
                            value={op.texto}
                            placeholder={`Opcao ${opIdx + 1}`}
                            onChange={(e) => atualizarOpcao(idx, opIdx, { texto: e.target.value })}
                          />
                          <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => removerOpcao(idx, opIdx)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                      <p className="text-xs text-muted-foreground">Marque apenas uma opcao como correta.</p>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Button className="gap-2" onClick={handleSalvar} disabled={saving || !canEdit}>
          <Save className="w-4 h-4" />
          {saving ? 'Salvando...' : 'Salvar'}
        </Button>
        <Button variant="outline" onClick={() => navigate('/ats/provas')} disabled={saving}>Cancelar</Button>
      </div>
    </div>
  )
}
