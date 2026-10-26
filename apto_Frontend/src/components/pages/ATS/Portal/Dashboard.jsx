import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useState, useEffect } from 'react'
import { ArrowRight, TrendingUp, Briefcase, CheckCircle, XCircle, Clock, Info } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { StatCard } from './Common/StatCard'
import { SimplifiedCandidaturaCard } from './Cards/SimplifiedCandidaturaCard'
import { ProfileStrengthCard } from './Cards/ProfileStrengthCard'
import { RecommendedJobCard } from './Cards/RecommendedJobCard'
import { CareerTipCard } from './Cards/CareerTipCard'

const normalizeStatus = (status) => String(status || '').trim().toLowerCase()

const formatDate = (value) => {
  if (!value) return new Date().toLocaleDateString('pt-BR')
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return String(value)
  return parsed.toLocaleDateString('pt-BR')
}

const ActivityBadge = ({ status }) => {
  const normalizedStatus = normalizeStatus(status)
  const statusConfig = {
    'inscrito': { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Inscrição enviada' },
    'em_analise': { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Em análise' },
    'triagem': { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Em triagem' },
    'entrevista_rh': { bg: 'bg-purple-100', text: 'text-purple-700', label: 'Entrevista RH' },
    'entrevista_gestor': { bg: 'bg-purple-100', text: 'text-purple-700', label: 'Entrevista com gestor' },
    'entrevista': { bg: 'bg-purple-100', text: 'text-purple-700', label: 'Entrevista marcada' },
    'entrevista_final': { bg: 'bg-purple-100', text: 'text-purple-700', label: 'Entrevista final' },
    'teste_tecnico': { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Teste técnico' },
    'dinamica_grupo': { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Dinâmica de grupo' },
    'proposta': { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Proposta' },
    'aprovado': { bg: 'bg-green-100', text: 'text-green-700', label: 'Aprovado' },
    'contratado': { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Contratado' },
    'reprovado': { bg: 'bg-red-100', text: 'text-red-700', label: 'Não selecionado' },
    'cancelado': { bg: 'bg-slate-100', text: 'text-slate-700', label: 'Cancelado' },
    'encerrada': { bg: 'bg-slate-200', text: 'text-slate-600', label: 'Vaga Encerrada' },
  }

  const config = statusConfig[normalizedStatus] || statusConfig.inscrito
  return <Badge className={`${config.bg} ${config.text} border-0`}>{config.label}</Badge>
}

function Dashboard({ candidato, stats = {}, candidaturas = [], recomendadas = [], onViewVaga }) {
  const navigate = useNavigate()
  const [activityItems, setActivityItems] = useState([])
  const firstName = candidato?.nome?.split(' ')?.[0] || 'Candidato'

  const normalizedStats = {
    totalCandidaturas: stats?.totalCandidaturas ?? stats?.total_candidaturas ?? 0,
    emProgresso: stats?.emProgresso ?? stats?.em_progresso ?? 0,
    concluidas: stats?.concluidas ?? ((stats?.aprovadas || 0) + (stats?.reprovadas || 0)),
    visualizacoes: stats?.visualizacoes ?? 0,
    profileStrength: stats?.profileStrength ?? stats?.profile_strength ?? 0,
  }

  // Calculate if profile is incomplete
  let pat_ok = false;
  if (candidato?.teste_comportamental) {
    try {
      const pat = typeof candidato.teste_comportamental === 'string'
        ? JSON.parse(candidato.teste_comportamental)
        : candidato.teste_comportamental;
      if (pat && pat.parte1 && pat.parte2 && pat.parte1.length >= 10 && pat.parte2.length >= 10) {
        pat_ok = true;
      }
    } catch (e) {}
  }

  let escolaridade_ok = false;
  if (candidato?.nivel_escolaridade) {
    escolaridade_ok = true;
  } else if (candidato?.escolaridade) {
    try {
      const esc = typeof candidato.escolaridade === 'string'
        ? JSON.parse(candidato.escolaridade)
        : candidato.escolaridade;
      if (Array.isArray(esc) && esc.length > 0) {
        escolaridade_ok = true;
      } else if (typeof esc === 'string' && esc.trim() !== '') {
        escolaridade_ok = true;
      }
    } catch (e) {}
  }

  const perfilIncompleto = !pat_ok || !escolaridade_ok;

  useEffect(() => {
    // Criar timeline de atividades das últimas candidaturas
    if (Array.isArray(candidaturas)) {
      const recent = candidaturas
        .slice(0, 5)
        .map((c, idx) => {
          const vagaStatusKey = String(c.vaga_status || c.vaga?.status || '').trim().toUpperCase()
          const isVclosed = ['ENCERRADA', 'FECHADA', 'FINALIZADA', 'CANCELADA', 'CONCLUIDA'].includes(vagaStatusKey)

          return {
            id: idx,
            vaga: c.vaga_titulo || c.vaga_nome || c.titulo_vaga || c.nome_vaga || c.titulo || c.vaga?.titulo || c.vaga?.nome || 'Vaga',
            empresa: c.empresa_nome || c.empresa || c.nome_empresa || c.vaga?.empresa_nome || c.vaga?.empresa?.nome || 'Empresa',
            status: isVclosed ? 'encerrada' : normalizeStatus(c.status),
            data: formatDate(c.data_inscricao),
          }
        })
      setActivityItems(recent)
    }
  }, [candidaturas])

  const handleVerCandidatura = (candidatura) => {
    if (onViewVaga) {
      onViewVaga(candidatura)
      return
    }
    navigate(`/portal-candidato/candidaturas/${candidatura?.vaga_id || candidatura?.id}`)
  }

  return (
    <div className="w-full space-y-8">
      {perfilIncompleto && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 p-6 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="flex items-center gap-4 text-left">
            <div className="p-3 bg-amber-100 rounded-2xl text-amber-700 shrink-0">
              <Info className="w-6 h-6" />
            </div>
            <div>
              <p className="font-bold text-amber-800 text-lg">Seu perfil está incompleto!</p>
              <p className="text-sm text-amber-700 font-medium">Complete sua escolaridade e responda ao Teste Comportamental (PAT) para poder se candidatar a vagas.</p>
            </div>
          </div>
          <Button 
            onClick={() => navigate('/portal-candidato/perfil')} 
            className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all shadow-md shrink-0 w-full md:w-auto"
          >
            Completar Agora
          </Button>
        </div>
      )}

      {/* Seção de Boas-vindas */}
      <div className="bg-gradient-to-r from-[#5C7362] to-[#4A5D4F] rounded-3xl p-10 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-black mb-2">Bem-vindo(a) de volta, {firstName}!</h1>
            <p className="text-white/80 text-lg font-medium">Acompanhe suas candidaturas e oportunidades personalizadas</p>
          </div>
          {/* Força do Perfil removido daqui, pois já é exibido depois pelo ProfileStrengthCard */}
        </div>
      </div>

      {/* Grid de Estatísticas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Ativas"
          value={normalizedStats.totalCandidaturas}
          icon={Briefcase}
          color="primary"
        />
        <StatCard
          title="Em Progresso"
          value={normalizedStats.emProgresso}
          icon={Clock}
          color="blue"
        />
        <StatCard
          title="Concluídas"
          value={normalizedStats.concluidas}
          icon={CheckCircle}
          color="emerald"
        />
        {/* <StatCard 
          title="Visualizações" 
          value={normalizedStats.visualizacoes}
          icon={TrendingUp}
          color="orange"
        /> */}
      </div>

      {/* Seção Principal com Layout 2 Colunas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Coluna Principal - 2/3 */}
        <div className="lg:col-span-2 space-y-8">
          {/* Últimas Candidaturas */}
          <Card className="border-slate-200 shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
              <CardTitle>Suas Últimas Candidaturas</CardTitle>
              <Button
                variant="link"
                className="text-[#5C7362] font-bold gap-2"
                onClick={() => navigate('/portal-candidato/candidaturas')}
              >
                Ver Todas <ArrowRight className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="pt-6">
              {!candidaturas || candidaturas.length === 0 ? (
                <div className="text-center py-12">
                  <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-400 font-medium">Nenhuma candidatura encontrada.</p>
                  <Button
                    variant="link"
                    className="text-[#5C7362] font-bold mt-3"
                    onClick={() => navigate('/vagas')}
                  >
                    Explorar vagas disponíveis
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {candidaturas.slice(0, 4).map((candidatura) => (
                    <SimplifiedCandidaturaCard
                      key={candidatura.id}
                      candidatura={candidatura}
                      onView={() => handleVerCandidatura(candidatura)}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Timeline de Atividade */}
          <Card className="border-slate-200 shadow-lg">
            <CardHeader className="border-b pb-4">
              <CardTitle>Timeline de Atividades</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              {activityItems.length === 0 ? (
                <p className="text-slate-500 text-center py-8">Nenhuma atividade registrada ainda.</p>
              ) : (
                <div className="space-y-6">
                  {activityItems.map((activity, idx) => (
                    <div key={activity.id} className="flex gap-6">
                      <div className="flex flex-col items-center">
                        <div className="w-4 h-4 rounded-full bg-[#5C7362]" />
                        {idx < activityItems.length - 1 && (
                          <div className="w-1 h-12 bg-slate-100 my-2" />
                        )}
                      </div>
                      <div className="pb-6 flex-1">
                        <p className="font-bold text-slate-800">{activity.vaga}</p>
                        <p className="text-sm text-slate-600">{activity.empresa}</p>
                        <div className="flex items-center justify-between mt-3">
                          <ActivityBadge status={activity.status} />
                          <span className="text-xs text-slate-400">{activity.data}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Coluna Lateral - 1/3 */}
        <div className="space-y-8">
          {/* Força do Perfil */}
          <ProfileStrengthCard candidato={candidato} onEdit={() => navigate('/portal-candidato/perfil')} />

          {/* Dica do Dia */}
          <CareerTipCard />

          {/* Próximas Ações */}
          <Card className="border-slate-200 shadow-lg">
            <CardHeader className="border-b pb-4">
              <CardTitle className="text-base">Próximas Ações</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <Button
                variant="outline"
                className="w-full justify-start border-[#5C7362] text-[#5C7362] hover:bg-[#5C7362] hover:text-white transition-colors rounded-xl h-11 font-bold"
                onClick={() => navigate('/portal-candidato/perfil')}
              >
                Completar Perfil
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start border-[#5C7362] text-[#5C7362] hover:bg-[#5C7362] hover:text-white transition-colors rounded-xl h-11 font-bold"
                onClick={() => navigate('/vagas')}
              >
                Explorar Vagas
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start border-slate-300 text-slate-700 hover:border-[#5C7362] hover:bg-[#5C7362] hover:text-white transition-colors rounded-xl h-11 font-bold"
                onClick={() => navigate('/portal-candidato/configuracoes')}
              >
                Configurações
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Seção de Oportunidades Recomendadas */}
      {recomendadas && recomendadas.length > 0 && (
        <Card className="border-slate-200 shadow-lg">
          <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
            <CardTitle>Oportunidades Recomendadas para Você</CardTitle>
            <Button
              variant="link"
              className="text-[#5C7362] font-bold gap-2"
              onClick={() => navigate('/vagas')}
            >
              Ver Mais <ArrowRight className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recomendadas.slice(0, 3).map((vaga) => (
                <RecommendedJobCard key={vaga.id} vaga={vaga} />
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default Dashboard
