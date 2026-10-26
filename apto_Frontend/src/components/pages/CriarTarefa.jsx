import { useState } from 'react'
import { useTarefas } from '@/hooks/useTarefas'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AlertCircle } from 'lucide-react'

export default function CriarTarefa({ onSucesso, pacientes = [] }) {
  const { criar, carregando, erro } = useTarefas()
  const { toast } = useToast()
  
  const [formData, setFormData] = useState({
    paciente_id: '',
    titulo: '',
    descricao: '',
    instrucoes: '',
    data_vencimento: ''
  })

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSelectChange = (name, value) => {
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // Validações
    if (!formData.paciente_id.trim()) {
      toast({
        title: 'Erro',
        description: 'Selecione um paciente',
        variant: 'destructive'
      })
      return
    }

    if (!formData.titulo.trim()) {
      toast({
        title: 'Erro',
        description: 'Título da tarefa é obrigatório',
        variant: 'destructive'
      })
      return
    }

    if (!formData.instrucoes.trim()) {
      toast({
        title: 'Erro',
        description: 'Instruções são obrigatórias',
        variant: 'destructive'
      })
      return
    }

    try {
      const dados = {
        ...formData,
        paciente_id: parseInt(formData.paciente_id)
      }

      if (formData.data_vencimento) {
        // Converter para ISO string com horário
        const [date, time] = formData.data_vencimento.split('T')
        if (date && time) {
          dados.data_vencimento = `${date}T${time}:00`
        }
      } else {
        delete dados.data_vencimento
      }

      await criar(dados)
      
      // Resetar formulário
      setFormData({
        paciente_id: '',
        titulo: '',
        descricao: '',
        instrucoes: '',
        data_vencimento: ''
      })

      toast({
        title: 'Sucesso',
        description: 'Tarefa criada com sucesso!'
      })

      onSucesso?.()
    } catch (err) {
      console.error('Erro ao criar tarefa:', err)
      toast({
        title: 'Erro',
        description: erro || 'Erro ao criar tarefa',
        variant: 'destructive'
      })
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {erro && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-red-900">Erro</p>
            <p className="text-sm text-red-700">{erro}</p>
          </div>
        </div>
      )}

      {/* Paciente */}
      <div className="space-y-2">
        <label className="text-sm font-medium">
          Paciente <span className="text-red-500">*</span>
        </label>
        <Select 
          value={formData.paciente_id} 
          onValueChange={(value) => handleSelectChange('paciente_id', value)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Selecione um paciente" />
          </SelectTrigger>
          <SelectContent>
            {pacientes.map(p => (
              <SelectItem key={p.id} value={p.id.toString()}>
                {p.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Título */}
      <div className="space-y-2">
        <label htmlFor="titulo" className="text-sm font-medium">
          Título da Tarefa <span className="text-red-500">*</span>
        </label>
        <Input
          id="titulo"
          name="titulo"
          value={formData.titulo}
          onChange={handleChange}
          placeholder="Ex: Exercício de pronúncia"
          required
        />
      </div>

      {/* Descrição */}
      <div className="space-y-2">
        <label htmlFor="descricao" className="text-sm font-medium">
          Descrição
        </label>
        <Textarea
          id="descricao"
          name="descricao"
          value={formData.descricao}
          onChange={handleChange}
          placeholder="Descrição breve da tarefa"
          rows={3}
        />
      </div>

      {/* Instruções */}
      <div className="space-y-2">
        <label htmlFor="instrucoes" className="text-sm font-medium">
          Instruções Detalhadas <span className="text-red-500">*</span>
        </label>
        <Textarea
          id="instrucoes"
          name="instrucoes"
          value={formData.instrucoes}
          onChange={handleChange}
          placeholder="Descreva em detalhes como a tarefa deve ser realizada. Ex: Fazer 10 repetições, 2x ao dia"
          rows={4}
          required
        />
      </div>

      {/* Data de Vencimento */}
      <div className="space-y-2">
        <label htmlFor="data_vencimento" className="text-sm font-medium">
          Data de Vencimento (opcional)
        </label>
        <Input
          id="data_vencimento"
          name="data_vencimento"
          type="datetime-local"
          value={formData.data_vencimento}
          onChange={handleChange}
        />
      </div>

      {/* Botões */}
      <div className="flex justify-end gap-3 pt-4">
        <Button
          type="submit"
          disabled={carregando}
        >
          {carregando ? (
            <>
              <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></span>
              Criando...
            </>
          ) : (
            'Criar Tarefa'
          )}
        </Button>
      </div>
    </form>
  )
}
