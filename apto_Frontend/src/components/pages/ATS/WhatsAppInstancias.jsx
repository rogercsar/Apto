import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { MessageCircle, Plus, Wifi, WifiOff, QrCode, Trash2, Edit, RefreshCw, MessageSquare, Clock, CheckCircle2, XCircle, AlertCircle, Loader2, History } from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'

const STATUS_CONFIG = {
  open: { label: 'Conectado', color: 'bg-green-100 text-green-800', icon: Wifi },
  close: { label: 'Desconectado', color: 'bg-red-100 text-red-800', icon: WifiOff },
  connecting: { label: 'Conectando', color: 'bg-yellow-100 text-yellow-800', icon: RefreshCw },
  desconectado: { label: 'Desconectado', color: 'bg-red-100 text-red-800', icon: WifiOff },
  unknown: { label: 'Desconhecido', color: 'bg-gray-100 text-gray-800', icon: WifiOff },
}

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.unknown
  const Icon = cfg.icon
  return (
    <Badge className={`gap-1 ${cfg.color}`}>
      <Icon className="w-3 h-3" />
      {cfg.label}
    </Badge>
  )
}

export default function WhatsAppInstancias() {
  const navigate = useNavigate()
  const { user, hasPermission } = useAuth()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [instancias, setInstancias] = useState([])
  const [qrModal, setQrModal] = useState({ open: false, data: null, instanceName: '' })
  const [loadingQr, setLoadingQr] = useState(false)
  const [deletingName, setDeletingName] = useState(null)

  // Monitoring States
  const [monitorModal, setMonitorModal] = useState({ open: false, instanceName: '' })
  const [monitorTab, setMonitorTab] = useState('queue') // 'queue' | 'history'
  const [queueList, setQueueList] = useState([])
  const [historyList, setHistoryList] = useState([])
  const [loadingMonitor, setLoadingMonitor] = useState(false)
  const [historyPage, setHistoryPage] = useState(1)
  const [hasMoreHistory, setHasMoreHistory] = useState(false)

  const loadMonitorData = async (instanceName, tab, page = 1) => {
    try {
      setLoadingMonitor(true)
      if (tab === 'queue') {
        const data = await api.getWhatsAppMessageQueue(instanceName)
        setQueueList(Array.isArray(data) ? data : [])
      } else {
        const res = await api.getWhatsAppMessageHistory(instanceName, page)
        const historyData = res?.historico || []
        if (page === 1) {
          setHistoryList(historyData)
        } else {
          setHistoryList(prev => [...prev, ...historyData])
        }
        setHasMoreHistory(page < (res?.paginas || 1))
      }
    } catch (err) {
      toast({ title: 'Erro ao monitorar', description: err?.message || 'Falha ao carregar dados de mensagens.', variant: 'destructive' })
    } finally {
      setLoadingMonitor(false)
    }
  }

  const handleAbrirMonitor = (instanceName) => {
    setMonitorModal({ open: true, instanceName })
    setMonitorTab('queue')
    setHistoryPage(1)
    setQueueList([])
    setHistoryList([])
    loadMonitorData(instanceName, 'queue', 1)
  }

  const handleTabChange = (tab) => {
    setMonitorTab(tab)
    if (tab === 'queue') {
      loadMonitorData(monitorModal.instanceName, 'queue', 1)
    } else {
      setHistoryPage(1)
      loadMonitorData(monitorModal.instanceName, 'history', 1)
    }
  }

  const handleCarregarMaisHistorico = () => {
    const nextPage = historyPage + 1
    setHistoryPage(nextPage)
    loadMonitorData(monitorModal.instanceName, 'history', nextPage)
  }

  const canGerenciar = hasPermission('whatsapp.gerenciar')
  const canVisualizar = hasPermission('whatsapp.visualizar') || canGerenciar
  const empresaId = user?.empresa_id

  useEffect(() => {
    if (empresaId) loadInstancias()
  }, [empresaId])

  const loadInstancias = async () => {
    try {
      setLoading(true)
      const data = await api.getWhatsAppInstancias(empresaId)
      setInstancias(Array.isArray(data) ? data : [])
    } catch (err) {
      toast({ title: 'Erro', description: err?.message || 'Erro ao carregar instâncias.', variant: 'destructive' })
      setInstancias([])
    } finally {
      setLoading(false)
    }
  }

  const handleConectar = async (instanceName) => {
    try {
      setLoadingQr(true)
      setQrModal({ open: true, data: null, instanceName })
      const data = await api.conectarWhatsAppInstancia(instanceName)
      setQrModal({ open: true, data, instanceName })
    } catch (err) {
      toast({ title: 'Erro ao conectar', description: err?.message || 'Falha ao obter QR Code.', variant: 'destructive' })
      setQrModal({ open: false, data: null, instanceName: '' })
    } finally {
      setLoadingQr(false)
    }
  }

  const handleDelete = async (instanceName) => {
    if (!window.confirm(`Tem certeza que deseja remover a instância "${instanceName}"?`)) return
    try {
      setDeletingName(instanceName)
      await api.deleteWhatsAppInstancia(instanceName)
      toast({ title: 'Sucesso', description: 'Instância removida com sucesso.' })
      await loadInstancias()
    } catch (err) {
      toast({ title: 'Erro ao excluir', description: err?.message || 'Erro ao excluir instância.', variant: 'destructive' })
    } finally {
      setDeletingName(null)
    }
  }

  if (!empresaId) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">Usuário sem empresa associada.</p>
        </CardContent>
      </Card>
    )
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-28" />
        <Skeleton className="h-40" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">WhatsApp</h1>
          <p className="text-muted-foreground mt-1">Gerencie as instâncias WhatsApp da sua empresa via Evolution API.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={loadInstancias} className="gap-2">
            <RefreshCw className="w-4 h-4" />
            Atualizar
          </Button>
          <Button className="gap-2" onClick={() => navigate('/ats/whatsapp/nova')} disabled={!canGerenciar}>
            <Plus className="w-4 h-4" />
            Nova Instância
          </Button>
        </div>
      </div>

      {/* Lista */}
      {instancias.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <MessageCircle className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-40" />
            <p className="text-muted-foreground">Nenhuma instância cadastrada.</p>
            {canGerenciar && (
              <Button className="mt-4 gap-2" onClick={() => navigate('/ats/whatsapp/nova')}>
                <Plus className="w-4 h-4" />
                Criar primeira instância
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {instancias.map((inst) => (
            <Card key={inst.instance_name} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="text-base truncate">{inst.instance_name}</CardTitle>
                    <p className="text-sm text-muted-foreground mt-0.5">{inst.numero_telefone}</p>
                  </div>
                  <StatusBadge status={inst.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Criado em: {inst.data_criacao ? new Date(inst.data_criacao).toLocaleDateString('pt-BR') : '—'}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => handleConectar(inst.instance_name)}
                    disabled={!canGerenciar}
                  >
                    <QrCode className="w-4 h-4" />
                    {inst.status === 'open' ? 'Reconectar' : 'Conectar'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => navigate(`/ats/whatsapp/${encodeURIComponent(inst.instance_name)}/editar`)}
                    disabled={!canGerenciar}
                  >
                    <Edit className="w-4 h-4" />
                    Editar
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 border-emerald-200"
                    onClick={() => handleAbrirMonitor(inst.instance_name)}
                  >
                    <MessageSquare className="w-4 h-4" />
                    Monitorar
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-red-600 hover:text-red-700"
                    onClick={() => handleDelete(inst.instance_name)}
                    disabled={!canGerenciar || deletingName === inst.instance_name}
                  >
                    <Trash2 className="w-4 h-4" />
                    {deletingName === inst.instance_name ? 'Removendo...' : 'Remover'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal QR Code */}
      <Dialog open={qrModal.open} onOpenChange={(o) => !o && setQrModal({ open: false, data: null, instanceName: '' })}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="w-5 h-5" />
              Conectar WhatsApp
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-2">
            {loadingQr ? (
              <div className="flex flex-col items-center gap-3">
                <RefreshCw className="w-8 h-8 animate-spin text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Gerando QR Code...</p>
              </div>
            ) : qrModal.data?.qrcode ? (
              <>
                <p className="text-sm text-center text-muted-foreground">
                  Escaneie o QR Code com o WhatsApp para conectar a instância <strong>{qrModal.instanceName}</strong>.
                </p>
                <img
                  src={qrModal.data.qrcode.startsWith('data:image') ? qrModal.data.qrcode : `data:image/png;base64,${qrModal.data.qrcode}`}
                  alt="QR Code WhatsApp"
                  className="w-56 h-56 rounded-lg border"
                />
                {qrModal.data.pairingCode && (
                  <p className="text-xs text-muted-foreground">
                    Código de emparelhamento: <code className="font-mono font-bold">{qrModal.data.pairingCode}</code>
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground text-center">
                QR Code não disponível. A instância pode já estar conectada.
              </p>
            )}
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => handleConectar(qrModal.instanceName)}
              disabled={loadingQr}
            >
              <RefreshCw className="w-4 h-4" />
              Gerar novo QR Code
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Message Queue and History Monitoring Dialog */}
      <Dialog open={monitorModal.open} onOpenChange={(isOpen) => setMonitorModal(prev => ({ ...prev, open: isOpen }))}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader className="relative pr-8">
            <DialogTitle className="flex items-center gap-2 text-primary">
              <MessageSquare className="w-5 h-5 text-emerald-500" />
              Monitor de Mensagens
            </DialogTitle>
            <p className="text-xs font-semibold text-muted-foreground mt-0.5 uppercase tracking-wide">
              Instância: {monitorModal.instanceName}
            </p>
            <div className="absolute right-8 top-1">
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => handleTabChange(monitorTab)} 
                disabled={loadingMonitor}
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
              >
                <RefreshCw className={`w-4 h-4 ${loadingMonitor ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </DialogHeader>

          <div className="mt-4">
            {/* Custom Premium Tabs Header */}
            <div className="flex border-b mb-4">
              <button
                onClick={() => handleTabChange('queue')}
                className={`flex-1 pb-2.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center justify-center gap-2 ${
                  monitorTab === 'queue'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <Clock className="w-4 h-4" />
                Fila de Envios ({queueList.length})
              </button>
              <button
                onClick={() => handleTabChange('history')}
                className={`flex-1 pb-2.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center justify-center gap-2 ${
                  monitorTab === 'history'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <History className="w-4 h-4" />
                Histórico de Envios
              </button>
            </div>

            {/* Scrollable Container */}
            <div className="max-h-[380px] overflow-y-auto pr-1 space-y-3 min-h-[150px]">
              {loadingMonitor && (historyPage === 1 || monitorTab === 'queue') ? (
                <div className="py-12 text-center space-y-3">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
                  <p className="text-sm text-muted-foreground">Carregando dados das mensagens...</p>
                </div>
              ) : monitorTab === 'queue' ? (
                queueList.length === 0 ? (
                  <div className="py-12 text-center border border-dashed rounded-lg bg-muted/10">
                    <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500 mb-2 opacity-80" />
                    <p className="text-sm font-semibold text-foreground">Tudo em ordem!</p>
                    <p className="text-xs text-muted-foreground mt-1">Nenhuma mensagem pendente na fila de disparos.</p>
                  </div>
                ) : (
                  queueList.map((item) => (
                    <div key={item.id} className="p-3 border rounded-lg bg-card shadow-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Destino: {item.destination}</span>
                        <Badge className="bg-blue-50 text-blue-700 border border-blue-200 font-semibold text-[9px] uppercase tracking-wide">Aguardando Envio</Badge>
                      </div>
                      <p className="text-xs text-foreground bg-muted/40 p-2.5 rounded-md leading-relaxed whitespace-pre-wrap font-sans">{item.message}</p>
                      <div className="text-[9px] text-muted-foreground flex justify-between">
                        <span>Criado em: {new Date(item.created_at).toLocaleString('pt-BR')}</span>
                      </div>
                    </div>
                  ))
                )
              ) : (
                historyList.length === 0 ? (
                  <div className="py-12 text-center border border-dashed rounded-lg bg-muted/10">
                    <MessageSquare className="w-10 h-10 mx-auto text-muted-foreground/30 mb-2" />
                    <p className="text-sm font-semibold text-muted-foreground">Sem histórico</p>
                    <p className="text-xs text-muted-foreground mt-1">Nenhuma mensagem foi enviada recentemente por esta instância.</p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">
                      {historyList.map((item) => (
                        <div key={item.id} className="p-3 border rounded-lg bg-card shadow-sm space-y-2 hover:border-muted transition-colors">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Destino: {item.destination}</span>
                            {item.error ? (
                              <Badge variant="outline" className="bg-rose-50 text-rose-800 border-rose-200 font-bold text-[9px] uppercase tracking-wide flex items-center gap-1">
                                <XCircle className="w-2.5 h-2.5" />
                                Erro
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="bg-emerald-50 text-emerald-800 border-emerald-200 font-bold text-[9px] uppercase tracking-wide flex items-center gap-1">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                Enviada
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-foreground bg-muted/20 p-2.5 rounded-md leading-relaxed whitespace-pre-wrap font-sans">{item.message}</p>
                          {item.error && (
                            <div className="p-2 border border-rose-100 bg-rose-50/50 rounded text-[10px] text-rose-700 leading-relaxed font-mono whitespace-pre-wrap">
                              <strong>Detalhe do erro:</strong> {item.error}
                            </div>
                          )}
                          <div className="text-[9px] text-muted-foreground flex justify-between">
                            <span>Disparado em: {new Date(item.sent_at).toLocaleString('pt-BR')}</span>
                            {item.instance_number && (
                              <span>Instância: {item.instance_number}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    {hasMoreHistory && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCarregarMaisHistorico}
                        disabled={loadingMonitor}
                        className="w-full mt-2 text-xs h-8 gap-1.5"
                      >
                        {loadingMonitor ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Carregando...
                          </>
                        ) : (
                          "Carregar Mais Histórico"
                        )}
                      </Button>
                    )}
                  </>
                )
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
