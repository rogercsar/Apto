import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Save, MessageCircle } from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'

export default function WhatsAppInstanciaEdicao() {
  const navigate = useNavigate()
  const { instanceName } = useParams() // undefined = nova instância
  const { user, hasPermission } = useAuth()
  const { toast } = useToast()

  const isNova = !instanceName
  const canGerenciar = hasPermission('whatsapp.gerenciar')
  const empresaId = user?.empresa_id

  const [loading, setLoading] = useState(!isNova)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ numero: '', status: '' })

  useEffect(() => {
    if (!isNova) loadInstancia()
  }, [instanceName])

  const loadInstancia = async () => {
    try {
      setLoading(true)
      const data = await api.getWhatsAppInstancia(instanceName)
      setForm({
        numero: data.numero_telefone || '',
        status: data.status || '',
      })
    } catch (err) {
      toast({ title: 'Erro', description: err?.message || 'Instância não encontrada.', variant: 'destructive' })
      navigate('/ats/whatsapp')
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSalvar = async () => {
    if (!form.numero.trim()) {
      toast({ title: 'Campo obrigatório', description: 'Informe o número de telefone.', variant: 'destructive' })
      return
    }

    try {
      setSaving(true)
      if (isNova) {
        if (!empresaId) {
          toast({ title: 'Erro', description: 'Usuário sem empresa associada.', variant: 'destructive' })
          return
        }
        await api.createWhatsAppInstancia({ empresa_id: empresaId, numero: form.numero.trim() })
        toast({ title: 'Sucesso', description: 'Instância criada com sucesso.' })
      } else {
        const payload = {}
        if (form.numero.trim()) payload.numero = form.numero.trim()
        if (form.status.trim()) payload.status = form.status.trim()
        await api.updateWhatsAppInstancia(instanceName, payload)
        toast({ title: 'Sucesso', description: 'Instância atualizada com sucesso.' })
      }
      navigate('/ats/whatsapp')
    } catch (err) {
      toast({
        title: isNova ? 'Erro ao criar' : 'Erro ao salvar',
        description: err?.message || 'Ocorreu um erro.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => navigate('/ats/whatsapp')} className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </Button>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageCircle className="w-6 h-6" />
            {isNova ? 'Nova Instância WhatsApp' : `Editar: ${instanceName}`}
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {isNova
              ? 'Crie uma nova instância conectada à Evolution API.'
              : 'Edite os dados da instância WhatsApp.'}
          </p>
        </div>
      </div>

      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="text-base">Dados da Instância</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Número */}
          <div className="space-y-2">
            <Label htmlFor="numero">
              Número de Telefone <span className="text-red-500">*</span>
            </Label>
            <Input
              id="numero"
              placeholder="Ex: 11999887766"
              value={form.numero}
              onChange={(e) => handleChange('numero', e.target.value)}
              disabled={!canGerenciar}
            />
            <p className="text-xs text-muted-foreground">
              Informe apenas dígitos. O DDI +55 será adicionado automaticamente se necessário.
            </p>
          </div>

          {/* Status — só exibe na edição */}
          {!isNova && (
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Input
                id="status"
                placeholder="Ex: desconectado"
                value={form.status}
                onChange={(e) => handleChange('status', e.target.value)}
                disabled={!canGerenciar}
              />
              <p className="text-xs text-muted-foreground">
                O status real é consultado na Evolution API. Este campo é apenas informativo.
              </p>
            </div>
          )}

          {/* Aviso nova instância */}
          {isNova && (
            <div className="rounded-md bg-blue-50 border border-blue-200 p-3 text-sm text-blue-800">
              <strong>Próximo passo:</strong> após criar, você poderá usar o botão <em>Conectar</em> na listagem para escanear o QR Code e vincular o WhatsApp.
            </div>
          )}

          {/* Botões */}
          <div className="flex gap-3 pt-2">
            <Button onClick={handleSalvar} disabled={!canGerenciar || saving} className="gap-2">
              <Save className="w-4 h-4" />
              {saving ? 'Salvando...' : isNova ? 'Criar Instância' : 'Salvar Alterações'}
            </Button>
            <Button variant="outline" onClick={() => navigate('/ats/whatsapp')}>
              Cancelar
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
