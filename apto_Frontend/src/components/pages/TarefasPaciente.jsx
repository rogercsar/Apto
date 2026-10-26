import { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useTarefas } from '@/hooks/useTarefas'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { AlertCircle, FileDown, Upload, Trash2, Eye, Plus, CheckCircle2, Clock, AlertTriangle } from 'lucide-react'
import CriarTarefa from './CriarTarefa'

export default function TarefasPaciente({ pacienteId, pacienteNome }) {
  const { user } = useAuth()
  const { toast } = useToast()
  const {
    tarefas,
    carregando,
    erro,
    listarPaciente,
    atualizar,
    deletar,
    uploadAnexo,
    listarAnexos,
    deletarAnexo,
    downloadAnexo
  } = useTarefas()

  const [tarefaSelecionada, setTarefaSelecionada] = useState(null)
  const [anexos, setAnexos] = useState([])
  const [carregandoAnexos, setCarregandoAnexos] = useState(false)
  const [showDetalhes, setShowDetalhes] = useState(false)
  const [showCriar, setShowCriar] = useState(false)
  const [showAtualizar, setShowAtualizar] = useState(false)
  const [carregandoUpload, setCarregandoUpload] = useState(false)
  
  // Form de atualização
  const [formUpdate, setFormUpdate] = useState({
    concluida: false,
    descricao_conclusao: '',
    observacoes_responsavel: ''
  })

  const podeGerenciar = ['PROFISSIONAL', 'ADMIN'].includes(user?.tipo_usuario)
  const ehResponsavel = user?.tipo_usuario === 'RESPONSAVEL'

  useEffect(() => {
    carregarTarefas()
  }, [pacienteId])

  const carregarTarefas = async () => {
    await listarPaciente(pacienteId)
  }

  const handleVerDetalhes = async (tarefa) => {
    setTarefaSelecionada(tarefa)
    setFormUpdate({
      concluida: tarefa.concluida,
      descricao_conclusao: tarefa.descricao_conclusao || '',
      observacoes_responsavel: tarefa.observacoes_responsavel || ''
    })
    
    setCarregandoAnexos(true)
    try {
      const anexosData = await listarAnexos(tarefa.id)
      setAnexos(anexosData || [])
    } catch (err) {
      console.error('Erro ao carregar anexos:', err)
    } finally {
      setCarregandoAnexos(false)
    }
    setShowDetalhes(true)
  }

  const handleUploadAnexo = async (e, tarefaId) => {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return

    const descricao = prompt('Descrição do anexo (opcional):') || ''
    
    setCarregandoUpload(true)
    try {
      await uploadAnexo(tarefaId, arquivo, descricao)
      
      // Recarregar anexos
      const anexosData = await listarAnexos(tarefaId)
      setAnexos(anexosData || [])
      
      toast({
        title: 'Sucesso',
        description: 'Arquivo enviado com sucesso'
      })
    } catch (err) {
      toast({
        title: 'Erro',
        description: 'Erro ao fazer upload do arquivo',
        variant: 'destructive'
      })
    } finally {
      setCarregandoUpload(false)
    }
  }

  const handleSalvarAtualizado = async () => {
    if (!tarefaSelecionada) return

    try {
      await atualizar(tarefaSelecionada.id, {
        concluida: formUpdate.concluida,
        descricao_conclusao: formUpdate.descricao_conclusao,
        observacoes_responsavel: formUpdate.observacoes_responsavel
      })

      toast({
        title: 'Sucesso',
        description: 'Tarefa atualizada com sucesso'
      })

      setShowDetalhes(false)
      carregarTarefas()
    } catch (err) {
      toast({
        title: 'Erro',
        description: 'Erro ao atualizar tarefa',
        variant: 'destructive'
      })
    }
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
      setShowDetalhes(false)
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
    if (!window.confirm('Tem certeza?')) return

    try {
      await deletarAnexo(anexoId)
      setAnexos(anexos.filter(a => a.id !== anexoId))
      toast({
        title: 'Sucesso',
        description: 'Anexo deletado'
      })
    } catch (err) {
      toast({
        title: 'Erro',
        description: 'Erro ao deletar anexo',
        variant: 'destructive'
      })
    }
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

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Tarefas</h3>
        {podeGerenciar && (
          <Dialog open={showCriar} onOpenChange={setShowCriar}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-2">
                <Plus className="w-4 h-4" />
                Nova Tarefa
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Criar Nova Tarefa para {pacienteNome}</DialogTitle>
                <DialogDescription>
                  Preencha os dados da tarefa terapêutica
                </DialogDescription>
              </DialogHeader>
              <CriarTarefa
                onSucesso={() => {
                  setShowCriar(false)
                  carregarTarefas()
                }}
                pacientes={[{ id: pacienteId, nome: pacienteNome }]}
              />
            </DialogContent>
          </Dialog>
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
      {carregando ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
        </div>
      ) : tarefas.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-gray-600">Nenhuma tarefa para este paciente</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {tarefas.map(tarefa => (
            <Card key={tarefa.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="pt-4">
                <div className="space-y-3">
                  {/* Header */}
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex-1">
                      <h4 className="font-semibold text-sm">{tarefa.titulo}</h4>
                      <p className="text-xs text-gray-600 mt-1">{tarefa.descricao}</p>
                    </div>
                    {getStatusBadge(tarefa.status)}
                  </div>

                  {/* Info */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-gray-600">Prof.</p>
                      <p className="font-medium">{tarefa.profissional_nome}</p>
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
                    <div>
                      <p className="text-gray-600">Anexos</p>
                      <p className="font-medium">{tarefa.total_anexos}</p>
                    </div>
                  </div>

                  {/* Status conclusão */}
                  {tarefa.concluida && (
                    <div className="bg-green-50 border border-green-200 rounded p-2">
                      <p className="text-xs font-medium text-green-900">✓ Concluída</p>
                      {tarefa.descricao_conclusao && (
                        <p className="text-xs text-green-800 mt-1">{tarefa.descricao_conclusao}</p>
                      )}
                    </div>
                  )}

                  {/* Ações */}
                  <div className="flex gap-2 pt-3 border-t">
                    <Dialog open={showDetalhes} onOpenChange={setShowDetalhes}>
                      <DialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs"
                          onClick={() => handleVerDetalhes(tarefa)}
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          Detalhes
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl">
                        <DialogHeader>
                          <DialogTitle>{tarefaSelecionada?.titulo}</DialogTitle>
                        </DialogHeader>

                        {tarefaSelecionada && (
                          <div className="space-y-4 max-h-[60vh] overflow-y-auto">
                            {/* Instruções */}
                            <div>
                              <h4 className="font-semibold text-sm mb-2">Instruções</h4>
                              <div className="bg-gray-50 p-3 rounded text-sm whitespace-pre-wrap">
                                {tarefaSelecionada.instrucoes}
                              </div>
                            </div>

                            {/* Form para responsável atualizar */}
                            {ehResponsavel && (
                              <div className="border-t pt-4">
                                <h4 className="font-semibold text-sm mb-3">Status da Tarefa</h4>
                                
                                <div className="space-y-3">
                                  {/* Concluída */}
                                  <div className="flex items-center gap-3">
                                    <Checkbox
                                      id="concluida"
                                      checked={formUpdate.concluida}
                                      onCheckedChange={(checked) =>
                                        setFormUpdate(prev => ({
                                          ...prev,
                                          concluida: checked
                                        }))
                                      }
                                    />
                                    <label htmlFor="concluida" className="text-sm font-medium cursor-pointer">
                                      Marcar como concluída
                                    </label>
                                  </div>

                                  {/* Descrição de conclusão */}
                                  <div>
                                    <label htmlFor="desc_conclusao" className="text-sm font-medium block mb-2">
                                      Como foi realizada?
                                    </label>
                                    <Textarea
                                      id="desc_conclusao"
                                      placeholder="Descreva como a tarefa foi realizada..."
                                      value={formUpdate.descricao_conclusao}
                                      onChange={(e) =>
                                        setFormUpdate(prev => ({
                                          ...prev,
                                          descricao_conclusao: e.target.value
                                        }))
                                      }
                                      rows={3}
                                    />
                                  </div>

                                  {/* Observações */}
                                  <div>
                                    <label htmlFor="obs" className="text-sm font-medium block mb-2">
                                      Observações Adicionais
                                    </label>
                                    <Textarea
                                      id="obs"
                                      placeholder="Adicione observações importantes..."
                                      value={formUpdate.observacoes_responsavel}
                                      onChange={(e) =>
                                        setFormUpdate(prev => ({
                                          ...prev,
                                          observacoes_responsavel: e.target.value
                                        }))
                                      }
                                      rows={2}
                                    />
                                  </div>

                                  <Button
                                    onClick={handleSalvarAtualizado}
                                    className="w-full"
                                  >
                                    Salvar Atualizações
                                  </Button>
                                </div>
                              </div>
                            )}

                            {/* Anexos */}
                            <div className="border-t pt-4">
                              <h4 className="font-semibold text-sm mb-3">Anexos ({anexos.length})</h4>

                              {ehResponsavel && (
                                <div className="mb-3">
                                  <label htmlFor="upload-anexo" className="block">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="w-full gap-2"
                                      disabled={carregandoUpload}
                                      asChild
                                    >
                                      <span>
                                        <Upload className="w-4 h-4" />
                                        {carregandoUpload ? 'Enviando...' : 'Enviar Anexo'}
                                      </span>
                                    </Button>
                                  </label>
                                  <input
                                    id="upload-anexo"
                                    type="file"
                                    className="hidden"
                                    onChange={(e) => handleUploadAnexo(e, tarefaSelecionada.id)}
                                    disabled={carregandoUpload}
                                  />
                                </div>
                              )}

                              {carregandoAnexos ? (
                                <p className="text-sm text-gray-600">Carregando...</p>
                              ) : anexos.length === 0 ? (
                                <p className="text-sm text-gray-600">Nenhum anexo</p>
                              ) : (
                                <div className="space-y-2">
                                  {anexos.map(anexo => (
                                    <div
                                      key={anexo.id}
                                      className="flex items-center justify-between p-2 bg-gray-50 rounded border text-sm"
                                    >
                                      <div className="flex-1 min-w-0">
                                        <p className="font-medium truncate">{anexo.nome_arquivo}</p>
                                        <p className="text-xs text-gray-600">{formatarTamanho(anexo.tamanho_bytes)}</p>
                                      </div>
                                      <div className="flex gap-1 ml-2">
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          className="h-8 w-8 p-0"
                                          onClick={() => downloadAnexo(anexo.id, anexo.nome_arquivo)}
                                        >
                                          <FileDown className="w-4 h-4" />
                                        </Button>
                                        {podeGerenciar && (
                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            className="h-8 w-8 p-0 text-red-600"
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

                            {/* Ações */}
                            {podeGerenciar && (
                              <div className="border-t pt-4 flex gap-2">
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  className="w-full"
                                  onClick={() => {
                                    handleDeletarTarefa(tarefaSelecionada.id)
                                  }}
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />
                                  Deletar Tarefa
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </DialogContent>
                    </Dialog>

                    {podeGerenciar && (
                      <Button
                        variant="destructive"
                        size="sm"
                        className="text-xs"
                        onClick={() => handleDeletarTarefa(tarefa.id)}
                      >
                        <Trash2 className="w-3 h-3 mr-1" />
                        Deletar
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
