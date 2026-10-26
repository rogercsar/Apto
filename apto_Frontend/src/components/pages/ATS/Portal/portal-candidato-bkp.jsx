import React, { useEffect, useState } from 'react'
import { useNavigate, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  User,
  Briefcase,
  Calendar as CalendarIcon,
  MapPin,
  DollarSign,
  CheckCircle,
  Clock,
  XCircle,
  Eye,
  Download,
  LogOut,
  Menu,
  X,
  Home,
  UserCircle,
  FileCheck,
  Settings,
  Phone,
  Mail,
  ExternalLink,
  Edit,
  Save,
  Upload,
  Star,
  Award,
  GraduationCap,
  Link as LinkIcon,
  Trash2,
  Plus,
  ArrowLeft,
  Info,
  CheckCircle2,
  Globe,
  Loader2,
  Building2,
  Zap,
  ArrowRight,
  TrendingUp
} from 'lucide-react'
import api from '@/lib/api'
import { usePublicVagas } from '@/hooks/usePublicVagas'
import CurriculoWizard from './CurriculoWizard'

const STATUS_LABELS = {
  INSCRITO: 'Inscrito',
  TRIAGEM: 'Triagem',
  ENTREVISTA_RH: 'Entrevista RH',
  ENTREVISTA_GESTOR: 'Entrevista Gestor',
  ENTREVISTA: 'Entrevista',
  TESTE_TECNICO: 'Teste Técnico',
  DINAMICA_GRUPO: 'Dinâmica',
  ENTREVISTA_FINAL: 'Ent. Final',
  PROPOSTA: 'Proposta',
  APROVADO: 'Aprovado',
  REPROVADO: 'Reprovado',
  CONTRATADO: 'Contratado',
  CANCELADO: 'Cancelado',
  EM_ANALISE: 'Em Análise',
  ADMISSAO: 'Admissão',
}

const STATUS_COLORS = {
  INSCRITO: 'bg-blue-100 text-blue-800',
  TRIAGEM: 'bg-indigo-100 text-indigo-800',
  ENTREVISTA_RH: 'bg-purple-100 text-purple-800',
  ENTREVISTA_GESTOR: 'bg-purple-100 text-purple-800',
  ENTREVISTA: 'bg-purple-100 text-purple-800',
  TESTE_TECNICO: 'bg-orange-100 text-orange-800',
  DINAMICA_GRUPO: 'bg-orange-100 text-orange-800',
  ENTREVISTA_FINAL: 'bg-purple-100 text-purple-800',
  PROPOSTA: 'bg-green-100 text-green-800',
  APROVADO: 'bg-green-100 text-green-800',
  REPROVADO: 'bg-red-100 text-red-800',
  CONTRATADO: 'bg-[#5C7362]/10 text-[#5C7362]',
  CANCELADO: 'bg-gray-100 text-gray-800',
  EM_ANALISE: 'bg-yellow-100 text-yellow-800',
  ADMISSAO: 'bg-green-100 text-green-800',
}

