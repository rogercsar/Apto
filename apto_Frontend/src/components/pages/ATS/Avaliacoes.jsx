import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Brain, FileText, MessageSquare, Plus, Save, ClipboardList, BookOpen, Trash2, Edit
} from 'lucide-react'
import api from '@/lib/api'
import { useEmpresa } from '@/contexts/EmpresaContext'

const SOFT_SKILLS = [
  'Comunicação', 'Liderança', 'Trabalho em Equipe', 'Resiliência',
  'Proatividade', 'Empatia', 'Gestão do Tempo', 'Adaptabilidade',
  'Pensamento Crítico', 'Criatividade', 'Resolução de Conflitos', 'Negociação',
]

const DISC_PERFIS = [
  { sigla: 'D', nome: 'Dominância', cor: 'bg-red-100 text-red-800', desc: 'Direto, decisivo, orientado a resultados' },
  { sigla: 'I', nome: 'Influência', cor: 'bg-yellow-100 text-yellow-800', desc: 'Persuasivo, otimista, colaborativo' },
  { sigla: 'S', nome: 'Estabilidade', cor: 'bg-green-100 text-green-800', desc: 'Calmo, paciente, confiável' },
  { sigla: 'C', nome: 'Conformidade', cor: 'bg-blue-100 text-blue-800', desc: 'Analítico, preciso, detalhista' },
]

const PROVAS_BIBLIOTECA = [
  { id: 'logica', nome: 'Lógica', descricao: 'Raciocínio lógico e resolução de problemas' },
  { id: 'portugues', nome: 'Português', descricao: 'Gramática, interpretação e redação' },
  { id: 'matematica', nome: 'Matemática', descricao: 'Cálculos e raciocínio quantitativo' },
  { id: 'ingles', nome: 'Inglês', descricao: 'Proficiência no idioma inglês' },
  { id: 'excel', nome: 'Excel', descricao: 'Fórmulas, tabelas e análise de dados' },
]

