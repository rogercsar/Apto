import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import {
  Plus, Edit, Trash2, GripVertical, GitBranch, Save, X, ArrowUp, ArrowDown
} from 'lucide-react'
import api from '@/lib/api'
import { useEmpresa } from '@/contexts/EmpresaContext'

const ETAPAS_PADRAO = [
  'Triagem de currículos', 'Entrevista com o RH', 'Teste Técnico', 'Prova Técnica', 'Entrevista com o gestor',
  'Proposta', 'Admissão'
]

const MAPA_TIPO_ETAPA = {
  'Triagem de currículos': 'TRIAGEM',
  'Entrevista com o RH': 'ENTREVISTA_RH',
  'Entrevista com o gestor': 'ENTREVISTA_GESTOR',
  'Teste Técnico': 'TESTE_TECNICO',
  'Prova Técnica': 'TESTE_TECNICO',
  'Proposta': 'PROPOSTA',
  'Admissão': 'ADMISSAO'
}

export default function FluxoEtapas() {
  const { empresaSelecionada, unidadesAcesso } = useEmpresa()
  const [fluxos, setFluxos] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingFluxo, setEditingFluxo] = useState(null)
  const [form, setForm] = useState({
    nome: '',
    descricao: '',
    status: 'ATIVO',
    empresa_filial_id: '',
    etapas: [],
  })

  const unidadesFiltradas = React.useMemo(() => {
    if (!empresaSelecionada) return []
    return (unidadesAcesso || []).filter(u => u.empresa_pai_id === empresaSelecionada.id || u.id === empresaSelecionada.id)
  }, [unidadesAcesso, empresaSelecionada])
  const [subEtapaModalOpen, setSubEtapaModalOpen] = useState(false)
  const [activeEtapaIdx, setActiveEtapaIdx] = useState(null)
  const [provas, setProvas] = useState([])
  const [avaliacoes, setAvaliacoes] = useState([])
  const [newSubEtapaNome, setNewSubEtapaNome] = useState('')

  useEffect(() => {
    if (empresaSelecionada?.id) {
      loadFluxos()
    } else {
      setFluxos([])
      setLoading(false)
    }
  }, [empresaSelecionada?.id])

  const loadFluxos = async () => {
    try {
      setLoading(true)
      const filtros = {}
      if (empresaSelecionada?.id) filtros.empresa_id = empresaSelecionada.id
      const data = await api.getFluxosEtapas(filtros)
      setFluxos(Array.isArray(data) ? data : data?.fluxos || [])
    } catch (err) {
      console.error('Erro ao carregar fluxos:', err)
      setFluxos([])
    } finally {
      setLoading(false)
    }
  }

  const loadProvasEAvaliacoes = async () => {
    try {
      if (!empresaSelecionada?.id) return
      const [provasData, avaliacoesData] = await Promise.all([
        api.getProvas(empresaSelecionada.id),
        api.getAvaliacoes({ empresa_id: empresaSelecionada.id })
      ])
      setProvas(Array.isArray(provasData) ? provasData : (provasData?.provas || []))
      setAvaliacoes(Array.isArray(avaliacoesData) ? avaliacoesData : (avaliacoesData?.avaliacoes || []))
    } catch (err) {
      console.error('Erro ao carregar provas/avaliações:', err)
    }
  }

  const openCreate = () => {
    setEditingFluxo(null)
    setForm({ nome: '', descricao: '', status: 'ATIVO', empresa_filial_id: '', etapas: [] })
    setSaving(false)
    setDialogOpen(true)
  }

  const openEdit = async (fluxo) => {
    try {
      const queryParams = {}
      if (empresaSelecionada?.id) {
        queryParams.empresa_id = empresaSelecionada.id
      }
      const data = await api.getFluxoEtapas(fluxo.id, queryParams)
      setEditingFluxo(data)
      // Normalizar etapas: garantir que todas sejam objetos com campo nome
      const etapasNormalizadas = (data.etapas || []).map(e => {
        if (typeof e === 'string') {
          return {
            nome: e,
            descricao: '',
            responsavel: '',
            tipo_etapa: ETAPAS_PADRAO.includes(e) ? 'PADRAO' : 'PERSONALIZADA',
          }
        } else if (e && typeof e === 'object') {
          // Backend usa 'titulo', frontend usa 'nome'
          const nomeEtapa = e.nome || e.titulo || ''
          let subEtapasParsed = []
          try {
            if (e.sub_etapas) {
              subEtapasParsed = typeof e.sub_etapas === 'string' ? JSON.parse(e.sub_etapas) : e.sub_etapas
            }
          } catch (err) {
            console.error('Erro ao parsear sub_etapas:', err)
          }

          return {
            nome: nomeEtapa,
            descricao: e.descricao || '',
            responsavel: e.responsavel || e.responsavel_tipo || '',
            tipo_etapa: e.tipo_etapa || (ETAPAS_PADRAO.includes(nomeEtapa) ? 'PADRAO' : 'PERSONALIZADA'),
            sub_etapas: Array.isArray(subEtapasParsed) ? subEtapasParsed : [],
          }
        }
        return { nome: '', descricao: '', responsavel: '', tipo_etapa: 'PERSONALIZADA' }
      })
      setForm({
        nome: data.nome || '',
        descricao: data.descricao || '',
        status: data.status || 'ATIVO',
        empresa_filial_id: data.empresa_filial_id ? String(data.empresa_filial_id) : '',
        etapas: etapasNormalizadas,
      })
      setDialogOpen(true)
    } catch (err) {
      console.error('Erro ao carregar fluxo:', err)
    }
  }

  const handleSave = async () => {
    if (!form.nome || form.nome.trim() === '') {
      alert('Nome do fluxo é obrigatório')
      return
    }

    try {
      setSaving(true)
      const payload = {
        ...form,
        empresa_filial_id: form.empresa_filial_id ? parseInt(form.empresa_filial_id, 10) : null,
        etapas: form.etapas.map((e, idx) => ({
          tipo_etapa: e.tipo_etapa || 'PERSONALIZADA',
          ordem: idx + 1,
          titulo: e.nome || '',  // Backend espera 'titulo'
          descricao: e.descricao || '',
          responsavel_tipo: e.responsavel || '',  // Backend usa 'responsavel_tipo'
          duracao_estimada: e.duracao_estimada || null,
          sub_etapas: e.sub_etapas || [],
        })),
      }
      
      if (empresaSelecionada?.id) {
        payload.empresa_id = empresaSelecionada.id
      }

      if (editingFluxo) {
        await api.updateFluxoEtapas(editingFluxo.id, payload)
      } else {
        await api.createFluxoEtapas(payload)
      }
      setDialogOpen(false)
      setEditingFluxo(null)
      setForm({ nome: '', descricao: '', status: 'ATIVO', empresa_filial_id: '', etapas: [] })
      await loadFluxos()
    } catch (err) {
      console.error('Erro ao salvar fluxo:', err)
      alert(`Erro ao salvar fluxo: ${err?.message || 'Erro desconhecido'}`)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Tem certeza que deseja excluir este fluxo?')) return
    try {
      await api.deleteFluxoEtapas(id)
      loadFluxos()
    } catch (err) {
      console.error('Erro ao excluir fluxo:', err)
    }
  }

  const addEtapa = (nome = '') => {
    setForm(prev => ({
      ...prev,
      etapas: [
        ...prev.etapas,
        {
          nome: nome || '',
          descricao: '',
          responsavel: '',
          tipo_etapa: nome ? (MAPA_TIPO_ETAPA[nome] || 'PERSONALIZADA') : 'PERSONALIZADA',
          sub_etapas: [],
        },
      ],
    }))
  }

  const removeEtapa = (idx) => {
    setForm(prev => ({
      ...prev,
      etapas: prev.etapas.filter((_, i) => i !== idx),
    }))
  }

  const moveEtapa = (idx, dir) => {
    const newIdx = idx + dir
    if (newIdx < 0 || newIdx >= form.etapas.length) return
    const updated = [...form.etapas]
    const temp = updated[idx]
    updated[idx] = updated[newIdx]
    updated[newIdx] = temp
    setForm(prev => ({ ...prev, etapas: updated }))
  }

  const updateEtapa = (idx, field, value) => {
    setForm(prev => {
      const updated = [...prev.etapas]
      updated[idx] = { ...updated[idx], [field]: value }
      return { ...prev, etapas: updated }
    })
  }

  const addSubEtapa = (etapaIdx) => {
    setActiveEtapaIdx(etapaIdx)
    setNewSubEtapaNome('')
    loadProvasEAvaliacoes()
    setSubEtapaModalOpen(true)
  }

  const confirmAddSubEtapa = (titulo, metadata = {}) => {
    if (!titulo || titulo.trim() === '') return

    setForm(prev => {
      const updated = [...prev.etapas]
      const etapa = { ...updated[activeEtapaIdx] }
      const currentSubEtapas = Array.isArray(etapa.sub_etapas) ? etapa.sub_etapas : []
      etapa.sub_etapas = [...currentSubEtapas, { 
        titulo, 
        obrigatorio: false,
        ...metadata
      }]
      updated[activeEtapaIdx] = etapa
      return { ...prev, etapas: updated }
    })
    setSubEtapaModalOpen(false)
  }

  const removeSubEtapa = (etapaIdx, subIdx) => {
    setForm(prev => {
      const updated = [...prev.etapas]
      const etapa = { ...updated[etapaIdx] }
      const currentSubEtapas = Array.isArray(etapa.sub_etapas) ? etapa.sub_etapas : []
      etapa.sub_etapas = currentSubEtapas.filter((_, i) => i !== subIdx)
      updated[etapaIdx] = etapa
      return { ...prev, etapas: updated }
    })
  }

  const updateSubEtapa = (etapaIdx, subIdx, field, value) => {
    setForm(prev => {
      const updated = [...prev.etapas]
      const etapa = { ...updated[etapaIdx] }
      const subEtapas = Array.isArray(etapa.sub_etapas) ? [...etapa.sub_etapas] : []
      if (subEtapas[subIdx]) {
        subEtapas[subIdx] = { ...subEtapas[subIdx], [field]: value }
      }
      etapa.sub_etapas = subEtapas
      updated[etapaIdx] = etapa
      return { ...prev, etapas: updated }
    })
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Fluxo de Etapas</h1>
          <p className="text-muted-foreground mt-1">Crie e gerencie modelos de fluxo do processo seletivo</p>
        </div>
        <Button className="gap-2" onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Novo Fluxo
        </Button>
      </div>

      {/* Lista de Fluxos */}
      {fluxos.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <GitBranch className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">Nenhum fluxo cadastrado</p>
            <Button className="mt-4 gap-2" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Criar primeiro fluxo
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {fluxos.map((fluxo) => (
            <Card key={fluxo.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <GitBranch className="w-5 h-5 text-primary" />
                      <h3 className="text-lg font-semibold">{fluxo.nome}</h3>
                      <Badge variant={fluxo.status === 'ATIVO' ? 'default' : 'secondary'}>
                        {fluxo.status === 'ATIVO' ? 'Ativo' : 'Inativo'}
                      </Badge>
                      {(() => {
                        if (fluxo.empresa_filial_nome) {
                          const label = fluxo.empresa_filial_tipo === 'FILIAL' ? 'Filial' : 'Unidade';
                          return (
                            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 font-bold">
                              {label}: {fluxo.empresa_filial_nome}
                            </Badge>
                          );
                        } else {
                          const label = fluxo.empresa_tipo === 'MATRIZ' ? 'Matriz' : 'Empresa';
                          return (
                            <Badge variant="outline" className="bg-slate-50 text-slate-600 border-slate-200 font-bold">
                              {label}: {fluxo.empresa_nome || 'Geral'}
                            </Badge>
                          );
                        }
                      })()}
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">
                      {fluxo.descricao && fluxo.descricao.trim() !== '' ? fluxo.descricao : 'Sem descrição'}
                    </p>
                    {/* Etapas preview */}
                    <div className="flex flex-wrap gap-1">
                      {Array.isArray(fluxo.etapas) && fluxo.etapas.length > 0 ? (
                        fluxo.etapas.map((etapa, i) => {
                          let nomeEtapa = ''
                          let subEtapas = []
                          if (typeof etapa === 'string') {
                            nomeEtapa = etapa
                          } else if (etapa && typeof etapa === 'object') {
                            nomeEtapa = etapa.nome || etapa.titulo || ''
                            subEtapas = etapa.sub_etapas || []
                          }
                          return (
                            <div key={i} className="flex items-center">
                              <div className="flex flex-col items-center">
                                <Badge variant="outline" className="text-xs px-2 py-0.5">
                                  {nomeEtapa || 'Etapa'}
                                </Badge>
                                {Array.isArray(subEtapas) && subEtapas.length > 0 && (
                                  <div className="flex flex-wrap justify-center gap-0.5 mt-1 max-w-[120px]">
                                    {subEtapas.map((sub, j) => (
                                      <span key={j} className="text-[8px] text-muted-foreground bg-muted/50 px-1 rounded-sm border border-muted-foreground/10 leading-tight">
                                        {typeof sub === 'string' ? sub : (sub?.nome || sub?.titulo || 'Subetapa')}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              {i < fluxo.etapas.length - 1 && (
                                <span className="text-muted-foreground text-[10px] mx-1">→</span>
                              )}
                            </div>
                          )
                        })
                      ) : (
                        <span className="text-xs text-muted-foreground">Nenhuma etapa</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(fluxo)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(fluxo.id)}>
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog de Criação/Edição */}
      <Dialog open={dialogOpen} onOpenChange={(open) => {
        if (!open) {
          setEditingFluxo(null)
          setForm({ nome: '', descricao: '', status: 'ATIVO', empresa_filial_id: '', etapas: [] })
          setSaving(false)
        }
        setDialogOpen(open)
      }}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingFluxo ? 'Editar Fluxo de Etapas' : 'Novo Fluxo de Etapas'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label>Nome do Fluxo *</Label>
                <Input value={form.nome} onChange={e => setForm(prev => ({ ...prev, nome: e.target.value }))} placeholder="Ex: Fluxo Comercial" />
              </div>
              <div>
                <Label>Unidade / Empresa</Label>
                <Select
                  value={form.empresa_filial_id || 'geral'}
                  onValueChange={v => setForm(prev => ({ ...prev, empresa_filial_id: v === 'geral' ? '' : v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Todas as Unidades (Geral)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="geral">Todas as Unidades (Geral)</SelectItem>
                    {unidadesFiltradas.map(unid => (
                      <SelectItem key={unid.id} value={String(unid.id)}>
                        {unid.nome} ({unid.tipo})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={form.status} onValueChange={v => setForm(prev => ({ ...prev, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ATIVO">Ativo</SelectItem>
                    <SelectItem value="INATIVO">Inativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Descrição</Label>
              <Textarea value={form.descricao} onChange={e => setForm(prev => ({ ...prev, descricao: e.target.value }))} rows={2} placeholder="Observações sobre o uso do fluxo..." />
            </div>

            <Separator />

            {/* Etapas Padrão */}
            <div>
              <Label className="mb-2 block">Adicionar Etapas Padrão</Label>
              <div className="flex flex-wrap gap-2">
                {ETAPAS_PADRAO.map((e) => (
                  <Badge key={e} variant="outline" className="cursor-pointer hover:bg-muted" onClick={() => addEtapa(e)}>
                    <Plus className="w-3 h-3 mr-1" />{e}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <Label>Etapas do Fluxo ({form.etapas.length})</Label>
              <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => addEtapa('')}>
                <Plus className="w-3 h-3" /> Etapa Personalizada
              </Button>
            </div>

            {form.etapas.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">Nenhuma etapa adicionada. Clique nas etapas padrão acima ou adicione uma personalizada.</p>
            )}

            <div className="space-y-2">
              {form.etapas.map((etapa, idx) => (
                <div key={idx} className="flex items-center gap-2 p-3 border rounded-lg bg-background">
                  <div className="flex flex-col gap-1">
                    <Button type="button" variant="ghost" size="icon" className="h-5 w-5" onClick={() => moveEtapa(idx, -1)} disabled={idx === 0}>
                      <ArrowUp className="w-3 h-3" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="h-5 w-5" onClick={() => moveEtapa(idx, 1)} disabled={idx === form.etapas.length - 1}>
                      <ArrowDown className="w-3 h-3" />
                    </Button>
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <Input placeholder="Nome da etapa" value={etapa.nome} onChange={e => updateEtapa(idx, 'nome', e.target.value)} />
                      <Input placeholder="Responsável(is) - Ex: Ana, João" value={etapa.responsavel || ''} onChange={e => updateEtapa(idx, 'responsavel', e.target.value)} />
                    </div>
                    
                    {/* Subetapas */}
                    <div className="bg-muted/30 p-2 rounded-md space-y-2 border border-dashed">
                      {etapa.sub_etapas && etapa.sub_etapas.length > 0 && (
                        <div className="space-y-1">
                          {etapa.sub_etapas.map((sub, sIdx) => (
                            <div key={sIdx} className="flex items-center gap-2">
                              <Input 
                                placeholder="Ex: Prova de Python, Teste de Lógica..." 
                                className="h-7 text-xs" 
                                value={sub.titulo} 
                                onChange={e => updateSubEtapa(idx, sIdx, 'titulo', e.target.value)} 
                              />
                              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => removeSubEtapa(idx, sIdx)}>
                                <X className="w-3 h-3 text-muted-foreground" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center justify-center">
                        <Button type="button" variant="ghost" size="icon" className="h-6 w-6 hover:bg-muted" onClick={() => addSubEtapa(idx)}>
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => removeEtapa(idx)}>
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Cancelar</Button>
            <Button onClick={handleSave} className="gap-2" disabled={!form.nome || saving}>
              <Save className="w-4 h-4" />
              {saving ? 'Salvando...' : (editingFluxo ? 'Salvar Alterações' : 'Criar Fluxo')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Dialog de Subetapa / Prova / Avaliação */}
      <Dialog open={subEtapaModalOpen} onOpenChange={setSubEtapaModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adicionar Subetapa</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nome da Subetapa Personalizada</Label>
              <div className="flex gap-2">
                <Input 
                  placeholder="Ex: Revisar currículo" 
                  value={newSubEtapaNome} 
                  onChange={e => setNewSubEtapaNome(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && confirmAddSubEtapa(newSubEtapaNome)}
                />
                <Button size="sm" onClick={() => confirmAddSubEtapa(newSubEtapaNome)}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Ou selecione uma Prova</Label>
              {provas.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Nenhuma prova cadastrada</p>
              ) : (
                <div className="grid gap-2">
                  {provas.map(p => (
                    <Button 
                      key={p.id} 
                      variant="outline" 
                      size="sm" 
                      className="justify-start font-normal h-8" 
                      onClick={() => confirmAddSubEtapa(p.titulo || p.nome, { tipo: 'PROVA', id: p.id })}
                    >
                      <Plus className="w-3 h-3 mr-2" />
                      {p.titulo || p.nome}
                    </Button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Ou selecione uma Avaliação</Label>
              {avaliacoes.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Nenhuma avaliação cadastrada</p>
              ) : (
                <div className="grid gap-2">
                  {avaliacoes.map(a => (
                    <Button 
                      key={a.id} 
                      variant="outline" 
                      size="sm" 
                      className="justify-start font-normal h-8" 
                      onClick={() => confirmAddSubEtapa(a.titulo || a.nome, { tipo: 'AVALIACAO', id: a.id })}
                    >
                      <Plus className="w-3 h-3 mr-2" />
                      {a.titulo || a.nome}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