export default function PortalCandidato() {
  const navigate = useNavigate()
  const location = useLocation()
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [feedbackMsg, setFeedbackMsg] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  
  // Extrair página atual da URL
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
  const [editandoProfissional, setEditandoProfissional] = useState(false)
  const [editandoExperiencias, setEditandoExperiencias] = useState(false)
  const [editandoEscolaridade, setEditandoEscolaridade] = useState(false)
  const [selectedCandidatoVaga, setSelectedCandidatoVaga] = useState(null)

  useEffect(() => {
    loadDashboard()
  }, [])

  const loadDashboard = async () => {
    try {
      setLoading(true)

      const token = localStorage.getItem('token_acesso')
      if (!token) {
        navigate('/portal-candidato/login')
        return
      }

      const profileResponse = await api.getPerfilCandidato()
      const candidatoData = profileResponse?.candidato

      if (!candidatoData) {
        localStorage.removeItem('token_acesso')
        localStorage.removeItem('token_refresh')
        localStorage.removeItem('candidato_id')
        navigate('/portal-candidato/login')
        return
      }

      setCandidato({
        ...candidatoData,
        status: candidatoData.status || 'INSCRITO',
      })

      // Buscando candidaturas diretamente do perfil do candidato retornado no auth/perfil
      const candidaturasList = candidatoData.candidaturas || [];
      setCandidaturas(candidaturasList);
      calculateStats(candidaturasList);
    } catch (err) {
      console.error('Erro ao carregar dashboard:', err)
      if (err.status === 401) {
        localStorage.removeItem('token_acesso')
        localStorage.removeItem('token_refresh')
        localStorage.removeItem('candidato_id')
        navigate('/portal-candidato/login')
      }
    } finally {
      setLoading(false)
    }
  }

  const calculateStats = (cands) => {
    const stats = {
      total_candidaturas: cands.length,
      aprovadas: cands.filter(c => c.status === 'APROVADO' || c.status === 'PROPOSTA').length,
      reprovadas: cands.filter(c => c.status === 'REPROVADO' || c.status === 'CANCELADO').length,
      em_progresso: cands.filter(c => !['APROVADO', 'PROPOSTA', 'REPROVADO', 'CANCELADO', 'CONTRATADO'].includes(c.status)).length,
    }
    setStats(stats)
  }

  const handleLogout = () => {
    localStorage.removeItem('token_acesso')
    localStorage.removeItem('token_refresh')
    localStorage.removeItem('candidato_id')
    navigate('/portal-candidato/login')
  }

  const handleSalvarPessoal = async (dadosAtualizados) => {
    try {
      setSalvando(true)
      setFeedbackMsg(null)
      
      // Chamar API para salvar dados pessoais
      await api.updatePerfilCandidato(dadosAtualizados)
      
      // Atualizar estado local
      setCandidato({ ...candidato, ...dadosAtualizados })
      setEditandoPessoal(false)
      
      setFeedbackMsg({ tipo: 'sucesso', msg: 'Dados pessoais salvos com sucesso!' })
      setTimeout(() => setFeedbackMsg(null), 3000)
    } catch (err) {
      console.error('Erro ao salvar dados pessoais:', err)
      setFeedbackMsg({ tipo: 'erro', msg: 'Erro ao salvar dados pessoais. Tente novamente.' })
    } finally {
      setSalvando(false)
    }
  }

  const handleSalvarProfissional = async (dadosAtualizados) => {
    try {
      setSalvando(true)
      setFeedbackMsg(null)
      
      // Chamar API para salvar dados profissionais
      await api.updatePerfilCandidato(dadosAtualizados)
      
      // Atualizar estado local
      setCandidato({ ...candidato, ...dadosAtualizados })
      setEditandoProfissional(false)
      
      setFeedbackMsg({ tipo: 'sucesso', msg: 'Dados profissionais salvos com sucesso!' })
      setTimeout(() => setFeedbackMsg(null), 3000)
    } catch (err) {
      console.error('Erro ao salvar dados profissionais:', err)
      setFeedbackMsg({ tipo: 'erro', msg: 'Erro ao salvar dados profissionais. Tente novamente.' })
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
      setFeedbackMsg({ tipo: 'sucesso', msg: 'Experiências profissionais atualizadas!' })
      setTimeout(() => setFeedbackMsg(null), 3000)
    } catch (err) {
      console.error('Erro ao salvar experiências:', err)
      setFeedbackMsg({ tipo: 'erro', msg: 'Erro ao salvar experiências.' })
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
      setFeedbackMsg({ tipo: 'sucesso', msg: 'Formação acadêmica atualizada!' })
      setTimeout(() => setFeedbackMsg(null), 3000)
    } catch (err) {
      console.error('Erro ao salvar formação:', err)
      setFeedbackMsg({ tipo: 'erro', msg: 'Erro ao salvar formação.' })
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
    <div className="flex h-screen bg-background">
      <Sidebar 
        isOpen={sidebarOpen} 
        currentPage={currentPage} 
        onPageChange={(page) => {
          navigate(`/portal-candidato${page === 'dashboard' ? '' : '/' + page}`);
          setSelectedCandidatoVaga(null);
        }}
        onSidebarToggle={() => setSidebarOpen(!sidebarOpen)}
        candidato={candidato}
        onLogout={handleLogout}
      />

      <div className="flex-1 overflow-auto flex flex-col">
        <div className="lg:hidden p-4 border-b flex items-center justify-between">
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </Button>
          <h1 className="font-bold text-lg">Portal Candidato</h1>
          <div className="w-9" />
        </div>

        <div className="flex-1 p-4 lg:p-6">
          <Routes>
            <Route path="/" element={
                 <Dashboard candidato={candidato} stats={stats} candidaturas={candidaturas} onViewVaga={(c) => navigate(`/portal-candidato/candidaturas/${c.vaga_id || c.id}`)} />
            } />
            
            <Route path="/perfil" element={
                <PerfilPessoal 
                  candidato={candidato} 
                  salvando={salvando}
                  editando={editandoPessoal}
                  editandoExperiencias={editandoExperiencias}
                  editandoEscolaridade={editandoEscolaridade}
                  onEditar={() => setEditandoPessoal(true)}
                  onEditarExperiencias={() => setEditandoExperiencias(true)}
                  onCancelarExperiencias={() => setEditandoExperiencias(false)}
                  onEditarEscolaridade={() => setEditandoEscolaridade(true)}
                  onCancelarEscolaridade={() => setEditandoEscolaridade(false)}
                  onCancelar={() => setEditandoPessoal(false)}
                  onSalvar={handleSalvarPessoal}
                  onSalvarExperiencias={handleSalvarExperiencias}
                  onSalvarEscolaridade={handleSalvarEscolaridade}
                  feedbackMsg={feedbackMsg}
                />
            } />

            <Route path="/pessoal" element={<Navigate to="/portal-candidato/perfil" replace />} />
            <Route path="/profissional" element={<Navigate to="/portal-candidato/perfil" replace />} />

            <Route path="/candidaturas" element={
               <Candidaturas candidaturas={candidaturas} stats={stats} onViewVaga={(c) => navigate(`/portal-candidato/candidaturas/${c.vaga_id || c.id}`)} />
            } />

            <Route path="/candidaturas/:id" element={
               <DetalhesVagaCandidatura 
                 candidatura={candidaturas.find(c => (c.vaga_id || c.id).toString() === location.pathname.split('/').pop())} 
                 onBack={() => navigate('/portal-candidato/candidaturas')} 
               />
            } />

            <Route path="/configuracoes" element={
               <Configuracoes candidato={candidato} onLogout={handleLogout} />
            } />

            <Route path="/curriculo" element={
               <CurriculoWizard candidato={candidato} onUpdate={loadDashboard} />
            } />
          </Routes>
        </div>
      </div>
    </div>
  )
}

function SimplifiedCandidaturaCard({ candidatura, onView }) {
  const formatSalary = (val) => {
    if (!val) return 'A combinar';
    return Number(val).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  };

  return (
    <div 
      className="group bg-white rounded-2xl p-4 border border-slate-100 hover:border-[#5C7362]/30 hover:shadow-lg hover:shadow-[#5C7362]/5 transition-all cursor-pointer flex items-center justify-between"
      onClick={() => onView(candidatura)}
    >
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-[#5C7362] shrink-0 group-hover:bg-[#5C7362] group-hover:text-white transition-all">
          <Briefcase className="w-6 h-6" />
        </div>
        <div className="min-w-0">
          <h4 className="font-bold text-slate-800 truncate leading-tight group-hover:text-[#5C7362] transition-colors">{candidatura.vaga_titulo || 'Vaga'}</h4>
          <div className="flex items-center gap-2">
            <p className="text-xs text-slate-400 font-medium truncate uppercase tracking-wider">{candidatura.empresa_nome || 'Empresa'}</p>
            {candidatura.salario_ofertado && (
              <>
                <span className="w-1 h-1 rounded-full bg-slate-200" />
                <p className="text-[10px] font-black text-emerald-600">{formatSalary(candidatura.salario_ofertado)}</p>
              </>
            )}
          </div>
        </div>
      </div>
      
      <div className="flex items-center gap-3 shrink-0 ml-4">
        <Badge className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 ${STATUS_COLORS[candidatura.status] || 'bg-slate-100'}`}>
          {STATUS_LABELS[candidatura.status] || candidatura.status}
        </Badge>
        <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#5C7362] group-hover:translate-x-1 transition-all" />
      </div>
    </div>
  )
}

function ProfileStrengthCard({ candidato, onEdit }) {
  const calculateStrength = () => {
    if (!candidato) return 0;
    const fields = [
      'nome', 'cpf', 'data_nascimento', 'estado_civil', 'nacionalidade',
      'email', 'telefone', 'linkedin', 'cidade', 'estado',
      'nivel_escolaridade', 'anos_experiencia', 'pretensao_salarial', 'modalidade_trabalho'
    ];
    const filled = fields.filter(f => candidato[f] && candidato[f] !== '').length;
    const hasExperiencias = (candidato.experiencias?.length || 0) > 0;
    const hasEscolaridade = (candidato.escolaridade?.length || 0) > 0;
    
    let score = (filled / fields.length) * 80;
    if (hasExperiencias) score += 10;
    if (hasEscolaridade) score += 10;
    
    return Math.round(score);
  };

  const strength = calculateStrength();
  
  return (
    <Card className="rounded-[2rem] border-0 shadow-xl shadow-slate-200/40 overflow-hidden bg-white">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
           <h3 className="font-black text-slate-800 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#5C7362]" />
              Força do Perfil
           </h3>
           <span className="text-xl font-black text-[#5C7362]">{strength}%</span>
        </div>
        
        <div className="w-full h-3 bg-slate-50 rounded-full overflow-hidden mb-6 border border-slate-100 shadow-inner">
          <div 
            className="h-full bg-gradient-to-r from-[#5C7362] to-[#86efac] transition-all duration-1000 ease-out"
            style={{ width: `${strength}%` }}
          />
        </div>
        
        <p className="text-xs text-slate-500 font-medium leading-relaxed mb-6">
          {strength < 100 
            ? "Complete seu perfil para ser encontrado por mais recrutadores e aumentar suas chances." 
            : "Seu perfil está sensacional! Agora é só aguardar o contato das empresas."}
        </p>
        
        <Button 
          variant="outline" 
          onClick={onEdit}
          className="w-full border-[#5C7362] text-[#5C7362] hover:bg-[#5C7362] hover:text-white rounded-xl font-black text-sm h-11 transition-all"
        >
          {strength < 100 ? "Completar Agora" : "Revisar Perfil"}
        </Button>
      </CardContent>
    </Card>
  )
}

function RecommendedJobCard({ job, onNavigate }) {
  return (
    <div 
      className="group bg-white rounded-2xl p-4 border border-slate-100 hover:border-[#BF9C88]/30 hover:shadow-lg transition-all cursor-pointer space-y-3"
      onClick={() => onNavigate(job.id)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-[#BF9C88]/10 group-hover:text-[#BF9C88] transition-all">
          <Building2 className="w-5 h-5" />
        </div>
        <Badge variant="secondary" className="bg-[#5C7362]/5 text-[#5C7362] border-none text-[9px] font-black uppercase tracking-widest">
          {job.mode || 'Remoto'}
        </Badge>
      </div>
      
      <div>
        <h4 className="font-bold text-slate-800 text-sm line-clamp-1 group-hover:text-[#BF9C88] transition-colors">{job.title}</h4>
        <div className="flex items-center gap-1.5 mt-1">
          <MapPin className="w-3 h-3 text-slate-300" />
          <p className="text-[11px] text-slate-400 font-medium truncate capitalize">{job.location}</p>
        </div>
      </div>
      
      <div className="flex items-center justify-between pt-2 border-t border-slate-50">
        <span className="text-[10px] font-bold text-emerald-600">R$ {Number(job.salaryMin || 0).toLocaleString('pt-BR')}</span>
        <ArrowRight className="w-3 h-3 text-slate-300 group-hover:translate-x-1 transition-transform" />
      </div>
    </div>
  )
}

function CareerTipCard() {
  const tips = [
    { title: "LinkedIn nota 10", desc: "Mantenha seu perfil do LinkedIn atualizado com suas últimas conquistas." },
    { title: "Personalização", desc: "Adapte seu currículo para cada vaga que você se candidatar." },
    { title: "Networking", desc: "Conecte-se com profissionais da sua área para descobrir oportunidades ocultas." }
  ];
  const tip = tips[Math.floor(Math.random() * tips.length)];

  return (
    <Card className="rounded-[2.5rem] border-0 bg-gradient-to-br from-[#5C7362] via-[#5C7362] to-[#4A5D4F] text-white overflow-hidden relative group shadow-xl shadow-[#5C7362]/20">
      <div className="absolute top-0 right-0 w-32 h-32 bg-[#BF9C88]/30 rounded-full blur-3xl -mr-12 -mt-12 group-hover:bg-[#BF9C88]/40 transition-all duration-700" />
      <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full blur-2xl -ml-12 -mb-12" />
      
      <CardContent className="p-8 relative z-10">
        <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-[#BF9C88] mb-6 shadow-lg">
          <Star className="w-6 h-6 fill-[#BF9C88]/20" />
        </div>
        <h4 className="font-black text-white text-xl mb-3 tracking-tight">{tip.title}</h4>
        <p className="text-white/80 text-sm font-medium leading-relaxed">{tip.desc}</p>
        
        <div className="mt-8 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-[#BF9C88]/80 group-hover:text-[#BF9C88] transition-colors">
          <span>Dica do dia</span>
          <div className="h-[1px] w-8 bg-[#BF9C88]/30 group-hover:w-12 transition-all" />
        </div>
      </CardContent>
    </Card>
  )
}

function Dashboard({ candidato, stats, candidaturas, onViewVaga }) {
  const navigate = useNavigate();
  const { jobs, loading: loadingVagas } = usePublicVagas();
  
  // Pegar as 4 vagas mais recentes que não sejam da área atual se possível, ou as primeiras 4
  const recommendedJobs = jobs.slice(0, 4);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-4xl font-black tracking-tight text-slate-800">Bem-vindo, <span className="text-[#5C7362]">{candidato?.nome?.split(' ')[0] || 'Candidato'}</span>!</h1>
        <p className="text-slate-500 font-medium mt-1 text-lg">Seu resumo de carreira e novas oportunidades em um só lugar.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard title="Inscrições" value={stats.total_candidaturas} icon={Briefcase} color="blue" />
        <StatCard title="Em Seleção" value={stats.em_progresso} icon={Clock} color="orange" />
        <StatCard title="Finalistas" value={stats.aprovadas} icon={CheckCircle} color="emerald" />
        <StatCard title="Histórico" value={stats.reprovadas} icon={XCircle} color="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-8">
          <Card className="rounded-[2rem] border-0 shadow-xl shadow-slate-200/40 overflow-hidden bg-white">
            <CardHeader className="py-6 px-8 border-b border-slate-50">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl font-black text-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#5C7362]/10 flex items-center justify-center text-[#5C7362]">
                    <FileCheck className="w-5 h-5" />
                  </div>
                  Resumo de Candidaturas
                </CardTitle>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-[#5C7362] font-black hover:bg-[#5C7362]/5"
                  onClick={() => navigate('/portal-candidato/candidaturas')}
                >
                  Ver Todas
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {candidaturas.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-slate-400 font-medium italic">Você ainda não se candidatou a nenhuma vaga.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {candidaturas.slice(0, 4).map(cand => (
                    <SimplifiedCandidaturaCard 
                      key={cand.id} 
                      candidatura={cand} 
                      onView={() => navigate(`/portal-candidato/candidaturas/${cand.vaga_id || cand.id}`)} 
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-4">
             <div className="flex items-center justify-between px-2">
                <h3 className="text-xl font-black text-slate-800 flex items-center gap-3">
                   <div className="w-10 h-10 rounded-xl bg-[#BF9C88]/10 flex items-center justify-center text-[#BF9C88]">
                      <Zap className="w-5 h-5" />
                   </div>
                   Vagas Recomendadas
                </h3>
                <Button 
                  variant="link" 
                  className="text-slate-400 font-bold hover:text-[#5C7362]"
                  onClick={() => navigate('/vagas')}
                >
                  Explorar Mais
                </Button>
             </div>
             
             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {loadingVagas ? (
                   [...Array(2)].map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)
                ) : (
                   recommendedJobs.map(job => (
                      <RecommendedJobCard 
                        key={job.id} 
                        job={job} 
                        onNavigate={(id) => navigate(`/vagas/${id}`)} 
                      />
                   ))
                )}
             </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <ProfileStrengthCard candidato={candidato} onEdit={() => navigate('/portal-candidato/perfil')} />
          
          <Card className="rounded-[2rem] border-0 shadow-xl shadow-slate-200/40 overflow-hidden bg-white">
            <CardHeader className="py-6 px-6 border-b border-slate-50">
               <CardTitle className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Atividade Recente
               </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
               <div className="space-y-6">
                  {candidaturas.length > 0 ? (
                    candidaturas.slice(0, 3).map((cand, i) => (
                      <div key={i} className="flex gap-4 relative last:pb-0 pb-6 before:absolute before:left-2 before:top-6 before:bottom-0 before:w-[1px] before:bg-slate-100 last:before:hidden">
                        <div className={`w-4 h-4 rounded-full mt-1 shrink-0 z-10 border-2 border-white shadow-sm ${STATUS_COLORS[cand.status]?.split(' ')[0] || 'bg-slate-200'}`} />
                        <div className="space-y-1">
                          <p className="text-xs font-bold text-slate-800 leading-tight">Candidatura em <span className="text-[#5C7362]">{cand.vaga_nome}</span> foi atualizada</p>
                          <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">{new Date(cand.data_inscricao).toLocaleDateString('pt-BR')}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 font-medium italic">Nenhuma atividade recente.</p>
                  )}
               </div>
            </CardContent>
          </Card>

          <CareerTipCard />
        </div>
      </div>
    </div>
  )
}

function PerfilPessoal({ 
  candidato, 
  salvando, 
  editando, 
  editandoExperiencias,
  editandoEscolaridade,
  onEditar, 
  onEditarExperiencias,
  onCancelarExperiencias,
  onEditarEscolaridade,
  onCancelarEscolaridade,
  onCancelar, 
  onSalvar, 
  onSalvarExperiencias,
  onSalvarEscolaridade,
  feedbackMsg 
}) {
  const navigate = useNavigate()
  if (editando) {
    return <EditarPerfilPessoal candidato={candidato} salvando={salvando} onCancelar={onCancelar} onSalvar={onSalvar} feedbackMsg={feedbackMsg} />
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-8">
      <div className="flex items-center justify-between pb-2 border-b">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-slate-800">Meu <span className="text-[#5C7362]">Perfil</span></h1>
          <p className="text-slate-500 font-medium mt-1">Gerencie suas informações pessoais e profissionais em um só lugar.</p>
        </div>
        <Button className="gap-2 bg-[#5C7362] hover:bg-[#5C7362]/90 h-12 px-6 rounded-xl shadow-lg shadow-[#5C7362]/20 transition-all active:scale-95" onClick={onEditar}>
          <Edit className="w-4 h-4" />
          Editar Perfil Completo
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden">
            <CardHeader className="bg-slate-50/80 border-b border-slate-100 py-6">
              <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                <UserCircle className="w-5 h-5 text-[#5C7362]" />
                Dados Pessoais
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InfoRow label="Nome Completo" value={candidato?.nome} />
                <InfoRow label="CPF" value={candidato?.cpf} />
                <InfoRow label="Data de Nascimento" value={candidato?.data_nascimento ? new Date(candidato.data_nascimento).toLocaleDateString('pt-BR') : '-'} />
                <InfoRow label="Estado Civil" value={candidato?.estado_civil || '-'} />
                <InfoRow label="Nacionalidade" value={candidato?.nacionalidade || '-'} />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden">
            <CardHeader className="bg-slate-50/80 border-b border-slate-100 py-6">
              <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                <Briefcase className="w-5 h-5 text-[#BF9C88]" />
                Caminho Profissional
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InfoRow label="Nível de Escolaridade" value={candidato?.nivel_escolaridade || candidato?.escolaridade_nivel || '-'} />
                <InfoRow label="Anos de Experiência" value={`${candidato?.anos_experiencia || 0} anos`} />
                <InfoRow label="Pretensão Salarial" value={candidato?.pretensao_salarial ? `R$ ${Number(candidato.pretensao_salarial).toLocaleString('pt-BR')}` : '-'} />
                <InfoRow label="Modalidade Preferida" value={candidato?.modalidade_trabalho || '-'} />
                <InfoRow label="Tipo de Contratação" value={candidato?.tipo_contratacao || '-'} />
              </div>
            </CardContent>
          </Card>

          <ExperienciasSecao 
            candidato={candidato} 
            editando={editandoExperiencias} 
            onEditar={onEditarExperiencias}
            onCancelar={onCancelarExperiencias}
            onSalvar={onSalvarExperiencias} 
            salvando={salvando} 
          />
          
          <EscolaridadeSecao 
            candidato={candidato} 
            editando={editandoEscolaridade} 
            onEditar={onEditarEscolaridade}
            onCancelar={onCancelarEscolaridade}
            onSalvar={onSalvarEscolaridade} 
            salvando={salvando} 
          />
          
          <CurriculoSecao candidato={candidato} salvando={salvando} onSalvar={onSalvar} />
        </div>

        <div className="space-y-6">
          <Card className="rounded-3xl border-0 shadow-xl shadow-[#5C7362]/10 overflow-hidden bg-gradient-to-br from-[#5C7362] to-[#4A5D4F] text-white">
            <CardContent className="p-6 space-y-6">
              <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center">
                <Star className="w-8 h-8 text-white" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-black">Currículo Premium</h3>
                <p className="text-white/70 text-sm font-medium leading-relaxed">
                  Complete seu perfil de forma guiada e aumente suas chances em até 3x.
                </p>
              </div>
              <Button 
                onClick={() => navigate('/portal-candidato/curriculo')}
                className="w-full bg-white text-[#5C7362] hover:bg-white/90 font-black rounded-xl h-12 shadow-lg"
              >
                Acessar Editor Completo
              </Button>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden">
            <CardHeader className="bg-slate-50/80 border-b border-slate-100 py-6">
              <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                <Mail className="w-5 h-5 text-[#5C7362]" />
                Contato e Redes
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-[#5C7362] shadow-sm">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-black text-slate-400">E-mail</p>
                    <p className="font-bold text-slate-700 truncate">{candidato?.email || '-'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-[#5C7362] shadow-sm">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-black text-slate-400">Telefone</p>
                    <p className="font-bold text-slate-700">{candidato?.telefone || '-'}</p>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-100 space-y-3">
                <p className="text-[10px] uppercase font-black text-slate-400 mb-2">Redes Profissionais</p>
                {candidato?.linkedin && (
                    <a href={candidato.linkedin} target="_blank" rel="noreferrer" className="flex items-center justify-between p-3 border border-slate-100 rounded-xl hover:bg-blue-50 hover:border-blue-100 transition-all group">
                        <div className="flex items-center gap-2">
                             <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all">
                                 <LinkIcon className="w-4 h-4" />
                             </div>
                             <span className="text-sm font-bold text-slate-700">LinkedIn</span>
                        </div>
                        <ExternalLink className="w-3 h-3 text-slate-300 group-hover:text-blue-500" />
                    </a>
                )}
                {candidato?.github && (
                    <a href={candidato.github} target="_blank" rel="noreferrer" className="flex items-center justify-between p-3 border border-slate-100 rounded-xl hover:bg-slate-900 hover:border-slate-800 transition-all group">
                        <div className="flex items-center gap-2">
                             <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-900 flex items-center justify-center group-hover:bg-white group-hover:text-slate-900 transition-all">
                                 <LinkIcon className="w-4 h-4" />
                             </div>
                             <span className="text-sm font-bold text-slate-700 group-hover:text-white">GitHub</span>
                        </div>
                        <ExternalLink className="w-3 h-3 text-slate-300 group-hover:text-white" />
                    </a>
                )}
                {candidato?.portfolio && (
                    <a href={candidato.portfolio} target="_blank" rel="noreferrer" className="flex items-center justify-between p-3 border border-slate-100 rounded-xl hover:bg-purple-50 hover:border-purple-100 transition-all group">
                        <div className="flex items-center gap-2">
                             <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-all">
                                 <Globe className="w-4 h-4" />
                             </div>
                             <span className="text-sm font-bold text-slate-700">Portfólio</span>
                        </div>
                        <ExternalLink className="w-3 h-3 text-slate-300 group-hover:text-purple-500" />
                    </a>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden">
            <CardHeader className="bg-slate-50/80 border-b border-slate-100 py-6">
              <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                <MapPin className="w-5 h-5 text-indigo-500" />
                Endereço
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
                <InfoRow label="Localização" value={candidato?.cidade && candidato?.estado ? `${candidato.cidade} - ${candidato.estado}` : '-'} />
                <InfoRow label="Endereço Completo" value={candidato?.endereco || '-'} />
                <InfoRow label="CEP" value={candidato?.cep || '-'} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function EditarPerfilPessoal({ candidato, salvando, onCancelar, onSalvar, feedbackMsg }) {
  const [formData, setFormData] = useState({
    nome: candidato?.nome || '',
    cpf: candidato?.cpf || '',
    data_nascimento: candidato?.data_nascimento || '',
    estado_civil: candidato?.estado_civil || '',
    nacionalidade: candidato?.nacionalidade || '',
    email: candidato?.email || '',
    telefone: candidato?.telefone || '',
    endereco: candidato?.endereco || '',
    cidade: candidato?.cidade || '',
    estado: candidato?.estado || '',
    cep: candidato?.cep || '',
    // Campos profissionais integrados
    nivel_escolaridade: candidato?.nivel_escolaridade || candidato?.escolaridade_nivel || '',
    anos_experiencia: candidato?.anos_experiencia || '',
    pretensao_salarial: candidato?.pretensao_salarial || '',
    modalidade_trabalho: candidato?.modalidade_trabalho || '',
    tipo_contratacao: candidato?.tipo_contratacao || '',
    linkedin: candidato?.linkedin || '',
    portfolio: candidato?.portfolio || '',
    github: candidato?.github || '',
  })

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSalvar(formData)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <div className="flex items-center justify-between border-b pb-4">
        <div>
          <h1 className="text-3xl font-black text-slate-800">Editar Perfil <span className="text-[#5C7362]">Completo</span></h1>
          <p className="text-slate-500 font-medium mt-1">Atualize todas as suas informações em um único formulário.</p>
        </div>
        <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={onCancelar} disabled={salvando} className="rounded-xl h-11">
              Cancelar
            </Button>
            <Button type="submit" className="gap-2 bg-[#5C7362] hover:bg-[#5C7362]/90 rounded-xl h-11 px-8 shadow-lg shadow-[#5C7362]/20" disabled={salvando}>
              <Save className="w-4 h-4" />
              {salvando ? 'Salvando...' : 'Salvar Tudo'}
            </Button>
        </div>
      </div>

      {feedbackMsg && (
        <div className={`p-4 rounded-2xl flex items-center gap-3 border shadow-sm ${feedbackMsg.tipo === 'sucesso' ? 'bg-green-50 text-green-800 border-green-100' : 'bg-red-50 text-red-800 border-red-100'}`}>
           {feedbackMsg.tipo === 'sucesso' ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
           <p className="font-bold">{feedbackMsg.msg}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-6">
            <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40">
                <CardHeader className="py-6 border-b border-slate-100 bg-slate-50/50">
                    <CardTitle className="text-lg font-black flex items-center gap-2">
                        <UserCircle className="w-5 h-5 text-[#5C7362]" />
                        Dados Pessoais
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                    <div className="space-y-2">
                        <label className="text-sm font-black text-slate-600">Nome Completo</label>
                        <Input name="nome" value={formData.nome} onChange={handleChange} disabled={salvando} className="h-12 rounded-xl" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-black text-slate-600">CPF</label>
                            <Input name="cpf" value={formData.cpf} onChange={handleChange} disabled={salvando} className="h-12 rounded-xl" />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-black text-slate-600">Data de Nascimento</label>
                            <Input type="date" name="data_nascimento" value={formData.data_nascimento?.split('T')[0] || ''} onChange={handleChange} disabled={salvando} className="h-12 rounded-xl" />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-black text-slate-600">Estado Civil</label>
                            <Select value={formData.estado_civil} onValueChange={(v) => setFormData(p => ({ ...p, estado_civil: v }))} disabled={salvando}>
                                <SelectTrigger className="h-12 rounded-xl"><SelectValue placeholder="Selecione" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Solteiro">Solteiro(a)</SelectItem>
                                    <SelectItem value="Casado">Casado(a)</SelectItem>
                                    <SelectItem value="Divorciado">Divorciado(a)</SelectItem>
                                    <SelectItem value="União Estável">União Estável</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-black text-slate-600">Nacionalidade</label>
                            <Input name="nacionalidade" value={formData.nacionalidade} onChange={handleChange} disabled={salvando} className="h-12 rounded-xl" />
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40">
                <CardHeader className="py-6 border-b border-slate-100 bg-slate-50/50">
                    <CardTitle className="text-lg font-black flex items-center gap-2">
                        <Briefcase className="w-5 h-5 text-[#BF9C88]" />
                        Preferências Profissionais
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                    <div className="space-y-2">
                        <label className="text-sm font-black text-slate-600">Escolaridade</label>
                        <Select value={formData.nivel_escolaridade} onValueChange={(v) => setFormData(p => ({ ...p, nivel_escolaridade: v }))} disabled={salvando}>
                            <SelectTrigger className="h-12 rounded-xl"><SelectValue placeholder="Selecione" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="SUPERIOR_COMPLETO">Superior Completo</SelectItem>
                                <SelectItem value="SUPERIOR_INCOMPLETO">Superior Incompleto</SelectItem>
                                <SelectItem value="POS_GRADUACAO">Pós-Graduação</SelectItem>
                                <SelectItem value="MESTRADO">Mestrado/Doutorado</SelectItem>
                                <SelectItem value="TECNICO">Técnico/Médio</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-black text-slate-600">Anos de Experiência</label>
                            <Input type="number" name="anos_experiencia" value={formData.anos_experiencia} onChange={handleChange} disabled={salvando} className="h-12 rounded-xl" />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-black text-slate-600">Pretensão Salarial</label>
                            <Input type="number" name="pretensao_salarial" value={formData.pretensao_salarial} onChange={handleChange} disabled={salvando} className="h-12 rounded-xl" />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-black text-slate-600">Modalidade</label>
                            <Select value={formData.modalidade_trabalho} onValueChange={(v) => setFormData(p => ({ ...p, modalidade_trabalho: v }))} disabled={salvando}>
                                <SelectTrigger className="h-12 rounded-xl"><SelectValue placeholder="Selecione" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="REMOTO">100% Remoto</SelectItem>
                                    <SelectItem value="HIBRIDO">Híbrido</SelectItem>
                                    <SelectItem value="PRESENCIAL">Presencial</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-black text-slate-600">Tipo Contrato</label>
                            <Select value={formData.tipo_contratacao} onValueChange={(v) => setFormData(p => ({ ...p, tipo_contratacao: v }))} disabled={salvando}>
                                <SelectTrigger className="h-12 rounded-xl"><SelectValue placeholder="Selecione" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="CLT">CLT</SelectItem>
                                    <SelectItem value="PJ">PJ / Autônomo</SelectItem>
                                    <SelectItem value="ESTAGIO">Estágio</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>

        <div className="space-y-6">
            <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40">
                <CardHeader className="py-6 border-b border-slate-100 bg-slate-50/50">
                    <CardTitle className="text-lg font-black flex items-center gap-2">
                        <Mail className="w-5 h-5 text-[#5C7362]" />
                        Contato e Portfólio
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                     <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-black text-slate-600">E-mail</label>
                            <Input type="email" name="email" value={formData.email} onChange={handleChange} disabled={salvando} className="h-12 rounded-xl" />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-black text-slate-600">Telefone</label>
                            <Input name="telefone" value={formData.telefone} onChange={handleChange} disabled={salvando} className="h-12 rounded-xl" />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-black text-slate-600 font-black">LinkedIn</label>
                        <Input name="linkedin" value={formData.linkedin} onChange={handleChange} placeholder="URL do perfil" disabled={salvando} className="h-12 rounded-xl" />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-black text-slate-600">GitHub</label>
                        <Input name="github" value={formData.github} onChange={handleChange} placeholder="URL do GitHub" disabled={salvando} className="h-12 rounded-xl" />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-black text-slate-600">Portfólio / Site</label>
                        <Input name="portfolio" value={formData.portfolio} onChange={handleChange} placeholder="Seu site profissional" disabled={salvando} className="h-12 rounded-xl" />
                    </div>
                </CardContent>
            </Card>

            <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40">
                <CardHeader className="py-6 border-b border-slate-100 bg-slate-50/50">
                    <CardTitle className="text-lg font-black flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-indigo-500" />
                        Localização
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                    <div className="space-y-2">
                        <label className="text-sm font-black text-slate-600">Endereço Residencial</label>
                        <Input name="endereco" value={formData.endereco} onChange={handleChange} disabled={salvando} className="h-12 rounded-xl" />
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                        <div className="col-span-2 space-y-2">
                            <label className="text-sm font-black text-slate-600">Cidade</label>
                            <Input name="cidade" value={formData.cidade} onChange={handleChange} disabled={salvando} className="h-12 rounded-xl" />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-black text-slate-600">UF</label>
                            <Input name="estado" value={formData.estado} onChange={handleChange} disabled={salvando} maxLength={2} className="h-12 rounded-xl uppercase" />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-black text-slate-600">CEP</label>
                        <Input name="cep" value={formData.cep} onChange={handleChange} disabled={salvando} className="h-12 rounded-xl" />
                    </div>
                </CardContent>
            </Card>
        </div>
      </div>
    </form>
  )
}

function Candidaturas({ candidaturas, stats, onViewVaga }) {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-8">
      <div className="flex items-center justify-between pb-2 border-b">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-slate-800">Minhas <span className="text-[#5C7362]">Candidaturas</span></h1>
          <p className="text-slate-500 font-medium mt-1">Acompanhe e gerencie o status de todas as suas participações em processos seletivos.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard title="Total Inscritas" value={stats.total_candidaturas} icon={FileCheck} color="blue" />
        <StatCard title="Em Seleção" value={stats.em_progresso} icon={Clock} color="orange" />
        <StatCard title="Finalistas" value={stats.aprovadas} icon={Star} color="emerald" />
        <StatCard title="Encerradas" value={stats.reprovadas} icon={XCircle} color="red" />
      </div>

      <Card className="rounded-[2rem] border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden border-0 bg-white">
        <CardContent className="p-6 lg:p-8">
          <Tabs defaultValue="todas" className="w-full">
            <div className="flex items-center justify-between mb-6 overflow-x-auto pb-2 scrollbar-hide">
                <TabsList className="bg-slate-100/50 p-1.5 rounded-2xl h-auto border border-slate-100 shadow-inner">
                    <TabsTrigger value="todas" className="rounded-xl px-6 py-3 font-bold text-sm data-[state=active]:bg-white data-[state=active]:text-[#5C7362] data-[state=active]:shadow-md transition-all">
                        Todas <Badge variant="secondary" className="ml-2 bg-slate-200 text-slate-600 border-none px-2">{candidaturas.length}</Badge>
                    </TabsTrigger>
                    <TabsTrigger value="em-progresso" className="rounded-xl px-6 py-3 font-bold text-sm data-[state=active]:bg-white data-[state=active]:text-[#5C7362] data-[state=active]:shadow-md transition-all">
                        Em Progresso <Badge variant="secondary" className="ml-2 bg-slate-200 text-slate-600 border-none px-2">{stats.em_progresso}</Badge>
                    </TabsTrigger>
                    <TabsTrigger value="aprovadas" className="rounded-xl px-6 py-3 font-bold text-sm data-[state=active]:bg-white data-[state=active]:text-[#5C7362] data-[state=active]:shadow-md transition-all">
                        Aprovadas <Badge variant="secondary" className="ml-2 bg-slate-200 text-slate-600 border-none px-2">{stats.aprovadas}</Badge>
                    </TabsTrigger>
                    <TabsTrigger value="reprovadas" className="rounded-xl px-6 py-3 font-bold text-sm data-[state=active]:bg-white data-[state=active]:text-[#5C7362] data-[state=active]:shadow-md transition-all">
                        Reprovadas <Badge variant="secondary" className="ml-2 bg-slate-200 text-slate-600 border-none px-2">{stats.reprovadas}</Badge>
                    </TabsTrigger>
                </TabsList>
            </div>

            <TabsContent value="todas" className="mt-0 focus-visible:ring-0">
              {candidaturas.length === 0 ? (
                <EmptyState />
              ) : (
                <div className="grid grid-cols-1 gap-6">
                  {candidaturas.map(cand => (
                    <CandidaturaCard key={cand.id} candidatura={cand} onView={onViewVaga} />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="em-progresso" className="mt-0 focus-visible:ring-0">
              {filterCandidaturas(candidaturas, 'em-progresso').length === 0 ? (
                <EmptyState message="Nenhuma candidatura em progresso encontrada." />
              ) : (
                <div className="grid grid-cols-1 gap-6">
                  {filterCandidaturas(candidaturas, 'em-progresso').map(cand => (
                    <CandidaturaCard key={cand.id} candidatura={cand} onView={onViewVaga} />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="aprovadas" className="mt-0 focus-visible:ring-0">
              {filterCandidaturas(candidaturas, 'aprovadas').length === 0 ? (
                <EmptyState message="Nenhuma candidatura aprovada ainda. Continue tentando!" />
              ) : (
                <div className="grid grid-cols-1 gap-6">
                  {filterCandidaturas(candidaturas, 'aprovadas').map(cand => (
                    <CandidaturaCard key={cand.id} candidatura={cand} onView={onViewVaga} />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="reprovadas" className="mt-0 focus-visible:ring-0">
              {filterCandidaturas(candidaturas, 'reprovadas').length === 0 ? (
                <EmptyState message="Nenhuma candidatura encerrada ou reprovada." />
              ) : (
                <div className="grid grid-cols-1 gap-6">
                  {filterCandidaturas(candidaturas, 'reprovadas').map(cand => (
                    <CandidaturaCard key={cand.id} candidatura={cand} onView={onViewVaga} />
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}

function Configuracoes({ candidato, onLogout }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Configurações</h1>
        <p className="text-muted-foreground mt-1">Gerencie suas preferências e segurança</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Privacidade e Segurança</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-3 border rounded-lg">
            <div>
              <p className="font-medium text-sm">Visibilidade do Perfil</p>
              <p className="text-xs text-muted-foreground">Seu perfil é visível para recrutadores</p>
            </div>
            <Badge>Ativo</Badge>
          </div>
          <div className="flex items-center justify-between p-3 border rounded-lg">
            <div>
              <p className="font-medium text-sm">Notificações por E-mail</p>
              <p className="text-xs text-muted-foreground">Receba atualizações sobre suas candidaturas</p>
            </div>
            <Badge>Ativo</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Banco de Talentos</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">Permitir que recrutadores me encontrem</p>
              <p className="text-xs text-muted-foreground mt-1">{candidato?.banco_talentos ? 'Seu perfil está no banco de talentos' : 'Ative para aparecer em buscas de recrutadores'}</p>
            </div>
            <Badge variant={candidato?.banco_talentos ? 'default' : 'secondary'}>
              {candidato?.banco_talentos ? 'Ativo' : 'Inativo'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Conta</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" className="w-full">Alterar Senha</Button>
          <Button variant="outline" className="w-full">Baixar Meus Dados</Button>
          <Button variant="destructive" className="w-full" onClick={onLogout}>
            <LogOut className="w-4 h-4 mr-2" />
            Sair do Portal
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

function Sidebar({ isOpen, currentPage, onPageChange, onSidebarToggle, candidato, onLogout }) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'perfil', label: 'Meu Perfil', icon: UserCircle },
    { id: 'candidaturas', label: 'Candidaturas', icon: FileCheck },
    { id: 'configuracoes', label: 'Configurações', icon: Settings },
  ]

  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/50 lg:hidden z-40" onClick={onSidebarToggle} />}

      <aside className={`${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      } fixed lg:relative lg:translate-x-0 z-50 w-64 h-screen bg-card border-r transition-transform duration-300 flex flex-col overflow-y-auto`}>
        
        <div className="p-6 border-b hidden lg:flex flex-col">
          <h2 className="text-2xl font-bold text-[#5C7362]">Candidato</h2>
          <p className="text-sm text-muted-foreground mt-1 truncate">{candidato?.nome || 'Portal'}</p>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {menuItems.map(item => {
            const Icon = item.icon
            const isActive = currentPage === item.id
            const path = `/portal-candidato${item.id === 'dashboard' ? '' : '/' + item.id}`
            
            return (
              <Link
                key={item.id}
                to={path}
                onClick={() => {
                  if (window.innerWidth < 1024) onSidebarToggle()
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-[#5C7362] text-white shadow-lg shadow-[#5C7362]/20 translate-x-1'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="font-medium">{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <div className="p-4 border-t space-y-2">
          <Button variant="outline" className="w-full justify-start gap-2 text-xs" size="sm">
            <Download className="w-4 h-4" />
            Baixar Currículo
          </Button>
          <Button 
            variant="destructive" 
            className="w-full justify-start gap-2 text-xs" 
            size="sm"
            onClick={onLogout}
          >
            <LogOut className="w-4 h-4" />
            Sair
          </Button>
        </div>
      </aside>
    </>
  )
}

function InfoRow({ label, value }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground uppercase tracking-wide">{label}</p>
      <p className="font-medium text-sm mt-1">{value || '-'}</p>
    </div>
  )
}

function StatCard({ title, value, icon: Icon, color = "primary" }) {
  const colorMap = {
    primary: "bg-[#5C7362]/10 text-[#5C7362] border-[#5C7362]/20",
    emerald: "bg-[#5C7362]/10 text-[#5C7362] border-[#5C7362]/20",
    blue: "bg-blue-50 text-blue-600 border-blue-100",
    orange: "bg-orange-50 text-orange-600 border-orange-100",
    red: "bg-red-50 text-red-600 border-red-100",
  };

  return (
    <Card className="rounded-[2rem] overflow-hidden border-slate-100 shadow-xl shadow-slate-200/40 hover:shadow-2xl transition-all group border-0 bg-white">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.2em] font-black text-slate-400 group-hover:text-[#5C7362] transition-colors">{title}</p>
            <p className="text-4xl font-black text-slate-800 tracking-tight">{value}</p>
          </div>
          <div className={`w-16 h-16 rounded-[1.25rem] flex items-center justify-center transition-all group-hover:scale-110 group-hover:rotate-3 duration-300 shadow-lg ${colorMap[color] || colorMap.primary}`}>
            <Icon className="w-8 h-8" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

 function CandidaturaCard({ candidatura, onView }) {
  const statusColor = STATUS_COLORS[candidatura.status] || 'bg-slate-100 text-slate-800';
  
  return (
    <div className="group bg-white border border-slate-100 rounded-3xl p-6 hover:shadow-xl hover:shadow-slate-200/60 hover:border-[#5C7362]/20 transition-all duration-500 relative overflow-hidden active:scale-[0.99]">
      <div className="absolute top-0 left-0 w-1.5 h-full bg-slate-50 group-hover:bg-[#5C7362] transition-all duration-500" />
      
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="flex-1 space-y-4">
          <div className="space-y-2">
             <div className="flex flex-wrap items-center gap-3 mb-1">
                <Badge className={`px-3 py-1 text-[10px] font-black uppercase tracking-widest border-0 shadow-sm rounded-lg ${statusColor}`}>
                  {STATUS_LABELS[candidatura.status] || candidatura.status}
                </Badge>
                {candidatura.score_match && (
                   <Badge className="bg-[#5C7362]/10 text-[#5C7362] border-0 px-3 py-1 text-[10px] font-black uppercase tracking-widest rounded-lg">
                      {Math.round(candidatura.score_match)}% Match
                   </Badge>
                )}
             </div>
             <h3 className="font-black text-2xl text-slate-800 group-hover:text-[#5C7362] transition-colors leading-tight">
               {candidatura.vaga_titulo || 'Vaga sem título'}
             </h3>
          </div>
          
          <div className="flex flex-wrap items-center gap-y-4 gap-x-8 text-sm font-bold text-slate-500">
            {candidatura.empresa_nome && (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-[#5C7362]/10 group-hover:text-[#5C7362] transition-all">
                  <Building2 className="w-5 h-5" />
                </div>
                <span>{candidatura.empresa_nome}</span>
              </div>
            )}
            {candidatura.cidade && (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-blue-50 group-hover:text-blue-600 transition-all">
                  <MapPin className="w-5 h-5" />
                </div>
                <span>{candidatura.cidade}</span>
              </div>
            )}
            {candidatura.salario_ofertado && (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-100 transition-all">
                  <DollarSign className="w-5 h-5" />
                </div>
                <div>
                    <p className="text-[10px] uppercase font-black text-slate-400 mb-0.5">Salário Ofertado</p>
                    <p className="text-emerald-700 font-bold">
                      {Number(candidatura.salario_ofertado).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}
                    </p>
                </div>
              </div>
            )}
            {candidatura.data_inscricao && (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-amber-50 group-hover:text-amber-600 transition-all">
                  <CalendarIcon className="w-5 h-5" />
                </div>
                <div>
                    <p className="text-[10px] uppercase font-black text-slate-400 mb-0.5">Inscrição</p>
                    <p className="text-slate-600">{new Date(candidatura.data_inscricao).toLocaleDateString('pt-BR')}</p>
                </div>
              </div>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-4 w-full lg:w-auto shrink-0">
          <Button 
            className="flex-1 lg:flex-none h-14 px-10 bg-[#5C7362] hover:bg-[#5C7362]/90 text-white font-black rounded-2xl shadow-xl shadow-[#5C7362]/20 transition-all gap-3 active:scale-95"
            onClick={() => onView(candidatura)}
          >
            <Eye className="w-5 h-5" />
            Detalhes
          </Button>
        </div>
      </div>
    </div>
  )
}

function EmptyState({ message = 'Nenhuma candidatura encontrada' }) {
  return (
    <div className="text-center py-24 bg-slate-50/50 rounded-[2.5rem] border-2 border-dashed border-slate-100 animate-in fade-in duration-700">
      <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm">
        <Briefcase className="w-10 h-10 text-slate-200" />
      </div>
      <h3 className="text-xl font-black text-slate-800 mb-2">Nada por aqui ainda</h3>
      <p className="text-slate-400 font-medium max-w-xs mx-auto leading-relaxed">{message}</p>
      <Link to="/vagas" className="inline-flex items-center gap-2 mt-8 text-[#5C7362] font-black hover:underline group">
        Explorar novas oportunidades
        <ArrowLeft className="w-4 h-4 rotate-180 group-hover:translate-x-1 transition-transform" />
      </Link>
    </div>
  )
}

function DetalhesVagaCandidatura({ candidatura, onBack }) {
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchVaga() {
      try {
        const response = await api.getVagaPublica(candidatura.vaga_id);
        if (response && response.vaga) {
          const v = response.vaga;
          const safeParse = (val) => {
            if (!val) return [];
            if (Array.isArray(val)) return val;
            if (typeof val !== 'string') return [];
            
            let cleanVal = val.trim();
            // Remove double quotes if string was double-encoded
            if (cleanVal.startsWith('"') && cleanVal.endsWith('"')) {
              try {
                const unquoted = JSON.parse(cleanVal);
                if (typeof unquoted === 'string') cleanVal = unquoted.trim();
                else if (Array.isArray(unquoted)) return unquoted;
              } catch (e) {}
            }

            try {
              const parsed = JSON.parse(cleanVal);
              return Array.isArray(parsed) ? parsed : [parsed];
            } catch (e) {
              if (cleanVal.startsWith('[') && cleanVal.endsWith(']')) {
                try {
                  const fixed = cleanVal.replace(/'/g, '"');
                  const parsed = JSON.parse(fixed);
                  return Array.isArray(parsed) ? parsed : [parsed];
                } catch (innerE) {}
              }
              return cleanVal.split('\n').filter(i => i.trim() !== '');
            }
          };

          // Mapear campos do backend para nomes amigáveis no frontend
          setJob({
            id: v.id,
            title: v.titulo,
            description: v.descricao,
            responsibilities: v.responsabilidades,
            requirements: v.requisitos,
            benefits: safeParse(v.beneficios),
            languages: safeParse(v.idiomas),
            softSkills: safeParse(v.soft_skills),
            area: v.area_atuacao,
            location: v.cidade ? `${v.cidade} - ${v.estado || ''}` : 'Não informada',
            mode: v.regime_trabalho,
            type: v.tipo_vaga || v.tipo_contrato,
            salaryMin: v.salario_minimo,
            salaryMax: v.salario_maximo,
            tags: v.tags || []
          });
        } else {
          setJob(candidatura);
        }
      } catch (err) {
        console.error(err);
        setJob(candidatura);
      } finally {
        setLoading(false);
      }
    }
    fetchVaga();
  }, [candidatura.vaga_id]);

  const formatSalary = (min, max) => {
    if (!min && !max) return 'A combinar';
    const numMin = Number(min);
    const numMax = Number(max);
    const fmt = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
    
    if (numMin && numMax) return `${fmt(numMin)} - ${fmt(numMax)}`;
    if (numMin) return `A partir de ${fmt(numMin)}`;
    if (numMax) return `Até ${fmt(numMax)}`;
    return 'A combinar';
  };

  if (loading) return <div className="p-12 flex justify-center"><Loader2 className="animate-spin w-8 h-8 text-muted-foreground delay-150 duration-500 ease-in-out" /></div>;

  const JobInfoCard = ({ icon: Icon, title, content, prose = false, iconColor = "text-[#5C7362]" }) => (
    <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden">
      <CardHeader className="bg-slate-50/80 border-b border-slate-100 py-6">
        <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
          <Icon className={`w-5 h-5 ${iconColor}`} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-8">
        {prose ? (
          <div className="prose prose-slate prose-lg max-w-none text-slate-600 leading-relaxed whitespace-pre-line font-medium">
            {content}
          </div>
        ) : (
          <p className="text-slate-600 leading-relaxed whitespace-pre-line font-medium">{content}</p>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <div className="flex items-center justify-between pb-2 border-b">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-slate-800">Detalhes da <span className="text-[#5C7362]">Vaga</span></h1>
          <p className="text-slate-500 font-medium mt-1">Acompanhe o status e as informações da oportunidade selecionada.</p>
        </div>
        <Button variant="outline" onClick={onBack} className="gap-2 border-slate-200 h-12 px-6 rounded-xl hover:bg-slate-100 transition-all font-bold">
          <ArrowLeft className="w-4 h-4" />
          Voltar às Vagas
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden">
            <CardHeader className="bg-slate-50/80 border-b border-slate-100 py-6">
              <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                <Briefcase className="w-5 h-5 text-[#5C7362]" />
                Informações Principais
              </CardTitle>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
              <div>
                <h1 className="text-3xl font-black text-slate-800 mb-4">{job?.title || candidatura.vaga_titulo}</h1>
                <div className="flex flex-wrap items-center gap-4">
                  <Badge className="bg-[#5C7362]/10 text-[#5C7362] border-0 px-4 py-1.5 font-bold rounded-lg hover:bg-[#5C7362]/20">
                    {job?.area || candidatura.area || 'Oportunidade'}
                  </Badge>
                  {job?.type && (
                    <Badge variant="outline" className="border-slate-200 text-slate-500 px-4 py-1.5 font-bold rounded-lg">
                      {job.type}
                    </Badge>
                  )}
                  <div className="flex items-center gap-2 text-slate-400 font-medium text-sm ml-2">
                    <Building2 className="w-4 h-4" />
                    <span>{candidatura.empresa_nome || 'Empresa Confidencial'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-400 font-medium text-sm">
                    <MapPin className="w-4 h-4" />
                    <span>{job?.location || candidatura.cidade || 'Remoto'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-emerald-600 font-bold text-sm bg-emerald-50 px-3 py-1 rounded-lg">
                    <DollarSign className="w-4 h-4" />
                    <span>{formatSalary(job?.salaryMin, job?.salaryMax)}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-6 bg-slate-50/50 rounded-[2rem] border border-slate-100">
                <div className="text-center md:border-r border-slate-200 last:border-0">
                  <p className="text-[10px] uppercase font-black text-slate-400 mb-1">Regime</p>
                  <p className="font-bold text-slate-700">{job?.mode || '-'}</p>
                </div>
                <div className="text-center md:border-r border-slate-200 last:border-0">
                  <p className="text-[10px] uppercase font-black text-slate-400 mb-1">Salário Ofertado</p>
                  <p className="font-bold text-slate-700">
                    {formatSalary(job?.salaryMin, job?.salaryMax)}
                  </p>
                </div>
                <div className="text-center md:border-r border-slate-200 last:border-0">
                  <p className="text-[10px] uppercase font-black text-slate-400 mb-1">Match</p>
                  <p className="font-black text-[#5C7362]">{candidatura.score_match ? `${Math.round(candidatura.score_match)}%` : '85%'}</p>
                </div>
                <div className="text-center last:border-0">
                  <p className="text-[10px] uppercase font-black text-slate-400 mb-1">Inscritos</p>
                  <p className="font-bold text-slate-700">32 pessoas</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <JobInfoCard 
            icon={Info} 
            title="Sobre a Oportunidade" 
            content={job?.description || candidatura.descricao} 
            prose 
          />

          {job?.responsibilities && (
            <JobInfoCard 
              icon={Briefcase} 
              title="Responsabilidades" 
              content={job.responsibilities} 
              prose 
            />
          )}

          {job?.requirements && (
            <JobInfoCard 
              icon={CheckCircle2} 
              title="Requisitos e Qualificações" 
              content={job.requirements} 
              prose 
            />
          )}

          {job?.benefits && (
            <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden">
              <CardHeader className="bg-slate-50/80 border-b border-slate-100 py-6">
                <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                  <Star className="w-5 h-5 text-[#BF9C88]" />
                  Benefícios Skillset
                </CardTitle>
              </CardHeader>
              <CardContent className="p-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(Array.isArray(job.benefits) ? job.benefits : []).map((b, i) => (
                    <div key={i} className="flex items-center gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-100 text-slate-700 font-bold group hover:bg-[#BF9C88]/5 hover:border-[#BF9C88]/20 transition-all">
                      <div className="w-2 h-2 rounded-full bg-[#BF9C88] group-hover:scale-125 transition-transform" />
                      {String(b).replace(/^•\s*/, '')}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-8">
          <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden border-2 border-[#5C7362]/10">
            <CardHeader className="bg-slate-50/80 border-b border-[#5C7362]/10 py-6">
              <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                <Zap className="w-5 h-5 text-[#5C7362]" />
                Sua Candidatura
              </CardTitle>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
               <div className="space-y-2">
                 <p className="text-[10px] uppercase font-black text-slate-400">Status Atual</p>
                 <Badge className={`w-full py-3 flex justify-center text-sm font-black shadow-sm border-0 rounded-xl ${STATUS_COLORS[candidatura.status] || 'bg-slate-100 text-slate-800'}`}>
                    {STATUS_LABELS[candidatura.status] || candidatura.status}
                 </Badge>
               </div>
               
               <div className="pt-6 border-t border-slate-100 space-y-4">
                 <div className="flex items-center justify-between">
                   <p className="text-[10px] uppercase font-black text-slate-400">Etapa Atual</p>
                   <p className="font-bold text-[#5C7362]">{candidatura.etapa_atual_nome || 'Triagem'}</p>
                 </div>
                 <div className="flex items-center justify-between">
                    <p className="text-[10px] uppercase font-black text-slate-400">Data de Inscrição</p>
                    <p className="font-medium text-slate-600 text-sm">{new Date(candidatura.data_inscricao).toLocaleDateString()}</p>
                 </div>
               </div>

               <div className="p-4 bg-[#5C7362]/5 rounded-2xl border border-[#5C7362]/10 text-center">
                 <p className="text-xs font-medium text-[#5C7362]">Você está entre os 10% melhores candidatos para esta vaga!</p>
               </div>
            </CardContent>
          </Card>

          {(job?.tags?.length > 0 || job?.softSkills?.length > 0) && (
            <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden">
              <CardHeader className="bg-slate-50/80 border-b border-slate-100 py-6">
                <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                  <Award className="w-5 h-5 text-[#5C7362]" />
                  Destaques do Perfil
                </CardTitle>
              </CardHeader>
              <CardContent className="p-8 space-y-8">
                {Array.isArray(job?.tags) && job.tags.length > 0 && (
                  <div>
                    <h4 className="text-[10px] uppercase tracking-widest font-black text-slate-400 mb-4">Conhecimentos Técnicos</h4>
                    <div className="flex flex-wrap gap-2">
                      {job.tags.map(t => (
                        <Badge key={t.id || t.nome || t} variant="secondary" className="bg-slate-50 hover:bg-[#5C7362]/10 hover:text-[#5C7362] text-slate-700 font-bold px-3 py-1.5 border-0 transition-all rounded-lg">
                          {t.nome || t}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                
                {Array.isArray(job?.softSkills) && job.softSkills.length > 0 && (
                  <div className="pt-6 border-t border-slate-100">
                    <h4 className="text-[10px] uppercase tracking-widest font-black text-slate-400 mb-4">Competências Comportamentais</h4>
                    <div className="flex flex-wrap gap-2">
                      {job.softSkills.map((s, i) => (
                        <Badge key={i} variant="outline" className="border-slate-200 text-slate-600 font-semibold bg-white px-3 py-1 rounded-lg">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {Array.isArray(job?.languages) && job.languages.length > 0 && (
            <Card className="rounded-3xl border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden">
              <CardHeader className="bg-slate-50/80 border-b border-slate-100 py-6">
                <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                  <Globe className="w-5 h-5 text-indigo-600" />
                  Idiomas Requeridos
                </CardTitle>
              </CardHeader>
              <CardContent className="p-8">
                <div className="space-y-3">
                  {job.languages.map((l, i) => (
                    <div key={i} className="flex items-center justify-between p-4 bg-indigo-50/30 rounded-2xl border border-indigo-100/50">
                      <span className="font-bold text-slate-700">{l.idioma || l}</span>
                      <Badge className="bg-indigo-600/10 text-indigo-600 border-0 font-bold text-[10px]">{l.nivel || 'Intermediário'}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="bg-[#5C7362]/10 rounded-[2.5rem] p-10 border-2 border-dashed border-[#5C7362]/20 text-center space-y-4">
            <div className="w-16 h-16 bg-[#5C7362] rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-[#5C7362]/30">
              <CheckCircle2 className="w-8 h-8 text-white" />
            </div>
            <p className="text-slate-600 font-bold leading-relaxed">Fique atento ao seu email para atualizações sobre o processo!</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function CurriculoSecao({ candidato, salvando, onSalvar }) {
  const [url, setUrl] = useState(candidato?.curriculo_url || '')
  
  const handleSubmit = (e) => {
    e.preventDefault()
    onSalvar({ curriculo_url: url })
  }

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileCheck className="w-5 h-5 text-[#5C7362]" />
          Currículo / Link Profissional
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 space-y-2">
            <label className="text-sm font-medium">Link do seu Currículo (Google Drive, LinkedIn, etc)</label>
            <div className="relative">
                <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input 
                    placeholder="https://sua-url-de-curriculo.com" 
                    value={url} 
                    onChange={(e) => setUrl(e.target.value)} 
                    className="pl-10"
                />
            </div>
          </div>
          <Button type="submit" className="md:mt-7 bg-[#5C7362] hover:bg-[#4A5D4F]" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Atualizar Link'}
          </Button>
        </form>
        
        {candidato?.curriculo_url && (
            <div className="mt-4 p-4 bg-slate-50 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-white shadow-sm flex items-center justify-center text-[#5C7362]">
                        <Download className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-slate-800">Currículo Atual</p>
                        <p className="text-xs text-slate-500 truncate max-w-[200px]">{candidato.curriculo_url}</p>
                    </div>
                </div>
                <a 
                    href={candidato.curriculo_url} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="text-xs font-bold text-[#5C7362] hover:underline flex items-center gap-1"
                >
                    Visualizar <ExternalLink size={12} />
                </a>
            </div>
        )}
      </CardContent>
    </Card>
  )
}

function ExperienciasSecao({ candidato, salvando, editando, onEditar, onCancelar, onSalvar }) {
  const [experiencias, setExperiencias] = useState(
    Array.isArray(candidato?.experiencias) ? candidato.experiencias : []
  )

  useEffect(() => {
    if (Array.isArray(candidato?.experiencias)) {
        setExperiencias(candidato.experiencias);
    }
  }, [candidato?.experiencias]);

  const handleAdd = () => {
    setExperiencias([{ empresa: '', cargo: '', data_inicio: '', data_fim: '', atual: false, descricao: '' }, ...experiencias])
  }

  const handleRemove = (index) => {
    setExperiencias(experiencias.filter((_, i) => i !== index))
  }

  const handleChange = (index, field, value) => {
    const newExps = [...experiencias]
    newExps[index][field] = value
    setExperiencias(newExps)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSalvar({ experiencias })
  }

  if (editando) {
    return (
      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
          <CardTitle>Gerenciar Experiências</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={handleAdd} className="gap-2 border-[#5C7362] text-[#5C7362] hover:bg-[#5C7362]/10">
            <Plus className="w-4 h-4" /> Add Experiência
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {experiencias.map((exp, index) => (
              <div key={index} className="p-6 border rounded-2xl space-y-4 relative bg-slate-50/50 hover:bg-white hover:shadow-md transition-all">
                <Button 
                  type="button" 
                  variant="ghost" 
                  size="sm" 
                  className="absolute top-4 right-4 text-red-500 hover:text-red-700 hover:bg-red-50"
                  onClick={() => handleRemove(index)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Empresa</label>
                    <Input value={exp.empresa} onChange={(e) => handleChange(index, 'empresa', e.target.value)} required placeholder="Ex: Skillset Consultoria" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Cargo</label>
                    <Input value={exp.cargo} onChange={(e) => handleChange(index, 'cargo', e.target.value)} required placeholder="Ex: Desenvolvedor Senior" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Data Início</label>
                    <Input type="date" value={exp.data_inicio} onChange={(e) => handleChange(index, 'data_inicio', e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Data Fim</label>
                    <Input type="date" value={exp.data_fim || ''} onChange={(e) => handleChange(index, 'data_fim', e.target.value)} disabled={exp.atual} />
                    <div className="flex items-center gap-2 mt-2">
                      <input 
                        type="checkbox" 
                        id={`atual-${index}`} 
                        checked={exp.atual} 
                        onChange={(e) => handleChange(index, 'atual', e.target.checked)} 
                        className="rounded border-slate-300 text-[#5C7362] focus:ring-[#5C7362]"
                      />
                      <label htmlFor={`atual-${index}`} className="text-xs font-bold text-slate-500 cursor-pointer">Trabalho atualmente aqui</label>
                    </div>
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <label className="text-sm font-bold text-slate-700">Descrição das Atividades</label>
                  <textarea 
                    className="w-full min-h-[120px] p-4 border rounded-xl text-sm focus:ring-2 focus:ring-[#5C7362] focus:border-transparent outline-none bg-white transition-all shadow-inner"
                    value={exp.descricao}
                    onChange={(e) => handleChange(index, 'descricao', e.target.value)}
                    placeholder="Descreva suas principais responsabilidades, tecnologias utilizadas e conquistas..."
                  />
                </div>
              </div>
            ))}

            {experiencias.length === 0 && (
              <div className="text-center py-12 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
                <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-400 font-medium">Nenhuma experiência profissional informada.</p>
                <Button type="button" variant="link" onClick={handleAdd} className="text-[#5C7362] font-bold">Adicionar agora</Button>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-6 border-t mt-8">
              <Button type="button" variant="outline" onClick={onCancelar} disabled={salvando} className="rounded-xl h-11 px-6">Cancelar</Button>
              <Button type="submit" disabled={salvando} className="bg-[#5C7362] hover:bg-[#4A5D4F] rounded-xl h-11 px-8 font-bold">
                {salvando ? 'Salvando...' : 'Confirmar Alterações'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-slate-200 shadow-sm transition-all hover:shadow-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#5C7362]/10 flex items-center justify-center">
                <Briefcase className="w-5 h-5 text-[#5C7362]" />
            </div>
            <CardTitle>Experiência Profissional</CardTitle>
        </div>
        <Button variant="outline" size="sm" onClick={onEditar} className="gap-2 border-[#5C7362] text-[#5C7362] hover:bg-[#5C7362]/10 rounded-lg">
          <Edit className="w-4 h-4" /> Editar
        </Button>
      </CardHeader>
      <CardContent>
        {experiencias.length === 0 ? (
          <p className="text-muted-foreground text-sm italic py-4">Nenhuma experiência profissional cadastrada.</p>
        ) : (
          <div className="space-y-8 py-2">
            {experiencias.map((exp, index) => (
              <div key={index} className="relative pl-10 before:content-[''] before:absolute before:left-[19px] before:top-2 before:bottom-0 before:w-[2px] before:bg-slate-100 last:before:hidden">
                <div className="absolute left-0 top-0 w-10 h-10 rounded-full bg-white border-2 border-slate-100 flex items-center justify-center z-10 shadow-sm group-hover:border-[#5C7362] transition-colors">
                  <Building2 className="w-4 h-4 text-slate-400" />
                </div>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-2">
                  <h3 className="font-black text-slate-800 text-lg">{exp.cargo}</h3>
                  <Badge variant="outline" className="w-fit text-[10px] font-black uppercase tracking-wider bg-slate-50 text-slate-500 border-slate-200 py-1 px-3">
                    {exp.data_inicio ? exp.data_inicio.split('-')[0] : ''} — {exp.atual ? 'Presente' : (exp.data_fim ? exp.data_fim.split('-')[0] : '')}
                  </Badge>
                </div>
                <p className="text-[#5C7362] font-black text-sm flex items-center gap-2 mb-4">
                  {exp.empresa}
                </p>
                {exp.descricao && (
                  <div className="text-slate-600 text-sm leading-relaxed whitespace-pre-line bg-slate-50/50 p-6 rounded-2xl border border-slate-100 font-medium">
                    {exp.descricao}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function EscolaridadeSecao({ candidato, salvando, editando, onEditar, onCancelar, onSalvar }) {
  const [escolaridade, setEscolaridade] = useState(
    Array.isArray(candidato?.escolaridade) ? candidato.escolaridade : []
  )

  useEffect(() => {
    if (Array.isArray(candidato?.escolaridade)) {
        setEscolaridade(candidato.escolaridade);
    }
  }, [candidato?.escolaridade]);

  const handleAdd = () => {
    setEscolaridade([{ instituicao: '', curso: '', data_inicio: '', data_fim: '', nivel: '', status: '' }, ...escolaridade])
  }

  const handleRemove = (index) => {
    setEscolaridade(escolaridade.filter((_, i) => i !== index))
  }

  const handleChange = (index, field, value) => {
    const newEsc = [...escolaridade]
    newEsc[index][field] = value
    setEscolaridade(newEsc)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSalvar({ escolaridade })
  }

  if (editando) {
    return (
      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
          <CardTitle>Gerenciar Formação</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={handleAdd} className="gap-2 border-[#5C7362] text-[#5C7362] hover:bg-[#5C7362]/10 rounded-lg">
            <Plus className="w-4 h-4" /> Add Formação
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {escolaridade.map((esc, index) => (
              <div key={index} className="p-6 border rounded-2xl space-y-4 relative bg-slate-50/50 hover:bg-white transition-all">
                <Button 
                  type="button" 
                  variant="ghost" 
                  size="sm" 
                  className="absolute top-4 right-4 text-red-500 hover:text-red-700 hover:bg-red-50"
                  onClick={() => handleRemove(index)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2 col-span-1 md:col-span-2">
                    <label className="text-sm font-bold text-slate-700">Instituição</label>
                    <Input value={esc.instituicao} onChange={(e) => handleChange(index, 'instituicao', e.target.value)} required placeholder="Ex: USP - Universidade de São Paulo" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Curso</label>
                    <Input value={esc.curso} onChange={(e) => handleChange(index, 'curso', e.target.value)} required placeholder="Ex: Engenharia de Software" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Nível</label>
                    <select 
                      className="w-full h-11 px-4 border rounded-xl text-sm focus:ring-2 focus:ring-[#5C7362] focus:border-transparent outline-none bg-white font-medium"
                      value={esc.nivel} 
                      onChange={(e) => handleChange(index, 'nivel', e.target.value)}
                      required
                    >
                      <option value="">Selecione o nível</option>
                      <option value="Ensino Fundamental">Ensino Fundamental</option>
                      <option value="Ensino Médio">Ensino Médio</option>
                      <option value="Técnico">Técnico</option>
                      <option value="Tecnólogo">Tecnólogo</option>
                      <option value="Graduação">Graduação</option>
                      <option value="Pós-graduação">Pós-graduação</option>
                      <option value="Mestrado">Mestrado</option>
                      <option value="Doutorado">Doutorado</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Data Início</label>
                    <Input type="date" value={esc.data_inicio} onChange={(e) => handleChange(index, 'data_inicio', e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Data Fim</label>
                    <Input type="date" value={esc.data_fim || ''} onChange={(e) => handleChange(index, 'data_fim', e.target.value)} />
                    <p className="text-[10px] text-slate-400 mt-1 italic">Deixe em branco se estiver cursando.</p>
                  </div>
                </div>
              </div>
            ))}

            {escolaridade.length === 0 && (
              <div className="text-center py-12 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
                <GraduationCap className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-400 font-medium">Nenhuma formação acadêmica informada.</p>
                <Button type="button" variant="link" onClick={handleAdd} className="text-[#5C7362] font-bold">Adicionar agora</Button>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-6 border-t mt-8">
              <Button type="button" variant="outline" onClick={onCancelar} disabled={salvando} className="rounded-xl h-11 px-6">Cancelar</Button>
              <Button type="submit" disabled={salvando} className="bg-[#5C7362] hover:bg-[#4A5D4F] rounded-xl h-11 px-8 font-bold">
                {salvando ? 'Salvando...' : 'Confirmar Alterações'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-slate-200 shadow-sm transition-all hover:shadow-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#5C7362]/10 flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-[#5C7362]" />
            </div>
            <CardTitle>Formação Acadêmica</CardTitle>
        </div>
        <Button variant="outline" size="sm" onClick={onEditar} className="gap-2 border-[#5C7362] text-[#5C7362] hover:bg-[#5C7362]/10 rounded-lg">
          <Edit className="w-4 h-4" /> Editar
        </Button>
      </CardHeader>
      <CardContent>
        {escolaridade.length === 0 ? (
          <p className="text-muted-foreground text-sm italic py-4">Nenhuma formação acadêmica cadastrada.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-2">
            {escolaridade.map((esc, index) => (
              <div key={index} className="p-6 border rounded-2xl bg-white flex gap-5 hover:border-[#5C7362]/30 hover:shadow-lg hover:shadow-slate-100 transition-all group">
                <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center flex-shrink-0 group-hover:bg-[#5C7362]/10 transition-colors">
                  <GraduationCap className="w-6 h-6 text-[#5C7362]" />
                </div>
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-black text-slate-800 leading-tight group-hover:text-[#5C7362] transition-colors">{esc.curso}</h3>
                  </div>
                  <p className="text-xs text-slate-500 font-black uppercase tracking-widest">{esc.instituicao}</p>
                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    <Badge variant="outline" className="border-[#5C7362]/20 text-[#5C7362] font-black text-[9px] uppercase px-2 py-0.5">{esc.nivel}</Badge>
                    <p className="text-[10px] text-slate-400 font-bold flex items-center gap-1.5">
                        <CalendarIcon size={12} />
                        {esc.data_inicio ? esc.data_inicio.split('-')[0] : ''} — {esc.data_fim ? esc.data_fim.split('-')[0] : 'Atual'}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function filterCandidaturas(candidaturas, filtro) {
  switch (filtro) {
    case 'em-progresso':
      return candidaturas.filter(c => !['APROVADO', 'PROPOSTA', 'REPROVADO', 'CANCELADO', 'CONTRATADO'].includes(c.status))
    case 'aprovadas':
      return candidaturas.filter(c => ['APROVADO', 'PROPOSTA'].includes(c.status))
    case 'reprovadas':
      return candidaturas.filter(c => ['REPROVADO', 'CANCELADO'].includes(c.status))
    default:
      return candidaturas
  }
}