export default function Avaliacoes() {
  const { empresaSelecionada } = useEmpresa()
  const [avaliacoes, setAvaliacoes] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('softskills')

  // Soft Skills / DISC state
  const [discForm, setDiscForm] = useState({ candidato_id: '', perfil: '', observacoes: '' })
  const [softSkillsSelected, setSoftSkillsSelected] = useState([])
  const [softSkillDialogOpen, setSoftSkillDialogOpen] = useState(false)

  // Provas state
  const [provas, setProvas] = useState([])
  const [provaDialogOpen, setProvaDialogOpen] = useState(false)
  const [provaForm, setProvaForm] = useState({ nome: '', tipo: 'biblioteca', prova_id: 'logica', descricao: '' })

  // Roteiros state
  const [roteiros, setRoteiros] = useState([])
  const [roteiroDialogOpen, setRoteiroDialogOpen] = useState(false)
  const [roteiroForm, setRoteiroForm] = useState({ nome: '', perguntas: [''] })

  useEffect(() => {
    loadData()
  }, [empresaSelecionada?.id])

  const loadData = async () => {
    try {
      setLoading(true)
      const filtros = {}
      if (empresaSelecionada?.id) filtros.empresa_id = empresaSelecionada.id
      const data = await api.getAvaliacoes(filtros)
      if (data) {
        setAvaliacoes(Array.isArray(data) ? data : data?.avaliacoes || [])
        if (data.provas) setProvas(data.provas)
        if (data.roteiros) setRoteiros(data.roteiros)
      }
    } catch (err) {
      console.error('Erro ao carregar avaliações:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveSoftSkill = async () => {
    try {
      await api.createAvaliacao({
        tipo: 'SOFT_SKILLS_DISC',
        perfil_disc: discForm.perfil,
        soft_skills: softSkillsSelected,
        candidato_id: discForm.candidato_id,
        observacoes: discForm.observacoes,
      })
      setSoftSkillDialogOpen(false)
      loadData()
    } catch (err) {
      console.error('Erro:', err)
    }
  }

  const handleAddProva = async () => {
    try {
      await api.createAvaliacao({
        tipo: 'PROVA_TECNICA',
        nome: provaForm.tipo === 'biblioteca'
          ? PROVAS_BIBLIOTECA.find(p => p.id === provaForm.prova_id)?.nome
          : provaForm.nome,
        prova_id: provaForm.tipo === 'biblioteca' ? provaForm.prova_id : null,
        descricao: provaForm.descricao,
      })
      setProvaDialogOpen(false)
      setProvaForm({ nome: '', tipo: 'biblioteca', prova_id: 'logica', descricao: '' })
      loadData()
    } catch (err) {
      console.error('Erro:', err)
    }
  }

  const handleAddRoteiro = async () => {
    try {
      await api.createAvaliacao({
        tipo: 'ROTEIRO_ENTREVISTA',
        nome: roteiroForm.nome,
        perguntas: roteiroForm.perguntas.filter(p => p.trim()),
      })
      setRoteiroDialogOpen(false)
      setRoteiroForm({ nome: '', perguntas: [''] })
      loadData()
    } catch (err) {
      console.error('Erro:', err)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Avaliações</h1>
        <p className="text-muted-foreground mt-1">Ferramentas de avaliação de candidatos</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="softskills" className="gap-2">
            <Brain className="w-4 h-4" />Soft Skills / DISC
          </TabsTrigger>
          <TabsTrigger value="provas" className="gap-2">
            <FileText className="w-4 h-4" />Provas Técnicas
          </TabsTrigger>
          <TabsTrigger value="roteiros" className="gap-2">
            <MessageSquare className="w-4 h-4" />Roteiros de Entrevista
          </TabsTrigger>
        </TabsList>

        {/* === TAB: SOFT SKILLS / DISC === */}
        <TabsContent value="softskills" className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Avaliação Comportamental</h2>
            <Button className="gap-2" onClick={() => setSoftSkillDialogOpen(true)}>
              <Plus className="w-4 h-4" />Nova Avaliação
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Perfis DISC</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {DISC_PERFIS.map(p => (
                  <div key={p.sigla} className="border rounded-lg p-4 text-center">
                    <Badge className={`${p.cor} text-lg px-3 py-1 mb-2`}>{p.sigla}</Badge>
                    <h3 className="font-semibold mt-2">{p.nome}</h3>
                    <p className="text-xs text-muted-foreground mt-1">{p.desc}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Soft Skills Avaliáveis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {SOFT_SKILLS.map(s => (
                  <Badge key={s} variant="outline" className="py-1 px-3">{s}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          {avaliacoes.filter(a => a.tipo === 'SOFT_SKILLS_DISC').length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Avaliações Realizadas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {avaliacoes.filter(a => a.tipo === 'SOFT_SKILLS_DISC').map(a => (
                  <div key={a.id} className="border rounded-lg p-4 flex items-center justify-between">
                    <div>
                      <span className="font-medium">{a.candidato_nome || `Candidato #${a.candidato_id}`}</span>
                      {a.perfil_disc && <Badge className="ml-2">{a.perfil_disc}</Badge>}
                      {a.soft_skills && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {a.soft_skills.map(s => <Badge key={s} variant="outline" className="text-xs">{s}</Badge>)}
                        </div>
                      )}
                    </div>
                    <span className="text-sm text-muted-foreground">{a.data && new Date(a.data).toLocaleDateString('pt-BR')}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* === TAB: PROVAS TÉCNICAS === */}
        <TabsContent value="provas" className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Provas Técnicas</h2>
            <Button className="gap-2" onClick={() => setProvaDialogOpen(true)}>
              <Plus className="w-4 h-4" />Adicionar Prova
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <BookOpen className="w-5 h-5" />Biblioteca de Provas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {PROVAS_BIBLIOTECA.map(p => (
                  <div key={p.id} className="border rounded-lg p-4">
                    <h3 className="font-semibold">{p.nome}</h3>
                    <p className="text-sm text-muted-foreground mt-1">{p.descricao}</p>
                    <Badge variant="outline" className="mt-2">Padrão</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {provas.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Provas Customizadas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {provas.map((p, idx) => (
                  <div key={idx} className="border rounded-lg p-4">
                    <h3 className="font-semibold">{p.nome}</h3>
                    {p.descricao && <p className="text-sm text-muted-foreground mt-1">{p.descricao}</p>}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* === TAB: ROTEIROS === */}
        <TabsContent value="roteiros" className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Roteiros de Entrevista</h2>
            <Button className="gap-2" onClick={() => setRoteiroDialogOpen(true)}>
              <Plus className="w-4 h-4" />Criar Roteiro
            </Button>
          </div>

          <p className="text-sm text-muted-foreground">
            Monte roteiros estruturados com perguntas predefinidas e campos para anotações dos entrevistadores.
          </p>

          {roteiros.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <ClipboardList className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
                <p className="text-muted-foreground">Nenhum roteiro criado</p>
                <Button className="mt-4 gap-2" onClick={() => setRoteiroDialogOpen(true)}>
                  <Plus className="w-4 h-4" />Criar Roteiro
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {roteiros.map((r, idx) => (
                <Card key={idx}>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold text-lg">{r.nome}</h3>
                      <Badge variant="outline">{r.perguntas?.length || 0} perguntas</Badge>
                    </div>
                    {r.perguntas && (
                      <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
                        {r.perguntas.slice(0, 5).map((p, pi) => <li key={pi}>{p}</li>)}
                        {r.perguntas.length > 5 && <li className="text-xs">... e mais {r.perguntas.length - 5}</li>}
                      </ol>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* === DIALOGS === */}

      {/* Dialog Soft Skills / DISC */}
      <Dialog open={softSkillDialogOpen} onOpenChange={setSoftSkillDialogOpen}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nova Avaliação Comportamental</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Perfil DISC</Label>
              <Select value={discForm.perfil} onValueChange={v => setDiscForm({ ...discForm, perfil: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione o perfil" /></SelectTrigger>
                <SelectContent>
                  {DISC_PERFIS.map(p => (
                    <SelectItem key={p.sigla} value={p.sigla}>{p.sigla} - {p.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Soft Skills Identificadas</Label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {SOFT_SKILLS.map(s => (
                  <label key={s} className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={softSkillsSelected.includes(s)}
                      onCheckedChange={checked => {
                        setSoftSkillsSelected(prev =>
                          checked ? [...prev, s] : prev.filter(x => x !== s)
                        )
                      }}
                    />
                    <span className="text-sm">{s}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <Label>Observações</Label>
              <Textarea value={discForm.observacoes} onChange={e => setDiscForm({ ...discForm, observacoes: e.target.value })} rows={3} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSoftSkillDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleSaveSoftSkill} className="gap-2">
                <Save className="w-4 h-4" />Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Prova */}
      <Dialog open={provaDialogOpen} onOpenChange={setProvaDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Prova Técnica</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Tipo</Label>
              <Select value={provaForm.tipo} onValueChange={v => setProvaForm({ ...provaForm, tipo: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="biblioteca">Da Biblioteca</SelectItem>
                  <SelectItem value="custom">Personalizada</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {provaForm.tipo === 'biblioteca' ? (
              <div>
                <Label>Prova</Label>
                <Select value={provaForm.prova_id} onValueChange={v => setProvaForm({ ...provaForm, prova_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PROVAS_BIBLIOTECA.map(p => (
                      <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div>
                <Label>Nome da Prova</Label>
                <Input value={provaForm.nome} onChange={e => setProvaForm({ ...provaForm, nome: e.target.value })} />
              </div>
            )}
            <div>
              <Label>Descrição</Label>
              <Textarea value={provaForm.descricao} onChange={e => setProvaForm({ ...provaForm, descricao: e.target.value })} rows={3} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setProvaDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleAddProva} className="gap-2">
                <Save className="w-4 h-4" />Adicionar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Roteiro */}
      <Dialog open={roteiroDialogOpen} onOpenChange={setRoteiroDialogOpen}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Criar Roteiro de Entrevista</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome do Roteiro *</Label>
              <Input value={roteiroForm.nome} onChange={e => setRoteiroForm({ ...roteiroForm, nome: e.target.value })} placeholder="Ex: Roteiro Técnico - Desenvolvimento" />
            </div>
            <div>
              <Label>Perguntas</Label>
              <div className="space-y-2 mt-2">
                {roteiroForm.perguntas.map((p, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      value={p}
                      onChange={e => {
                        const arr = [...roteiroForm.perguntas]
                        arr[i] = e.target.value
                        setRoteiroForm({ ...roteiroForm, perguntas: arr })
                      }}
                      placeholder={`Pergunta ${i + 1}`}
                    />
                    {roteiroForm.perguntas.length > 1 && (
                      <Button variant="ghost" size="icon" onClick={() => {
                        const arr = roteiroForm.perguntas.filter((_, idx) => idx !== i)
                        setRoteiroForm({ ...roteiroForm, perguntas: arr })
                      }}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              <Button variant="outline" size="sm" className="mt-2 gap-1" onClick={() => {
                setRoteiroForm({ ...roteiroForm, perguntas: [...roteiroForm.perguntas, ''] })
              }}>
                <Plus className="w-3 h-3" />Adicionar Pergunta
              </Button>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRoteiroDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleAddRoteiro} className="gap-2" disabled={!roteiroForm.nome.trim()}>
                <Save className="w-4 h-4" />Criar Roteiro
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
