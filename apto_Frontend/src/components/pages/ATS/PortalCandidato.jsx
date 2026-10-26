import React, { useEffect, useState } from 'react'
import { useNavigate, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { X, Menu } from 'lucide-react'
import api from '@/lib/api'
import CurriculoWizard from './CurriculoWizard'
import Dashboard from './Portal/Dashboard'
import PerfilPessoal from './Portal/Perfil/PerfilPessoal'
import Candidaturas from './Portal/Candidaturas/Candidaturas'
import DetalhesVagaCandidatura from './Portal/DetalhesVagaCandidatura'
import Configuracoes from './Portal/Configuracoes'
import Sidebar from './Portal/Common/Sidebar'
import GoogleTranslate from '@/components/GoogleTranslate'
import { clearCandidatoAccessToken, clearCandidatoId, clearCandidatoRefreshToken, getCandidatoAccessToken } from '@/lib/tokenStorage'

export default function PortalCandidato() {
  const navigate = useNavigate()
  const location = useLocation()
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [feedbackMsg, setFeedbackMsg] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const pathParts = location.pathname.split('/')
  const currentPage = pathParts[2] || 'dashboard'
  const [candidato, setCandidato] = useState(null)
  const [candidaturas, setCandidaturas] = useState([])
  const [stats, setStats] = useState({
    total_candidaturas: 0,
    aprovadas: 0,
    reprovadas: 0,
    em_progresso: 0,
  })
  const [editandoPessoal, setEditandoPessoal] = useState(false)
  const [editandoExperiencias, setEditandoExperiencias] = useState(false)
  const [editandoEscolaridade, setEditandoEscolaridade] = useState(false)

  useEffect(() => {
    loadDashboard()
  }, [])

  useEffect(() => {
    // Suporta parâmetro ?tab=perfil para abrir a aba de perfil
    const params = new URLSearchParams(location.search)
    const tab = params.get('tab')
    if (tab === 'perfil') {
      navigate('/portal-candidato/perfil', { replace: true })
    }
  }, [location.search, navigate])

  const loadDashboard = async (background = false) => {
    try {
      if (!background) setLoading(true)
      const token = getCandidatoAccessToken()
      if (!token) {
        navigate('/portal-candidato/login')
        return
      }

      const profileResponse = await api.getPerfilCandidato()
      const candidatoData = profileResponse?.candidato

      if (!candidatoData) {
        clearCandidatoAccessToken()
        clearCandidatoRefreshToken()
        clearCandidatoId()
        navigate('/portal-candidato/login')
        return
      }

      setCandidato(candidatoData)
      const candidaturasList = candidatoData.candidaturas || []
      setCandidaturas(candidaturasList)
      calculateStats(candidaturasList)

      // Verificar se perfil está incompleto
      let pat_ok = false;
      if (candidatoData.teste_comportamental) {
        try {
          const pat = typeof candidatoData.teste_comportamental === 'string'
            ? JSON.parse(candidatoData.teste_comportamental)
            : candidatoData.teste_comportamental;
          if (pat && pat.parte1 && pat.parte2 && pat.parte1.length >= 10 && pat.parte2.length >= 10) {
            pat_ok = true;
          }
        } catch (e) {}
      }

      let escolaridade_ok = false;
      if (candidatoData.nivel_escolaridade) {
        escolaridade_ok = true;
      } else if (candidatoData.escolaridade) {
        try {
          const esc = typeof candidatoData.escolaridade === 'string'
            ? JSON.parse(candidatoData.escolaridade)
            : candidatoData.escolaridade;
          if (Array.isArray(esc) && esc.length > 0) {
            escolaridade_ok = true;
          } else if (typeof esc === 'string' && esc.trim() !== '') {
            escolaridade_ok = true;
          }
        } catch (e) {}
      }

      const perfilIncompleto = !pat_ok || !escolaridade_ok;
      const justRegistered = sessionStorage.getItem('candidato_just_registered') === 'true';
      const justLoggedIn = sessionStorage.getItem('candidato_just_logged_in') === 'true';

      if ((justRegistered || justLoggedIn) && perfilIncompleto) {
        sessionStorage.removeItem('candidato_just_registered');
        sessionStorage.removeItem('candidato_just_logged_in');
        navigate('/portal-candidato/perfil', { replace: true });
        setFeedbackMsg({
          tipo: 'aviso',
          msg: justRegistered
            ? 'Cadastro realizado com sucesso! Por favor, preencha sua escolaridade e faça o teste comportamental para completar seu perfil.'
            : 'Seu perfil está incompleto. Por favor, preencha sua escolaridade e faça o teste comportamental para completar seu perfil.'
        });
      } else if (justRegistered || justLoggedIn) {
        sessionStorage.removeItem('candidato_just_registered');
        sessionStorage.removeItem('candidato_just_logged_in');
      }
    } catch (err) {
      console.error('Erro ao carregar dashboard:', err)
      if (err.status === 401) {
        clearCandidatoAccessToken()
        clearCandidatoRefreshToken()
        clearCandidatoId()
        navigate('/portal-candidato/login')
      }
    } finally {
      if (!background) setLoading(false)
    }
  }

  const calculateStats = (cands) => {
    const isVagaClosed = (c) => {
      const vs = String(c?.vaga_status || c?.vaga?.status || '').trim().toUpperCase()
      return ['ENCERRADA', 'FECHADA', 'FINALIZADA', 'CANCELADA', 'CONCLUIDA'].includes(vs)
    }

    setStats({
      total_candidaturas: cands.length,
      aprovadas: cands.filter(c => ['APROVADO', 'PROPOSTA', 'CONTRATADO'].includes(c.status)).length,
      reprovadas: cands.filter(c => 
        ['REPROVADO', 'CANCELADO'].includes(c.status) || 
        (isVagaClosed(c) && !['APROVADO', 'PROPOSTA', 'CONTRATADO'].includes(c.status))
      ).length,
      concluidas: cands.filter(c => 
        ['APROVADO', 'PROPOSTA', 'CONTRATADO', 'REPROVADO', 'CANCELADO'].includes(c.status) || 
        isVagaClosed(c)
      ).length,
      em_progresso: cands.filter(c => 
        !isVagaClosed(c) && !['APROVADO', 'PROPOSTA', 'CONTRATADO', 'REPROVADO', 'CANCELADO'].includes(c.status)
      ).length,
    })
  }

  const handleLogout = () => {
    clearCandidatoAccessToken()
    clearCandidatoRefreshToken()
    clearCandidatoId()
    navigate('/portal-candidato/login')
  }

  const handleSalvarPessoal = async (dadosAtualizados) => {
    try {
      setSalvando(true)
      setFeedbackMsg(null)
      await api.updatePerfilCandidato(dadosAtualizados)
      setCandidato({ ...candidato, ...dadosAtualizados })
      setEditandoPessoal(false)
      setFeedbackMsg({ tipo: 'sucesso', msg: 'Perfil atualizado com sucesso!' })
      setTimeout(() => setFeedbackMsg(null), 3000)
    } catch (err) {
      console.error('Erro ao salvar:', err)
      setFeedbackMsg({ tipo: 'erro', msg: 'Erro ao salvar. Tente novamente.' })
    } finally {
      setSalvando(false)
    }
  }

  const handleSalvarExperiencias = async (dadosAtualizados) => {
    try {
      setSalvando(true)
      setFeedbackMsg(null)
      await api.updatePerfilCandidato(dadosAtualizados)
      setCandidato({ ...candidato, ...dadosAtualizados })
      setEditandoExperiencias(false)
      setFeedbackMsg({ tipo: 'sucesso', msg: 'Experiências atualizadas!' })
      setTimeout(() => setFeedbackMsg(null), 3000)
    } catch (err) {
      console.error('Erro ao salvar:', err)
      setFeedbackMsg({ tipo: 'erro', msg: 'Erro ao salvar.' })
    } finally {
      setSalvando(false)
    }
  }

  const handleSalvarEscolaridade = async (dadosAtualizados) => {
    try {
      setSalvando(true)
      setFeedbackMsg(null)
      await api.updatePerfilCandidato(dadosAtualizados)
      setCandidato({ ...candidato, ...dadosAtualizados })
      setEditandoEscolaridade(false)
      setFeedbackMsg({ tipo: 'sucesso', msg: 'Formação atualizada!' })
      setTimeout(() => setFeedbackMsg(null), 3000)
    } catch (err) {
      console.error('Erro ao salvar:', err)
      setFeedbackMsg({ tipo: 'erro', msg: 'Erro ao salvar.' })
    } finally {
      setSalvando(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 p-6">
        <Skeleton className="h-32" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-slate-50" style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif" }}>
      <Sidebar 
        isOpen={sidebarOpen} 
        currentPage={currentPage} 
        onPageChange={(page) => navigate(`/portal-candidato${page === 'dashboard' ? '' : '/' + page}`)}
        onSidebarToggle={() => setSidebarOpen(!sidebarOpen)}
        candidato={candidato}
        onLogout={handleLogout}
      />

      <div className="flex-1 overflow-auto flex flex-col">
        {/* Top bar header */}
        <div className="px-4 py-3 lg:px-6 bg-white border-b flex items-center justify-between sticky top-0 z-20 shadow-xs">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setSidebarOpen(!sidebarOpen)}>
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
            <h1 className="font-black text-slate-800 text-base md:text-lg">
              {currentPage === 'dashboard' ? 'Visão Geral' :
               currentPage === 'candidaturas' ? 'Minhas Candidaturas' :
               currentPage === 'perfil' ? 'Meu Perfil Profissional' :
               currentPage === 'configuracoes' ? 'Configurações de Conta' :
               'Portal do Candidato'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <GoogleTranslate />
          </div>
        </div>

        <div className="flex-1 p-4 lg:p-6">
          {feedbackMsg && (
            <div className={`mb-6 p-4 rounded-xl border flex items-center gap-3 text-sm font-semibold animate-in fade-in slide-in-from-top-4 duration-300 ${
              feedbackMsg.tipo === 'sucesso' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
              feedbackMsg.tipo === 'aviso' ? 'bg-amber-50 border-amber-200 text-amber-800' :
              'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              <div className={`w-2 h-2 rounded-full ${
                feedbackMsg.tipo === 'sucesso' ? 'bg-emerald-500' :
                feedbackMsg.tipo === 'aviso' ? 'bg-amber-500' :
                'bg-rose-500'
              }`} />
              <span className="flex-1">{feedbackMsg.msg}</span>
              <button onClick={() => setFeedbackMsg(null)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
            </div>
          )}
          <Routes>
            <Route path="/" element={<Dashboard candidato={candidato} stats={stats} candidaturas={candidaturas} onViewVaga={(c) => navigate(`/portal-candidato/candidaturas/${c.vaga_id || c.id}`)} />} />
            <Route path="/perfil" element={<PerfilPessoal candidato={candidato} salvando={salvando} editando={editandoPessoal} editandoExperiencias={editandoExperiencias} editandoEscolaridade={editandoEscolaridade} onEditar={() => setEditandoPessoal(true)} onEditarExperiencias={() => setEditandoExperiencias(true)} onCancelarExperiencias={() => setEditandoExperiencias(false)} onEditarEscolaridade={() => setEditandoEscolaridade(true)} onCancelarEscolaridade={() => setEditandoEscolaridade(false)} onCancelar={() => setEditandoPessoal(false)} onSalvar={handleSalvarPessoal} onSalvarExperiencias={handleSalvarExperiencias} onSalvarEscolaridade={handleSalvarEscolaridade} feedbackMsg={feedbackMsg} />} />
            <Route path="/pessoal" element={<Navigate to="/portal-candidato/perfil" replace />} />
            <Route path="/profissional" element={<Navigate to="/portal-candidato/perfil" replace />} />
            <Route path="/candidaturas" element={<Candidaturas candidaturas={candidaturas} stats={stats} onViewVaga={(c) => navigate(`/portal-candidato/candidaturas/${c.vaga_id || c.id}`)} />} />
            <Route path="/candidaturas/:id" element={<DetalhesVagaCandidatura candidatura={candidaturas.find(c => (c.vaga_id || c.id).toString() === location.pathname.split('/').pop())} onBack={() => navigate('/portal-candidato/candidaturas')} />} />
            <Route path="/configuracoes" element={<Configuracoes candidato={candidato} onLogout={handleLogout} />} />
            <Route path="/curriculo" element={<CurriculoWizard candidato={candidato} onUpdate={async () => await loadDashboard(true)} />} />
          </Routes>
        </div>
      </div>
    </div>
  )
}

