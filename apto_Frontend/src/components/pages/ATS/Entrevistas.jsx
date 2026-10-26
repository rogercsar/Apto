import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Calendar, Clock, User, Plus, Video, MapPin, Save, Filter
} from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '@/lib/api'
import { useEmpresa } from '@/contexts/EmpresaContext'

const STATUS_COLORS = {
  AGENDADA: 'bg-blue-100 text-blue-800',
  CONCLUIDA: 'bg-green-100 text-green-800',
  CANCELADA: 'bg-red-100 text-red-800',
  REMARCADA: 'bg-yellow-100 text-yellow-800',
}

export default function Entrevistas() {
  const { empresaSelecionada } = useEmpresa()
  const [entrevistas, setEntrevistas] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState({
    candidato_id: '', vaga_id: '', data: '', hora: '',
    tipo: 'ENTREVISTA_RH', local: '', observacoes: '',
  })

  useEffect(() => {
    loadEntrevistas()
  }, [statusFilter, empresaSelecionada?.id])

  const loadEntrevistas = async () => {
    try {
      setLoading(true)
      const filtros = {}
      if (statusFilter !== 'all') filtros.status = statusFilter
      if (empresaSelecionada?.id) filtros.empresa_id = empresaSelecionada.id
      const data = await api.getEntrevistas(filtros)
      setEntrevistas(Array.isArray(data) ? data : data?.entrevistas || [])
    } catch (err) {
      console.error('Erro ao carregar entrevistas:', err)
      setEntrevistas([])
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async () => {
    try {
      await api.createEntrevista(form)
      setDialogOpen(false)
      setForm({ candidato_id: '', vaga_id: '', data: '', hora: '', tipo: 'ENTREVISTA_RH', local: '', observacoes: '' })
      loadEntrevistas()
    } catch (err) {
      console.error('Erro ao criar entrevista:', err)
    }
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Entrevistas</h1>
          <p className="text-muted-foreground mt-1">Gerencie as entrevistas agendadas</p>
        </div>
        <Button className="gap-2" onClick={() => setDialogOpen(true)}>
          <Plus className="w-4 h-4" />
          Agendar Entrevista
        </Button>
      </div>

      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex gap-3 items-center">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="AGENDADA">Agendada</SelectItem>
                <SelectItem value="CONCLUIDA">Concluída</SelectItem>
                <SelectItem value="CANCELADA">Cancelada</SelectItem>
                <SelectItem value="REMARCADA">Remarcada</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {entrevistas.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Video className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">Nenhuma entrevista agendada</p>
            <Button className="mt-4 gap-2" onClick={() => setDialogOpen(true)}>
              <Plus className="w-4 h-4" />Agendar Entrevista
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {entrevistas.map(e => (
            <Card key={e.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <User className="w-4 h-4" />
                      <h3 className="font-semibold">{e.candidato_nome || `Candidato #${e.candidato_id}`}</h3>
                      <Badge className={STATUS_COLORS[e.status] || 'bg-gray-100 text-gray-800'}>
                        {e.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">
                      {e.tipo || e.etapa || 'Entrevista'}
                      {e.vaga_titulo && ` - ${e.vaga_titulo}`}
                    </p>
                    <div className="flex flex-wrap gap-4 text-sm">
                      {e.data && (
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Calendar className="w-4 h-4" />
                          {new Date(e.data).toLocaleDateString('pt-BR')}
                        </div>
                      )}
                      {e.hora && (
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Clock className="w-4 h-4" />
                          {e.hora}
                        </div>
                      )}
                      {e.local && (
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <MapPin className="w-4 h-4" />
                          {e.local}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {e.candidato_id && (
                      <Link to={`/ats/candidatos/${e.candidato_id}`}>
                        <Button variant="outline" size="sm">Ver Candidato</Button>
                      </Link>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog Agendar */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Agendar Entrevista</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Data *</Label>
                <Input type="date" value={form.data} onChange={e => setForm({ ...form, data: e.target.value })} />
              </div>
              <div>
                <Label>Hora *</Label>
                <Input type="time" value={form.hora} onChange={e => setForm({ ...form, hora: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Tipo</Label>
              <Select value={form.tipo} onValueChange={v => setForm({ ...form, tipo: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ENTREVISTA_RH">Entrevista com RH</SelectItem>
                  <SelectItem value="ENTREVISTA_GESTOR">Entrevista com Gestor</SelectItem>
                  <SelectItem value="ENTREVISTA_FINAL">Entrevista Final / Board</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Local</Label>
              <Input value={form.local} onChange={e => setForm({ ...form, local: e.target.value })} placeholder="Sala, link da reunião, etc." />
            </div>
            <div>
              <Label>Observações</Label>
              <Textarea value={form.observacoes} onChange={e => setForm({ ...form, observacoes: e.target.value })} rows={3} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleCreate} className="gap-2">
                <Save className="w-4 h-4" />Agendar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
