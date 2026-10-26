import { useState, useCallback } from 'react'
import api from '@/lib/api'

export function useTarefas() {
  const [tarefas, setTarefas] = useState([])
  const [tarefa, setTarefa] = useState(null)
  const [anexos, setAnexos] = useState([])
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState(null)
  const [resumo, setResumo] = useState(null)

  // Listar tarefas com filtros
  const listar = useCallback(async (filtros = {}) => {
    setCarregando(true)
    setErro(null)
    try {
      const dados = await api.getTarefas(filtros)
      setTarefas(dados)
      return dados
    } catch (err) {
      const mensagem = err.mensagem || 'Erro ao carregar tarefas'
      setErro(mensagem)
      console.error('Erro em listar tarefas:', err)
    } finally {
      setCarregando(false)
    }
  }, [])

  // Obter uma tarefa específica
  const obter = useCallback(async (tarefaId) => {
    setCarregando(true)
    setErro(null)
    try {
      const dados = await api.getTarefa(tarefaId)
      setTarefa(dados)
      return dados
    } catch (err) {
      const mensagem = err.mensagem || 'Erro ao obter tarefa'
      setErro(mensagem)
      console.error('Erro em obter tarefa:', err)
    } finally {
      setCarregando(false)
    }
  }, [])

  // Listar tarefas de um paciente
  const listarPaciente = useCallback(async (pacienteId) => {
    setCarregando(true)
    setErro(null)
    try {
      const dados = await api.getTarefasPaciente(pacienteId)
      setTarefas(dados)
      return dados
    } catch (err) {
      const mensagem = err.mensagem || 'Erro ao carregar tarefas do paciente'
      setErro(mensagem)
      console.error('Erro em listar tarefas paciente:', err)
    } finally {
      setCarregando(false)
    }
  }, [])

  // Criar tarefa
  const criar = useCallback(async (dados) => {
    setCarregando(true)
    setErro(null)
    try {
      const novaTarefa = await api.createTarefa(dados)
      setTarefas([...tarefas, novaTarefa])
      return novaTarefa
    } catch (err) {
      const mensagem = err.mensagem || 'Erro ao criar tarefa'
      setErro(mensagem)
      console.error('Erro em criar tarefa:', err)
      throw err
    } finally {
      setCarregando(false)
    }
  }, [tarefas])

  // Atualizar tarefa
  const atualizar = useCallback(async (tarefaId, dados) => {
    setCarregando(true)
    setErro(null)
    try {
      const tarefaAtualizada = await api.updateTarefa(tarefaId, dados)
      setTarefas(tarefas.map(t => t.id === tarefaId ? tarefaAtualizada : t))
      if (tarefa && tarefa.id === tarefaId) {
        setTarefa(tarefaAtualizada)
      }
      return tarefaAtualizada
    } catch (err) {
      const mensagem = err.mensagem || 'Erro ao atualizar tarefa'
      setErro(mensagem)
      console.error('Erro em atualizar tarefa:', err)
      throw err
    } finally {
      setCarregando(false)
    }
  }, [tarefas, tarefa])

  // Deletar tarefa
  const deletar = useCallback(async (tarefaId) => {
    setCarregando(true)
    setErro(null)
    try {
      await api.deleteTarefa(tarefaId)
      setTarefas(tarefas.filter(t => t.id !== tarefaId))
      return true
    } catch (err) {
      const mensagem = err.mensagem || 'Erro ao deletar tarefa'
      setErro(mensagem)
      console.error('Erro em deletar tarefa:', err)
      throw err
    } finally {
      setCarregando(false)
    }
  }, [tarefas])

  // Obter resumo
  const obterResumo = useCallback(async () => {
    setCarregando(true)
    setErro(null)
    try {
      const dados = await api.getTarefasDashboard()
      setResumo(dados.resumo)
      return dados.resumo
    } catch (err) {
      const mensagem = err.mensagem || 'Erro ao obter resumo'
      setErro(mensagem)
      console.error('Erro em obter resumo:', err)
    } finally {
      setCarregando(false)
    }
  }, [])

  // Upload de anexo
  const uploadAnexo = useCallback(async (tarefaId, arquivo, descricao = '') => {
    setCarregando(true)
    setErro(null)
    try {
      const novoAnexo = await api.uploadAnexoTarefa(tarefaId, arquivo, descricao)
      setAnexos([...anexos, novoAnexo])
      return novoAnexo
    } catch (err) {
      const mensagem = err.mensagem || 'Erro ao fazer upload do anexo'
      setErro(mensagem)
      console.error('Erro em upload anexo:', err)
      throw err
    } finally {
      setCarregando(false)
    }
  }, [anexos])

  // Listar anexos de uma tarefa
  const listarAnexos = useCallback(async (tarefaId) => {
    setCarregando(true)
    setErro(null)
    try {
      const dados = await api.getAnexosTarefa(tarefaId)
      setAnexos(dados)
      return dados
    } catch (err) {
      const mensagem = err.mensagem || 'Erro ao carregar anexos'
      setErro(mensagem)
      console.error('Erro em listar anexos:', err)
    } finally {
      setCarregando(false)
    }
  }, [])

  // Deletar anexo
  const deletarAnexo = useCallback(async (anexoId) => {
    setCarregando(true)
    setErro(null)
    try {
      await api.deleteAnexoTarefa(anexoId)
      setAnexos(anexos.filter(a => a.id !== anexoId))
      return true
    } catch (err) {
      const mensagem = err.mensagem || 'Erro ao deletar anexo'
      setErro(mensagem)
      console.error('Erro em deletar anexo:', err)
      throw err
    } finally {
      setCarregando(false)
    }
  }, [anexos])

  // Download de anexo
  const downloadAnexo = useCallback(async (anexoId, nomeArquivo) => {
    setCarregando(true)
    setErro(null)
    try {
      await api.downloadAnexoTarefa(anexoId, nomeArquivo)
    } catch (err) {
      const mensagem = err.mensagem || 'Erro ao fazer download'
      setErro(mensagem)
      console.error('Erro em download anexo:', err)
      throw err
    } finally {
      setCarregando(false)
    }
  }, [])

  return {
    tarefas,
    tarefa,
    anexos,
    carregando,
    erro,
    resumo,
    listar,
    obter,
    listarPaciente,
    criar,
    atualizar,
    deletar,
    obterResumo,
    uploadAnexo,
    listarAnexos,
    deletarAnexo,
    downloadAnexo
  }
}
