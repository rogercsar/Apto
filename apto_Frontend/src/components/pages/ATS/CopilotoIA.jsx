import React, { useEffect, useState, useRef } from 'react'
import { 
  Sparkles, 
  Plus, 
  Trash2, 
  Send, 
  Brain, 
  MessageSquare, 
  User, 
  Bot, 
  Loader2, 
  ChevronDown, 
  ChevronUp, 
  Terminal, 
  HelpCircle 
} from 'lucide-react'
import api from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export default function CopilotoIA() {
  const { empresaSelecionada } = useEmpresa()
  const { toast } = useToast()
  const [conversas, setConversas] = useState([])
  const [selectedConversaId, setSelectedConversaId] = useState(null)
  const [mensagens, setMensagens] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [loadingConversas, setLoadingConversas] = useState(false)
  const [loadingMensagens, setLoadingMensagens] = useState(false)
  const [sendingMessage, setSendingMessage] = useState(false)
  
  // Control collapsing thoughts for agent messages
  const [expandedThoughts, setExpandedThoughts] = useState({})

  const mensagensEndRef = useRef(null)

  useEffect(() => {
    if (empresaSelecionada?.id) {
      loadConversas()
    }
  }, [empresaSelecionada?.id])

  useEffect(() => {
    if (selectedConversaId) {
      loadMensagens(selectedConversaId)
    } else {
      setMensagens([])
    }
  }, [selectedConversaId])

  useEffect(() => {
    scrollToBottom()
  }, [mensagens])

  const scrollToBottom = () => {
    mensagensEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const loadConversas = async () => {
    try {
      setLoadingConversas(true)
      const data = await api.listarConversas(empresaSelecionada.id)
      setConversas(data)
    } catch (err) {
      toast({
        title: 'Erro ao carregar conversas',
        description: err?.message || 'Falha ao buscar histórico de conversas.',
        variant: 'destructive'
      })
    } finally {
      setLoadingConversas(false)
    }
  }

  const loadMensagens = async (conversaId) => {
    try {
      setLoadingMensagens(true)
      const data = await api.listarMensagens(conversaId, empresaSelecionada.id)
      setMensagens(data)
    } catch (err) {
      toast({
        title: 'Erro ao carregar histórico',
        description: err?.message || 'Falha ao carregar mensagens desta conversa.',
        variant: 'destructive'
      })
    } finally {
      setLoadingMensagens(false)
    }
  }

  const handleCriarConversa = async () => {
    try {
      const data = await api.criarConversa({ titulo: 'Nova conversa' }, empresaSelecionada.id)
      setConversas(prev => [data, ...prev])
      setSelectedConversaId(data.id)
    } catch (err) {
      toast({
        title: 'Erro ao criar conversa',
        description: err?.message || 'Não foi possível iniciar uma nova sessão.',
        variant: 'destructive'
      })
    }
  }

  const handleDeletarConversa = async (e, conversaId) => {
    e.stopPropagation()
    if (!window.confirm('Tem certeza que deseja apagar esta conversa?')) return

    try {
      await api.deletarConversa(conversaId, empresaSelecionada.id)
      setConversas(prev => prev.filter(c => c.id !== conversaId))
      if (selectedConversaId === conversaId) {
        setSelectedConversaId(null)
      }
      toast({ title: 'Conversa removida' })
    } catch (err) {
      toast({
        title: 'Erro ao remover conversa',
        description: err?.message || 'Falha ao deletar a sessão de chat.',
        variant: 'destructive'
      })
    }
  }

  const handleEnviarMensagem = async (textToSend = inputValue) => {
    const trimmed = (textToSend || '').strip ? textToSend.trim() : String(textToSend).trim()
    if (!trimmed || !selectedConversaId || sendingMessage) return

    setInputValue('')
    setSendingMessage(true)

    // Optimistically insert user message in chat
    const tempUserMsg = {
      id: Date.now(),
      role: 'user',
      content: trimmed,
      data_criacao: new Date().toISOString()
    }
    setMensagens(prev => [...prev, tempUserMsg])

    try {
      const data = await api.enviarMensagemAgente(selectedConversaId, { message: trimmed }, empresaSelecionada.id)
      
      // Update with database values
      setMensagens(prev => prev.filter(m => m.id !== tempUserMsg.id))
      setMensagens(prev => [...prev, data.pergunta, data.resposta])

      if (data.titulo_conversa) {
        setConversas(prev => prev.map(c => 
          c.id === selectedConversaId ? { ...c, titulo: data.titulo_conversa } : c
        ))
      }
    } catch (err) {
      toast({
        title: 'Erro ao obter resposta da IA',
        description: err?.message || 'O agente ReAct encontrou uma falha no processamento.',
        variant: 'destructive'
      })
      setMensagens(prev => prev.filter(m => m.id !== tempUserMsg.id))
    } finally {
      setSendingMessage(false)
    }
  }

  const toggleThought = (msgId) => {
    setExpandedThoughts(prev => ({
      ...prev,
      [msgId]: !prev[msgId]
    }))
  }

  const sugestoes = [
    "Quais vagas estão abertas atualmente?",
    "Me mostre os candidatos da vaga de Desenvolvedor",
    "Qual é o perfil comportamental/DISC do candidato João?",
    "O candidato João Silva possui anotações de RH ou restrições?",
    "Quais são os requisitos da vaga de Gerente?"
  ]

  return (
    <div className="flex h-[calc(100vh-140px)] border rounded-2xl bg-white overflow-hidden shadow-md">
      {/* Conversations Sidebar */}
      <div className="w-80 border-r flex flex-col bg-slate-50/50">
        <div className="p-4 border-b">
          <Button 
            onClick={handleCriarConversa} 
            className="w-full flex items-center justify-center gap-2 bg-[#5C7362] hover:bg-[#4A5D4F] text-white"
          >
            <Plus className="w-4 h-4" />
            Nova Conversa
          </Button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loadingConversas ? (
            <div className="flex items-center justify-center py-10 text-xs text-muted-foreground">
              <Loader2 className="w-4 h-4 mr-2 animate-spin text-[#5C7362]" />
              Carregando conversas...
            </div>
          ) : conversas.length === 0 ? (
            <div className="text-center py-10 px-4">
              <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-400 font-medium">Nenhum chat iniciado</p>
            </div>
          ) : (
            conversas.map(conversa => {
              const isSelected = selectedConversaId === conversa.id
              return (
                <div
                  key={conversa.id}
                  onClick={() => setSelectedConversaId(conversa.id)}
                  className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all duration-200 ${
                    isSelected 
                      ? 'bg-[#5C7362] text-white shadow-sm font-semibold' 
                      : 'hover:bg-slate-200/50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MessageSquare className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-slate-400'}`} />
                    <span className="text-sm truncate select-none">{conversa.titulo}</span>
                  </div>
                  <button
                    onClick={(e) => handleDeletarConversa(e, conversa.id)}
                    className={`opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-black/10 transition-all ${
                      isSelected ? 'text-white/80 hover:text-white' : 'text-slate-400 hover:text-red-500'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Conversation Area */}
      <div className="flex-1 flex flex-col bg-slate-50/20">
        {!selectedConversaId ? (
          /* Welcome State */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center max-w-2xl mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-[#5C7362]/10 flex items-center justify-center mb-6 animate-pulse">
              <Sparkles className="w-8 h-8 text-[#5C7362]" />
            </div>
            <h2 className="text-2xl font-extrabold text-slate-800 tracking-tight">Copiloto Inteligente ATS</h2>
            <p className="text-slate-500 mt-2 text-sm leading-relaxed">
              Pergunte ao agente de IA sobre os candidatos cadastrados, vagas em andamento, processos seletivos e perfil comportamental. O agente usa ferramentas integradas (ReAct) para pesquisar dados em tempo real.
            </p>

            <div className="mt-8 w-full">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 text-left">Ideias de Perguntas:</p>
              <div className="grid grid-cols-1 gap-2.5">
                {sugestoes.map((sug, idx) => (
                  <button
                    key={idx}
                    onClick={async () => {
                      try {
                        const data = await api.criarConversa({ titulo: sug.slice(0, 40) }, empresaSelecionada.id)
                        setConversas(prev => [data, ...prev])
                        setSelectedConversaId(data.id)
                        setTimeout(() => {
                          handleEnviarMensagem(sug)
                        }, 300)
                      } catch (err) {
                        toast({ title: 'Erro ao iniciar conversa' })
                      }
                    }}
                    className="p-3 text-left rounded-xl border bg-white hover:border-[#5C7362] hover:bg-[#5C7362]/5 text-slate-700 text-xs font-semibold shadow-sm transition-all duration-200 flex items-center gap-2"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-[#5C7362] shrink-0" />
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Active Chat */
          <>
            {/* Header */}
            <div className="p-4 border-b bg-white flex items-center justify-between shadow-sm flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#5C7362]/10 flex items-center justify-center">
                  <Brain className="w-5 h-5 text-[#5C7362]" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-800">
                    {conversas.find(c => c.id === selectedConversaId)?.titulo || 'Conversa'}
                  </h3>
                  <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded uppercase tracking-wider">
                    Agente ReAct Ativo
                  </span>
                </div>
              </div>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar bg-slate-50/30">
              {loadingMensagens ? (
                <div className="flex flex-col items-center justify-center py-20 gap-2">
                  <Loader2 className="w-8 h-8 animate-spin text-[#5C7362]" />
                  <p className="text-xs text-muted-foreground font-semibold">Carregando histórico...</p>
                </div>
              ) : mensagens.length === 0 ? (
                <div className="text-center py-20 text-slate-400 text-xs">
                  Envie a primeira mensagem para iniciar o raciocínio do agente!
                </div>
              ) : (
                mensagens.map(msg => {
                  const isUser = msg.role === 'user'
                  return (
                    <div 
                      key={msg.id} 
                      className={`flex gap-4 items-start ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isUser && (
                        <div className="w-8 h-8 rounded-full bg-[#5C7362] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                          <Bot className="w-4 h-4" />
                        </div>
                      )}

                      <div className={`flex flex-col gap-2 max-w-[75%] ${isUser ? 'items-end' : 'items-start'}`}>
                        {!isUser && msg.thought && (
                          <div className="w-full rounded-xl border bg-amber-50/40 border-amber-200/60 overflow-hidden shadow-sm">
                            <button
                              onClick={() => toggleThought(msg.id)}
                              className="w-full flex items-center justify-between p-2.5 bg-amber-50 text-amber-900 text-[10px] font-bold uppercase tracking-wider select-none hover:bg-amber-100/50 transition-colors"
                            >
                              <span className="flex items-center gap-1.5">
                                <Terminal className="w-3.5 h-3.5" />
                                Raciocínio e Uso de Ferramentas (ReAct)
                              </span>
                              {expandedThoughts[msg.id] ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {expandedThoughts[msg.id] && (
                              <pre className="p-3 text-[10px] text-amber-800 font-mono whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto bg-amber-50/10 border-t border-amber-100">
                                {msg.thought}
                              </pre>
                            )}
                          </div>
                        )}

                        <div className={`p-4 rounded-2xl shadow-sm text-sm leading-relaxed whitespace-pre-wrap ${
                          isUser 
                            ? 'bg-[#5C7362] text-white rounded-tr-none' 
                            : 'bg-white text-slate-800 border rounded-tl-none'
                        }`}>
                          {msg.content}
                        </div>
                      </div>

                      {isUser && (
                        <div className="w-8 h-8 rounded-full bg-slate-300 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                          <User className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                  )
                })
              )}
              {sendingMessage && (
                <div className="flex gap-4 items-start justify-start">
                  <div className="w-8 h-8 rounded-full bg-[#5C7362] text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col gap-2 max-w-[70%] items-start">
                    <div className="flex items-center gap-2 p-3 bg-white border rounded-2xl rounded-tl-none text-xs font-semibold text-slate-600 shadow-sm animate-pulse">
                      <Loader2 className="w-4 h-4 animate-spin text-[#5C7362]" />
                      IA está raciocinando e acessando ferramentas...
                    </div>
                  </div>
                </div>
              )}
              <div ref={mensagensEndRef} />
            </div>

            {/* Chat Input */}
            <div className="p-4 border-t bg-white flex-shrink-0">
              <form 
                onSubmit={(e) => {
                  e.preventDefault()
                  handleEnviarMensagem()
                }}
                className="flex gap-3"
              >
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  disabled={sendingMessage}
                  placeholder="Pergunte sobre candidatos, vagas, perfis comportamentais..."
                  className="flex-1 px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-[#5C7362] text-sm bg-slate-50 focus:bg-white transition-all disabled:opacity-50"
                />
                <Button 
                  type="submit" 
                  disabled={sendingMessage || !inputValue.trim()}
                  className="px-4 bg-[#5C7362] hover:bg-[#4A5D4F] text-white rounded-xl flex items-center justify-center shrink-0 h-11"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
