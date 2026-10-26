import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { useTarefas } from '@/hooks/useTarefas'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { AlertCircle, FileDown, Trash2, Eye, Plus, CheckCircle2, Clock, AlertTriangle } from 'lucide-react'
import CriarTarefa from './CriarTarefa'
import { API_BASE_URL } from '@/lib/api'
import { getMainAccessToken } from '@/lib/tokenStorage'
import './Tarefas.css'

export default function Tarefas() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { empresaSelecionada } = useEmpresa()
  const { toast } = useToast()
  const { 
    tarefas, 
    carregando, 
    erro, 
    listar, 
    deletar,
    downloadAnexo,
    deletarAnexo,
    listarAnexos,
    obter
  } = useTarefas()

  const [filtroStatus, setFiltroStatus] = useState('')
  const [filtroPaciente, setFiltroPaciente] = useState('')
  const [tarefaSelecionada, setTarefaSelecionada] = useState(null)
  const [anexosSelecionada, setAnexosSelecionada] = useState([])
  const [carregandoAnexos, setCarregandoAnexos] = useState(false)
  const [showDialogDetalhes, setShowDialogDetalhes] = useState(false)
  const [showDialogCriar, setShowDialogCriar] = useState(false)
  const [pacientes, setPacientes] = useState([])
  const [profissionais, setProfissionais] = useState([])

  // Apenas profissionais e admin podem criar tarefas
  const podeGerenciar = ['PROFISSIONAL', 'ADMIN'].includes(user?.tipo_usuario)
  const ehResponsavel = user?.tipo_usuario === 'RESPONSAVEL'

  useEffect(() => {
    carregarTarefas()
    if (podeGerenciar) {
      carregarPacientes()
      carregarProfissionais()
    }
  }, [empresaSelecionada?.id, filtroStatus, filtroPaciente])

  const carregarTarefas = async () => {
    const filtros = {}
    if (filtroStatus) filtros.status = filtroStatus
    if (filtroPaciente) filtros.paciente_id = filtroPaciente
    if (empresaSelecionada?.id) filtros.empresa_id = empresaSelecionada.id
    if (ehResponsavel) filtros.apenas_pendentes = false
    
    await listar(filtros)
  }

  const carregarPacientes = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/pacientes`, {
        headers: {
          'Authorization': `Bearer ${getMainAccessToken()}`
        }
      })
      const dados = await response.json()
      setPacientes(dados)
    } catch (err) {
      console.error('Erro ao carregar pacientes:', err)
    }
  }

  const carregarProfissionais = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/profissionais`, {
        headers: {
          'Authorization': `Bearer ${getMainAccessToken()}`
        }
      })
      const dados = await response.json()
      setProfissionais(dados)
    } catch (err) {
      console.error('Erro ao carregar profissionais:', err)
    }
  }

  const handleVerDetalhes = async (tarefa) => {
    setTarefaSelecionada(tarefa)
    setCarregandoAnexos(true)
    try {
      const anexos = await listarAnexos(tarefa.id)
      setAnexosSelecionada(anexos || [])
    } catch (err) {
      console.error('Erro ao carregar anexos:', err)
    } finally {
      setCarregandoAnexos(false)
    }
    setShowDialogDetalhes(true)
  }

  const handleDeletarTarefa = async (tarefaId) => {
    if (!window.confirm('Tem certeza que deseja deletar esta tarefa?')) {
      return
    }
    
    try {
      await deletar(tarefaId)
      toast({
        title: 'Sucesso',
        description: 'Tarefa deletada com sucesso'
      })
      carregarTarefas()
    } catch (err) {
      toast({
        title: 'Erro',
        description: 'Erro ao deletar tarefa',
        variant: 'destructive'
      })
    }
  }

  const handleDeletarAnexo = async (anexoId) => {
    if (!window.confirm('Tem certeza que deseja deletar este anexo?')) {
      return
    }
    
    try {
      await deletarAnexo(anexoId)
      setAnexosSelecionada(anexosSelecionada.filter(a => a.id !== anexoId))
      toast({
        title: 'Sucesso',
        description: 'Anexo deletado com sucesso'
      })
    } catch (err) {
      toast({
        title: 'Erro',
        description: 'Erro ao deletar anexo',
        variant: 'destructive'
      })
    }
  }

  const handleDownloadAnexo = async (anexo) => {
    try {
      await downloadAnexo(anexo.id, anexo.nome_arquivo)
      toast({
        title: 'Sucesso',
        description: 'Download iniciado'
      })
    } catch (err) {
      toast({
        title: 'Erro',
        description: 'Erro ao fazer download',
        variant: 'destructive'
      })
    }
  }

  const handleTarefaCriada = () => {
    setShowDialogCriar(false)
    carregarTarefas()
    toast({
      title: 'Sucesso',
      description: 'Tarefa criada com sucesso'
    })
  }

  const getStatusBadge = (status) => {
    const variants = {
      'Pendente': 'bg-yellow-100 text-yellow-800',
      'Em Progresso': 'bg-blue-100 text-blue-800',
      'Concluída': 'bg-green-100 text-green-800',
      'Atrasada': 'bg-red-100 text-red-800'
    }
    const icons = {
      'Pendente': Clock,
      'Em Progresso': AlertTriangle,
      'Concluída': CheckCircle2,
      'Atrasada': AlertCircle
    }
    const Icon = icons[status]
    
    return (
      <Badge className={variants[status] || 'bg-gray-100 text-gray-800'}>
        {Icon && <Icon className="w-3 h-3 mr-1" />}
        {status}
      </Badge>
    )
  }

  const formatarData = (data) => {
    if (!data) return '-'
    return new Date(data).toLocaleDateString('pt-BR')
  }

  const formatarTamanho = (bytes) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i]
  }

  if (carregando && tarefas.length === 0) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tarefas</h1>
          <p className="text-gray-600 mt-2">Gerenciar tarefas terapêuticas para pacientes</p>
        </div>
        
        {podeGerenciar && (
          <Dialog open={showDialogCriar} onOpenChange={setShowDialogCriar}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" />
                Nova Tarefa
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Criar Nova Tarefa</DialogTitle>
                <DialogDescription>
                  Preencha os dados para criar uma nova tarefa terapêutica
                </DialogDescription>
              </DialogHeader>
              <CriarTarefa 
                onSucesso={handleTarefaCriada}
                pacientes={pacientes}
              />
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Filtros */}
      <div className="flex gap-4 flex-wrap">
        <div className="flex-1 min-w-[200px]">
          <Select value={filtroStatus} onValueChange={(val) => {
            setFiltroStatus(val)
            setTimeout(carregarTarefas, 100)
          }}>
            <SelectTrigger>
              <SelectValue placeholder="Filtrar por status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Todos os Status</SelectItem>
              <SelectItem value="PENDENTE">Pendente</SelectItem>
              <SelectItem value="EM_PROGRESSO">Em Progresso</SelectItem>
              <SelectItem value="CONCLUIDA">Concluída</SelectItem>
              <SelectItem value="ATRASADA">Atrasada</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {podeGerenciar && (
          <div className="flex-1 min-w-[200px]">
            <Select value={filtroPaciente} onValueChange={(val) => {
              setFiltroPaciente(val)
              setTimeout(carregarTarefas, 100)
            }}>
              <SelectTrigger>
                <SelectValue placeholder="Filtrar por paciente" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Todos os Pacientes</SelectItem>
                {pacientes.map(p => (
                  <SelectItem key={p.id} value={p.id.toString()}>
                    {p.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Erro */}
      {erro && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-red-900">Erro</p>
            <p className="text-sm text-red-700">{erro}</p>
          </div>
        </div>
      )}

      {/* Lista de Tarefas */}
      <div className="grid gap-4">
        {tarefas.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-gray-600">Nenhuma tarefa encontrada</p>
            </CardContent>
          </Card>
        ) : (
          tarefas.map(tarefa => (
            <Card key={tarefa.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-6">
                <div className="space-y-4">
                  {/* Header */}
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold">{tarefa.titulo}</h3>
                      <p className="text-sm text-gray-600 mt-1">{tarefa.descricao}</p>
                    </div>
                    {getStatusBadge(tarefa.status)}
                  </div>

                  {/* Info Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Paciente</p>
                      <p className="font-medium">{tarefa.paciente_nome || '-'}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Profissional</p>
                      <p className="font-medium">{tarefa.profissional_nome || '-'}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Criada em</p>
                      <p className="font-medium">{formatarData(tarefa.data_criacao)}</p>
                    </div>
                    {tarefa.data_vencimento && (
                      <div>
                        <p className="text-gray-600">Vence em</p>
                        <p className="font-medium">{formatarData(tarefa.data_vencimento)}</p>
                      </div>
                    )}
                  </div>

                  {/* Conclusão */}
                  {tarefa.concluida && tarefa.descricao_conclusao && (
                    <div className="bg-green-50 border border-green-200 rounded p-3">
                      <p className="text-sm font-medium text-green-900">Como foi realizada:</p>
                      <p className="text-sm text-green-800 mt-1">{tarefa.descricao_conclusao}</p>
                    </div>
                  )}

                  {/* Anexos */}
                  {tarefa.total_anexos > 0 && (
                    <div className="bg-blue-50 border border-blue-200 rounded p-3">
                      <p className="text-sm font-medium text-blue-900">
                        Anexos: {tarefa.total_anexos} arquivo(s)
                      </p>
                    </div>
                  )}

                  {/* Ações */}
                  <div className="flex gap-2 pt-4 border-t">
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => handleVerDetalhes(tarefa)}
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          Detalhes
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl">
                        <DialogHeader>
                          <DialogTitle>{tarefaSelecionada?.titulo}</DialogTitle>
                        </DialogHeader>
                        
                        {tarefaSelecionada && (
                          <div className="space-y-4">
                            {/* Instruções */}
                            {tarefaSelecionada.instrucoes && (
                              <div>
                                <h4 className="font-semibold mb-2">Instruções</h4>
                                <div className="bg-gray-50 p-3 rounded text-sm">
                                  {tarefaSelecionada.instrucoes}
                                </div>
                              </div>
                            )}

                            {/* Status */}
                            <div className="flex items-center gap-4">
                              <div>
                                <p className="text-sm text-gray-600">Status</p>
                                <p className="font-medium">{tarefaSelecionada.status}</p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-600">Concluída</p>
                                <p className="font-medium">{tarefaSelecionada.concluida ? 'Sim' : 'Não'}</p>
                              </div>
                            </div>

                            {/* Observações */}
                            {tarefaSelecionada.observacoes_responsavel && (
                              <div>
                                <h4 className="font-semibold mb-2">Observações do Responsável</h4>
                                <p className="text-sm bg-gray-50 p-3 rounded">
                                  {tarefaSelecionada.observacoes_responsavel}
                                </p>
                              </div>
                            )}

                            {/* Anexos */}
                            <div>
                              <h4 className="font-semibold mb-3">Anexos ({anexosSelecionada.length})</h4>
                              {carregandoAnexos ? (
                                <p className="text-sm text-gray-600">Carregando anexos...</p>
                              ) : anexosSelecionada.length === 0 ? (
                                <p className="text-sm text-gray-600">Nenhum anexo</p>
                              ) : (
                                <div className="space-y-2">
                                  {anexosSelecionada.map(anexo => (
                                    <div 
                                      key={anexo.id}
                                      className="flex items-center justify-between p-3 bg-gray-50 rounded border"
                                    >
                                      <div className="flex-1 min-w-0">
                                        <p className="font-medium text-sm truncate">{anexo.nome_arquivo}</p>
                                        <p className="text-xs text-gray-600">{formatarTamanho(anexo.tamanho_bytes)}</p>
                                        {anexo.descricao && (
                                          <p className="text-xs text-gray-700 mt-1">{anexo.descricao}</p>
                                        )}
                                      </div>
                                      <div className="flex gap-1 ml-2">
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => handleDownloadAnexo(anexo)}
                                        >
                                          <FileDown className="w-4 h-4" />
                                        </Button>
                                        {podeGerenciar && (
                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            className="text-red-600 hover:text-red-700"
                                            onClick={() => handleDeletarAnexo(anexo.id)}
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </Button>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </DialogContent>
                    </Dialog>

                    {podeGerenciar && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleDeletarTarefa(tarefa.id)}
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Deletar
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
