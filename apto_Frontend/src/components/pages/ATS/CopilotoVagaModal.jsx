import React, { useEffect, useState, useRef } from 'react'
import { 
  Brain, 
  Bot, 
  User, 
  ChevronUp, 
  ChevronDown, 
  Terminal, 
  Send, 
  HelpCircle, 
  MessageSquare, 
  Plus, 
  Trash2, 
  Sparkles,
  Loader2
} from 'lucide-react'
import api from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent
} from "@/components/ui/dialog"

// Helper function to convert markdown structure into clean JSX elements
const parseMarkdown = (texto) => {
  if (!texto) return null;

  // Helper to parse bold formatting: **text**
  const parseInline = (text) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={idx} className="font-bold">{part.slice(2, -2)}</strong>;
      }
      return part;
    });
  };

  const lines = texto.split('\n');
  const elements = [];
  let currentList = null; // 'ul' or 'ol'
  let listItems = [];

  const flushList = (key) => {
    if (!currentList) return;
    if (currentList === 'ul') {
      elements.push(
        <ul key={key} className="list-disc pl-5 mb-3 space-y-1">
          {listItems}
        </ul>
      );
    } else if (currentList === 'ol') {
      elements.push(
        <ol key={key} className="list-decimal pl-5 mb-3 space-y-1">
          {listItems}
        </ol>
      );
    }
    listItems = [];
    currentList = null;
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    
    // Check if line is a header
    const headerMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headerMatch) {
      flushList(`list-before-h-${idx}`);
      const level = headerMatch[1].length;
      const content = parseInline(headerMatch[2]);
      if (level === 1) {
        elements.push(<h1 key={idx} className="text-sm font-bold mt-3 mb-2">{content}</h1>);
      } else if (level === 2) {
        elements.push(<h2 key={idx} className="text-xs font-bold mt-3 mb-2">{content}</h2>);
      } else {
        elements.push(<h3 key={idx} className="text-[11px] font-bold mt-2 mb-1">{content}</h3>);
      }
      return;
    }

    // Check if line is unordered list item
    const ulMatch = line.match(/^[\s]*[*•-]\s+(.*)$/);
    if (ulMatch) {
      if (currentList !== 'ul') {
        flushList(`list-change-${idx}`);
        currentList = 'ul';
      }
      listItems.push(
        <li key={`li-${idx}`} className="text-xs">
          {parseInline(ulMatch[1])}
        </li>
      );
      return;
    }

    // Check if line is ordered list item
    const olMatch = line.match(/^[\s]*\d+\.\s+(.*)$/);
    if (olMatch) {
      if (currentList !== 'ol') {
        flushList(`list-change-${idx}`);
        currentList = 'ol';
      }
      listItems.push(
        <li key={`li-${idx}`} className="text-xs">
          {parseInline(olMatch[1])}
        </li>
      );
      return;
    }

    // It's a regular line
    if (trimmed === '') {
      flushList(`list-empty-${idx}`);
      elements.push(<div key={idx} className="h-2" />);
    } else {
      flushList(`list-text-${idx}`);
      elements.push(
        <p key={idx} className="mb-1 text-xs leading-relaxed">
          {parseInline(line)}
        </p>
      );
    }
  });

  flushList('list-end');
  return elements;
};

