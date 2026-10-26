import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  Briefcase, MapPin, Clock, Search, ArrowLeft, Building2, Send, DollarSign, CheckCircle
} from 'lucide-react'
import { useParams, useSearchParams } from 'react-router-dom'
import api from '@/lib/api'
import GoogleTranslate from '@/components/GoogleTranslate'
import { toDateInputValue } from '@/utils/dateUtils'

export default function PaginaCarreiras() {
  const { empresaId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const vagaIdParam = searchParams.get('vaga')

  const [vagas, setVagas] = useState([])
  const [empresa, setEmpresa] = useState(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [vagaSelecionada, setVagaSelecionada] = useState(null)
  const [vagaDetalhe, setVagaDetalhe] = useState(null)
  const [candidaturaOpen, setCandidaturaOpen] = useState(false)
  const [candidaturaEnviada, setCandidaturaEnviada] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    nome: '', email: '', telefone: '', data_nascimento: '',
    cpf: '', documentos_pessoais: '', endereco: '',
    curriculo: '', linkedin: '', portfolio: '',
    pretensao_salarial: '', disponibilidade: '',
  })

  const eid = empresaId || '1'

  useEffect(() => {
    loadVagas()
  }, [eid])

  useEffect(() => {
    if (vagaIdParam) {
      loadVagaDetalhe(vagaIdParam)
    } else {
      setVagaDetalhe(null)
      setVagaSelecionada(null)
    }
  }, [vagaIdParam])

  const loadVagas = async () => {
    try {
      setLoading(true)
      const data = await api.getVagasCarreiras(eid)
      setVagas(Array.isArray(data) ? data : data?.vagas || [])
      if (data?.empresa) setEmpresa(data.empresa)
    } catch (err) {
      console.error('Erro ao carregar vagas:', err)
      setVagas([])
    } finally {
      setLoading(false)
    }
  }

  const loadVagaDetalhe = async (vagaId) => {
    try {
      const data = await api.getVagaCarreiras(eid, vagaId)
      setVagaDetalhe(data)
      setVagaSelecionada(vagaId)
    } catch (err) {
      console.error('Erro ao carregar vaga:', err)
    }
  }

  const handleSelectVaga = (vagaId) => {
    setSearchParams({ vaga: vagaId })
  }

  const handleVoltar = () => {
    setSearchParams({})
    setVagaDetalhe(null)
    setVagaSelecionada(null)
  }

  const handleSubmitCandidatura = async () => {
    if (!form.nome || !form.email || !form.telefone || !form.data_nascimento || !form.cpf || !form.documentos_pessoais) {
      alert('Preencha todos os campos obrigatórios')
      return
    }
    try {
      setSubmitting(true)
      const sanitizedForm = {
        ...form,
        data_nascimento: toDateInputValue(form.data_nascimento)
      }
      await api.submitCandidatura(eid, vagaSelecionada, sanitizedForm)
      setCandidaturaEnviada(true)
      setCandidaturaOpen(false)
    } catch (err) {
      console.error('Erro ao enviar candidatura:', err)
      alert('Erro ao enviar candidatura. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  const vagasFiltradas = vagas.filter(v =>
    !search || (v.titulo || '').toLowerCase().includes(search.toLowerCase()) ||
    (v.area || '').toLowerCase().includes(search.toLowerCase()) ||
    (v.localidade || '').toLowerCase().includes(search.toLowerCase())
  )

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-4xl mx-auto py-12 px-4">
          <Skeleton className="h-16 w-64 mb-4" />
          <Skeleton className="h-8 w-96 mb-8" />
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32" />)}
          </div>
        </div>
      </div>
    )
  }

  // Success screen after candidatura
  if (candidaturaEnviada) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="pt-8 pb-8 text-center">
            <CheckCircle className="w-16 h-16 mx-auto mb-4 text-green-500" />
            <h2 className="text-2xl font-bold mb-2">Candidatura Enviada!</h2>
            <p className="text-muted-foreground mb-6">
              Sua candidatura foi recebida com sucesso. Entraremos em contato em breve.
            </p>
            <Button onClick={() => { setCandidaturaEnviada(false); handleVoltar() }}>
              Ver Outras Vagas
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b">
        <div className="max-w-4xl mx-auto py-8 px-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            {empresa?.logo && (
              <img src={empresa.logo} alt={empresa.nome_fantasia} className="h-16 w-16 object-contain rounded" />
            )}
            <div>
              <h1 className="text-3xl font-bold">{empresa?.nome_fantasia || 'Trabalhe Conosco'}</h1>
              {empresa?.descricao && (
                <p className="text-muted-foreground mt-1 max-w-2xl">{empresa.descricao}</p>
              )}
            </div>
          </div>
          <div className="shrink-0">
            <GoogleTranslate />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto py-8 px-4">
        {vagaDetalhe ? (
          /* === DETALHE DA VAGA === */
          <div className="space-y-6">
            <Button variant="ghost" className="gap-2 mb-2" onClick={handleVoltar}>
              <ArrowLeft className="w-4 h-4" />Voltar às Vagas
            </Button>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h2 className="text-2xl font-bold">{vagaDetalhe.titulo}</h2>
                    {vagaDetalhe.codigo && (
                      <span className="text-sm text-muted-foreground">Código: {vagaDetalhe.codigo}</span>
                    )}
                  </div>
                  <Button className="gap-2" onClick={() => setCandidaturaOpen(true)}>
                    <Send className="w-4 h-4" />Candidatar-se
                  </Button>
                </div>

                <div className="flex flex-wrap gap-4 mb-6 text-sm text-muted-foreground">
                  {vagaDetalhe.localidade && (
                    <span className="flex items-center gap-1"><MapPin className="w-4 h-4" />{vagaDetalhe.localidade}</span>
                  )}
                  {vagaDetalhe.regime_trabalho && (
                    <span className="flex items-center gap-1"><Building2 className="w-4 h-4" />{vagaDetalhe.regime_trabalho}</span>
                  )}
                  {vagaDetalhe.tipo_contrato && (
                    <Badge variant="outline">{vagaDetalhe.tipo_contrato}</Badge>
                  )}
                  {vagaDetalhe.area && (
                    <Badge variant="outline">{vagaDetalhe.area}</Badge>
                  )}
                </div>

                {(vagaDetalhe.salario_min || vagaDetalhe.salario_max) && (
                  <div className="flex items-center gap-2 mb-6 text-sm">
                    <DollarSign className="w-4 h-4 text-muted-foreground" />
                    <span>
                      {vagaDetalhe.salario_min && vagaDetalhe.salario_max
                        ? `R$ ${Number(vagaDetalhe.salario_min).toLocaleString('pt-BR')} - R$ ${Number(vagaDetalhe.salario_max).toLocaleString('pt-BR')}`
                        : vagaDetalhe.salario_min
                          ? `A partir de R$ ${Number(vagaDetalhe.salario_min).toLocaleString('pt-BR')}`
                          : `Até R$ ${Number(vagaDetalhe.salario_max).toLocaleString('pt-BR')}`
                      }
                    </span>
                  </div>
                )}

                <Separator className="my-4" />

                {vagaDetalhe.descricao && (
                  <div className="mb-6">
                    <h3 className="font-semibold mb-2">Descrição</h3>
                    <p className="text-sm whitespace-pre-wrap">{vagaDetalhe.descricao}</p>
                  </div>
                )}
                {vagaDetalhe.responsabilidades && (
                  <div className="mb-6">
                    <h3 className="font-semibold mb-2">Responsabilidades</h3>
                    <p className="text-sm whitespace-pre-wrap">{vagaDetalhe.responsabilidades}</p>
                  </div>
                )}
                {vagaDetalhe.requisitos && (
                  <div className="mb-6">
                    <h3 className="font-semibold mb-2">Requisitos</h3>
                    <p className="text-sm whitespace-pre-wrap">{vagaDetalhe.requisitos}</p>
                  </div>
                )}

                {vagaDetalhe.beneficios?.length > 0 && (
                  <div className="mb-6">
                    <h3 className="font-semibold mb-2">Benefícios</h3>
                    <div className="flex flex-wrap gap-2">
                      {vagaDetalhe.beneficios.map((b, i) => (
                        <Badge key={i} variant="outline">{b}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                <Separator className="my-4" />
                <div className="text-center pt-4">
                  <Button size="lg" className="gap-2" onClick={() => setCandidaturaOpen(true)}>
                    <Send className="w-4 h-4" />Candidatar-se a Esta Vaga
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          /* === LISTA DE VAGAS === */
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Vagas Abertas ({vagasFiltradas.length})</h2>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
              <Input
                className="pl-10"
                placeholder="Buscar vagas por título, área ou localidade..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            {vagasFiltradas.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Briefcase className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
                  <p className="text-muted-foreground">Nenhuma vaga disponível no momento</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {vagasFiltradas.map(v => (
                  <Card key={v.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => handleSelectVaga(v.id)}>
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="text-lg font-semibold">{v.titulo}</h3>
                          <div className="flex flex-wrap gap-3 mt-2 text-sm text-muted-foreground">
                            {v.localidade && (
                              <span className="flex items-center gap-1"><MapPin className="w-4 h-4" />{v.localidade}</span>
                            )}
                            {v.regime_trabalho && (
                              <span className="flex items-center gap-1"><Building2 className="w-4 h-4" />{v.regime_trabalho}</span>
                            )}
                            {v.area && <Badge variant="outline">{v.area}</Badge>}
                            {v.tipo_contrato && <Badge variant="outline">{v.tipo_contrato}</Badge>}
                          </div>
                          {v.descricao && (
                            <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{v.descricao}</p>
                          )}
                        </div>
                        <Button variant="outline" size="sm">Ver Vaga</Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Dialog Candidatura */}
      <Dialog open={candidaturaOpen} onOpenChange={setCandidaturaOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Candidatar-se</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome Completo *</Label>
              <Input value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>E-mail *</Label>
                <Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <Label>Celular *</Label>
                <Input value={form.telefone} onChange={e => setForm({ ...form, telefone: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Data de Nascimento *</Label>
                <Input type="date" value={form.data_nascimento} onChange={e => setForm({ ...form, data_nascimento: e.target.value })} />
              </div>
              <div>
                <Label>CPF *</Label>
                <Input value={form.cpf} onChange={e => setForm({ ...form, cpf: e.target.value })} placeholder="000.000.000-00" />
              </div>
            </div>
            <div>
              <Label>Documentos Pessoais (RG, CNH, etc.) *</Label>
              <Input value={form.documentos_pessoais} onChange={e => setForm({ ...form, documentos_pessoais: e.target.value })} />
            </div>

            <Separator />

            <div>
              <Label>Endereço</Label>
              <Input value={form.endereco} onChange={e => setForm({ ...form, endereco: e.target.value })} />
            </div>
            <div>
              <Label>LinkedIn / Portfólio</Label>
              <Input value={form.linkedin} onChange={e => setForm({ ...form, linkedin: e.target.value })} placeholder="https://" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Pretensão Salarial</Label>
                <Input value={form.pretensao_salarial} onChange={e => setForm({ ...form, pretensao_salarial: e.target.value })} placeholder="R$" />
              </div>
              <div>
                <Label>Disponibilidade para Início</Label>
                <Input value={form.disponibilidade} onChange={e => setForm({ ...form, disponibilidade: e.target.value })} placeholder="Imediata, 30 dias..." />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCandidaturaOpen(false)}>Cancelar</Button>
              <Button onClick={handleSubmitCandidatura} disabled={submitting} className="gap-2">
                <Send className="w-4 h-4" />{submitting ? 'Enviando...' : 'Enviar Candidatura'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