export default function CopilotoVagaModal({ isOpen, onOpenChange, vagaId, vagaTitulo, empresaId }) {
  const { toast } = useToast()
  const [conversas, setConversas] = useState([])
  const [selectedConversaId, setSelectedConversaId] = useState(null)
  const [mensagens, setMensagens] = useState([])
  const [chatInputValue, setChatInputValue] = useState('')
  const [loadingConversas, setLoadingConversas] = useState(false)
  const [loadingMensagens, setLoadingMensagens] = useState(false)
  const [sendingChatMessage, setSendingChatMessage] = useState(false)
  const [expandedThoughts, setExpandedThoughts] = useState({})
  
  const chatMessagesEndRef = useRef(null)

  // Carregar conversas quando o modal abre
  useEffect(() => {
    if (isOpen && empresaId && vagaId) {
      loadConversasChat()
    }
  }, [isOpen, empresaId, vagaId])

  // Carregar mensagens quando uma conversa é selecionada
  useEffect(() => {
    if (selectedConversaId) {
      loadMensagensChat(selectedConversaId)
    } else {
      setMensagens([])
    }
  }, [selectedConversaId])

  // Rolar para o final do chat
  useEffect(() => {
    if (isOpen && mensagens.length > 0) {
      chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [mensagens, isOpen])

  const loadConversasChat = async () => {
    try {
      setLoadingConversas(true)
      const data = await api.listarConversas(empresaId, vagaId)
      setConversas(data)
      // Selecionar automaticamente a mais recente, se houver
      if (data.length > 0) {
        setSelectedConversaId(data[0].id)
      } else {
        setSelectedConversaId(null)
      }
    } catch (err) {
      toast({
        title: 'Erro ao carregar conversas do Copiloto',
        description: err?.message || 'Falha ao buscar histórico de conversas do agente.',
        variant: 'destructive'
      })
    } finally {
      setLoadingConversas(false)
    }
  }

  const loadMensagensChat = async (conversaId) => {
    try {
      setLoadingMensagens(true)
      const data = await api.listarMensagens(conversaId, empresaId)
      setMensagens(data)
    } catch (err) {
      toast({
        title: 'Erro ao carregar mensagens',
        description: err?.message || 'Falha ao carregar o histórico de mensagens.',
        variant: 'destructive'
      })
    } finally {
      setLoadingMensagens(false)
    }
  }

  const handleCriarConversaChat = async (customTitle = 'Nova conversa') => {
    try {
      const data = await api.criarConversa({ titulo: customTitle, vaga_id: Number(vagaId) }, empresaId, vagaId)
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

  const handleDeletarConversaChat = async (e, conversaId) => {
    e.stopPropagation()
    if (!window.confirm('Tem certeza que deseja apagar esta conversa?')) return

    try {
      await api.deletarConversa(conversaId, empresaId)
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

  const handleEnviarMensagemChat = async (textToSend = chatInputValue) => {
    const trimmed = (textToSend || '').trim ? textToSend.trim() : String(textToSend).trim()
    if (!trimmed || !selectedConversaId || sendingChatMessage) return

    setChatInputValue('')
    setSendingChatMessage(true)

    // Inserção otimista da mensagem do usuário
    const tempUserMsg = {
      id: Date.now(),
      role: 'user',
      content: trimmed,
      data_criacao: new Date().toISOString()
    }
    setMensagens(prev => [...prev, tempUserMsg])

    try {
      const data = await api.enviarMensagemAgente(selectedConversaId, { message: trimmed, vaga_id: Number(vagaId) }, empresaId, vagaId)
      
      // Atualizar com valores vindos da IA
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
      setSendingChatMessage(false)
    }
  }

  const toggleThoughtChat = (msgId) => {
    setExpandedThoughts(prev => ({
      ...prev,
      [msgId]: !prev[msgId]
    }))
  }

  const chatSugestoes = [
    "Quais candidatos desta vaga possuem melhor aderência e match?",
    "Faça um comparativo dos candidatos dessa vaga baseando-se no perfil DISC e requisitos.",
    "Ranqueie ou me diga qual o melhor candidato da coluna Triagem.",
    "Analise o perfil comportamental geral dos candidatos inscritos."
  ]

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="w-[96vw] max-w-[95vw] lg:max-w-[90vw] h-[90vh] p-0 flex flex-row overflow-hidden bg-white border border-slate-100 rounded-2xl shadow-2xl">
        {/* Conversas Sidebar */}
        <div className="w-72 border-r flex flex-col bg-slate-50/50 flex-shrink-0 select-none">
          <div className="p-4 border-b">
            <Button 
              onClick={() => handleCriarConversaChat('Nova conversa')}
              className="w-full flex items-center justify-center gap-1.5 bg-[#1D1347] hover:bg-[#25155A] text-white h-9 text-xs font-semibold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova Conversa
            </Button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {loadingConversas ? (
              <div className="flex items-center justify-center py-10 text-[11px] text-muted-foreground font-medium">
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin text-[#1D1347]" />
                Carregando conversas...
              </div>
            ) : conversas.length === 0 ? (
              <div className="text-center py-10 px-4">
                <MessageSquare className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                <p className="text-[11px] text-slate-400 font-medium">Nenhum chat iniciado</p>
              </div>
            ) : (
              conversas.map(conversa => {
                const isSelected = selectedConversaId === conversa.id
                return (
                  <div
                    key={conversa.id}
                    onClick={() => setSelectedConversaId(conversa.id)}
                    className={`group flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all duration-150 ${
                      isSelected 
                        ? 'bg-[#1D1347] text-white shadow-sm font-semibold' 
                        : 'hover:bg-slate-200/50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white' : 'text-slate-400'}`} />
                      <span className="text-xs truncate">{conversa.titulo}</span>
                    </div>
                    <button
                      onClick={(e) => handleDeletarConversaChat(e, conversa.id)}
                      className={`opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-black/10 transition-all ${
                        isSelected ? 'text-white/80 hover:text-white' : 'text-slate-400 hover:text-red-500'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Conversation Area */}
        <div className="flex-1 flex flex-col bg-slate-50/20 overflow-hidden">
          {!selectedConversaId ? (
            /* Welcome State */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center max-w-xl mx-auto overflow-y-auto">
              <div className="w-14 h-14 rounded-2xl bg-[#1D1347]/10 flex items-center justify-center mb-5 animate-pulse">
                <Sparkles className="w-7 h-7 text-[#1D1347]" />
              </div>
              <h2 className="text-xl font-bold text-slate-800 tracking-tight">Copiloto IA Especialista</h2>
              <p className="text-slate-500 mt-1.5 text-xs leading-relaxed">
                Este agente ReAct está especializado nesta vaga (<strong>{vagaTitulo || 'Carregando...'}</strong>). Ele pode analisar testes DISC, ranquear candidatos de etapas específicas, validar requisitos e sugerir as melhores escolhas.
              </p>

              <div className="mt-6 w-full">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-3 text-left">Ideias de comandos:</p>
                <div className="grid grid-cols-1 gap-2">
                  {chatSugestoes.map((sug, idx) => (
                    <button
                      key={idx}
                      onClick={async () => {
                        try {
                          const customTitle = sug.length > 40 ? sug.slice(0, 40) + '...' : sug
                          const data = await api.criarConversa({ titulo: customTitle, vaga_id: Number(vagaId) }, empresaId, vagaId)
                          setConversas(prev => [data, ...prev])
                          setSelectedConversaId(data.id)
                          setTimeout(() => {
                            handleEnviarMensagemChat(sug)
                          }, 300)
                        } catch (err) {
                          toast({ title: 'Erro ao iniciar conversa' })
                        }
                      }}
                      className="p-2.5 text-left rounded-xl border bg-white hover:border-[#1D1347] hover:bg-[#1D1347]/5 text-slate-700 text-xs font-semibold shadow-sm transition-all duration-200 flex items-center gap-2"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-[#1D1347] shrink-0" />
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
              <div className="p-3.5 border-b bg-white flex items-center justify-between shadow-sm flex-shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#1D1347]/10 flex items-center justify-center">
                    <Brain className="w-4.5 h-4.5 text-[#1D1347]" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-800">
                      {conversas.find(c => c.id === selectedConversaId)?.titulo || 'Conversa'}
                    </h3>
                    <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded uppercase tracking-wider">
                      Agente ReAct - Scoped Vaga
                    </span>
                  </div>
                </div>
              </div>

              {/* Chat Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/30 custom-scrollbar">
                {loadingMensagens ? (
                  <div className="flex flex-col items-center justify-center py-20 gap-1.5">
                    <Loader2 className="w-6 h-6 animate-spin text-[#1D1347]" />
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
                        className={`flex gap-3 items-start ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isUser && (
                          <div className="w-7 h-7 rounded-full bg-[#1D1347] text-white flex items-center justify-center font-bold text-[10px] shrink-0 shadow-sm">
                            <Bot className="w-3.5 h-3.5" />
                          </div>
                        )}

                        <div className={`flex flex-col gap-1.5 max-w-[80%] ${isUser ? 'items-end' : 'items-start'}`}>
                          {!isUser && msg.thought && (
                            <div className="w-full rounded-lg border bg-amber-50/40 border-amber-200/60 overflow-hidden shadow-xs">
                              <button
                                onClick={() => toggleThoughtChat(msg.id)}
                                  className="w-full flex items-center justify-between p-2 bg-amber-50 text-amber-900 text-[9px] font-bold uppercase tracking-wider select-none hover:bg-amber-100/50 transition-colors"
                              >
                                <span className="flex items-center gap-1">
                                  <Terminal className="w-3 h-3" />
                                  Pensamentos ReAct (Acessos a Banco de Dados)
                                </span>
                                {expandedThoughts[msg.id] ? (
                                  <ChevronUp className="w-3 h-3" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" />
                                )}
                              </button>
                              {expandedThoughts[msg.id] && (
                                <pre className="p-2.5 text-[9px] text-amber-800 font-mono whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto bg-amber-50/10 border-t border-amber-100">
                                  {msg.thought}
                                </pre>
                              )}
                            </div>
                          )}

                          <div className={`p-3 rounded-xl shadow-xs text-xs leading-relaxed ${
                            isUser 
                              ? 'bg-[#1D1347] text-white rounded-tr-none whitespace-pre-wrap' 
                              : 'bg-white text-slate-800 border rounded-tl-none'
                          }`}>
                            {isUser ? msg.content : parseMarkdown(msg.content)}
                          </div>
                        </div>

                        {isUser && (
                          <div className="w-7 h-7 rounded-full bg-slate-300 text-slate-700 flex items-center justify-center font-bold text-[10px] shrink-0 shadow-sm">
                            <User className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
                {sendingChatMessage && (
                  <div className="flex gap-3 items-start justify-start">
                    <div className="w-7 h-7 rounded-full bg-[#1D1347] text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex flex-col gap-1.5 max-w-[70%] items-start">
                      <div className="flex items-center gap-1.5 p-2.5 bg-white border rounded-xl rounded-tl-none text-[11px] font-semibold text-slate-600 shadow-xs animate-pulse">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D1347]" />
                        IA está analisando os dados e raciocinando...
                      </div>
                    </div>
                  </div>
                )}
                <div ref={chatMessagesEndRef} />
              </div>

              {/* Chat Input */}
              <div className="p-4 border-t bg-white flex-shrink-0">
                <form 
                  onSubmit={(e) => {
                    e.preventDefault()
                    handleEnviarMensagemChat()
                  }}
                  className="flex gap-3 items-end"
                >
                  <textarea
                    value={chatInputValue}
                    onChange={(e) => setChatInputValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        handleEnviarMensagemChat()
                      }
                    }}
                    disabled={sendingChatMessage}
                    placeholder="Pergunte sobre candidatos, compare perfis, ranqueie colunas (Shift+Enter para nova linha)..."
                    className="flex-1 px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-[#1D1347] text-sm bg-slate-50 focus:bg-white transition-all disabled:opacity-50 resize-none min-h-[50px] max-h-[120px] custom-scrollbar"
                    rows={1}
                  />
                  <Button 
                    type="submit" 
                    disabled={sendingChatMessage || !chatInputValue.trim()}
                    className="px-4 bg-[#1D1347] hover:bg-[#25155A] text-white rounded-xl flex items-center justify-center shrink-0 h-[50px] w-[50px]"
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </form>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
