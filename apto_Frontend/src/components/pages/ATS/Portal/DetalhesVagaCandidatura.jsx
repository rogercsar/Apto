import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  BookmarkPlus,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  DollarSign,
  Globe,
  Globe2,
  GraduationCap,
  MapPin,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
  Plus,
  Award,
  Star,
  ChevronRight,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import api from '@/lib/api'
import { STATUS_COLORS, STATUS_LABELS } from './constants/statusConstants'

const parseStructuredValue = (value, separators = /\n+/) => {
  if (!value) return []

  if (Array.isArray(value)) {
    return value.flatMap((item) => parseStructuredValue(item, separators)).filter(Boolean)
  }

  if (typeof value === 'object') {
    return [value]
  }

  if (typeof value !== 'string') {
    return []
  }

  const trimmedValue = value.trim()
  if (!trimmedValue) return []

  try {
    const parsed = JSON.parse(trimmedValue)
    return parseStructuredValue(parsed, separators)
  } catch {
    return trimmedValue
      .split(separators)
      .map((item) => item.trim())
      .filter(Boolean)
  }
}

const formatCurrencyRange = (min, max) => {
  const minValue = Number(min)
  const maxValue = Number(max)
  const hasMin = Number.isFinite(minValue) && minValue > 0
  const hasMax = Number.isFinite(maxValue) && maxValue > 0

  if (!hasMin && !hasMax) return 'A combinar'

  const formatValue = (value) => value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

  if (hasMin && hasMax) return `${formatValue(minValue)} - ${formatValue(maxValue)}`
  if (hasMin) return `A partir de ${formatValue(minValue)}`
  return `Ate ${formatValue(maxValue)}`
}

const formatDate = (value) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString('pt-BR')
}

const formatListItem = (item) => {
  if (!item) return ''
  if (typeof item === 'string') return item.trim()
  if (typeof item !== 'object') return String(item)

  if (item.idioma) {
    return item.nivel ? `${item.idioma} (${item.nivel})` : item.idioma
  }

  if (item.nome) return item.nome
  if (item.label) return item.label

  return Object.values(item)
    .filter((value) => typeof value === 'string' || typeof value === 'number')
    .join(' - ')
}

const normalizeVaga = (raw = {}) => {
  const cidadeEstado = [raw.cidade, raw.estado].filter(Boolean).join(' - ')
  const localizacao = raw.localizacao || raw.endereco || cidadeEstado

  // Helper para garantir que temos um array
  const ensureArray = (value) => {
    if (Array.isArray(value)) return value
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value)
        return Array.isArray(parsed) ? parsed : [value]
      } catch {
        return value ? value.split(/[,\n]+/).map(s => s.trim()).filter(Boolean) : []
      }
    }
    return value ? [value] : []
  }

  // DEBUG: Log detalhado
  console.log('🔧 normalizeVaga() sendo executada:', {
    id: raw.id,
    etapas_processo_length: (raw.etapas_processo || []).length,
    fluxo_etapas_existe: !!raw.fluxo_etapas,
    fluxo_etapas_etapas_length: raw.fluxo_etapas?.etapas?.length,
  })

  const vagaNormalizada = {
    ...raw,
    titulo: raw.titulo || raw.vaga_titulo || 'Vaga',
    empresaNome: raw.empresa_confidencial ? 'Empresa Confidencial' : (raw.empresa_nome || raw.empresa || raw.empresa_filial_nome || 'Empresa'),
    descricao: raw.descricao_completa || raw.descricao || 'Sem descricao disponivel.',
    codigo: raw.codigo || null,
    status: raw.vaga_status || raw.status || null,
    areaAtuacao: raw.area_atuacao || raw.setor || null,
    tipoVaga: raw.tipo_vaga || null,
    modalidadeTrabalho: raw.modalidade_trabalho || raw.regime_trabalho || null,
    tipoContratacao: raw.tipo_contratacao || raw.tipo_contrato || null,
    jornadaTrabalho: raw.jornada_trabalho || null,
    nivelEscolaridade: raw.nivel_escolaridade || null,
    nivelExperiencia: raw.nivel_experiencia || (raw.anos_experiencia ? `${raw.anos_experiencia} meses de experiência` : null),
    localizacao,
    enderecoCompleto: [raw.endereco, cidadeEstado, raw.pais].filter(Boolean).join(' | '),
    salarioMinimo: raw.salario_minimo ?? raw.salario_min ?? null,
    salarioMaximo: raw.salario_maximo ?? raw.salario_max ?? null,
    responsabilidadesLista: parseStructuredValue(raw.responsabilidades || raw.funcoes),
    requisitosLista: parseStructuredValue(raw.requisitos || raw.skills_requeridas || ''),
    beneficiosLista: ensureArray(raw.beneficios),
    diferenciaisLista: parseStructuredValue(raw.diferenciais || ''),
    idiomasLista: ensureArray(raw.idiomas),
    softSkillsLista: ensureArray(raw.soft_skills),
    cursosLista: ensureArray(raw.cursos_relevantes),
    tagsLista: ensureArray(raw.tags),
    etapasProcesso: (Array.isArray(raw.etapas_processo) && raw.etapas_processo.length > 0) 
      ? raw.etapas_processo 
      : (raw.fluxo_etapas?.etapas && raw.fluxo_etapas.etapas.length > 0 
        ? raw.fluxo_etapas.etapas 
        : []),
    experienciasRelevantesTexto: raw.experiencias_relevantes || null,
    justificativaAbertura: raw.justificativa_abertura || null,
    dataPublicacaoFormatada: formatDate(raw.data_publicacao),
    dataFechamentoFormatada: formatDate(raw.data_fechamento),
    totalVisualizacoes: raw.total_visualizacoes ?? null,
    salarioFormatado: formatCurrencyRange(raw.salario_minimo ?? raw.salario_min, raw.salario_maximo ?? raw.salario_max),
  }

  console.log('✅ vagaNormalizada.etapasProcesso:', {
    length: vagaNormalizada.etapasProcesso?.length,
    items: vagaNormalizada.etapasProcesso,
  })

  return vagaNormalizada
}

const normalizeCandidatura = (raw = {}) => {
  const vagaStatusKey = String(
    raw.vaga_status ||
    raw.vaga?.status ||
    ''
  ).trim().toUpperCase()

  const isVagaClosed = ['ENCERRADA', 'FECHADA', 'FINALIZADA', 'CANCELADA', 'CONCLUIDA'].includes(vagaStatusKey)
  const rawStatus = isVagaClosed ? 'ENCERRADA' : raw.status

  return {
    ...raw,
    // Garante compatibilidade caso a key passe como ENCERRADA
    statusLabel: isVagaClosed ? 'Vaga Encerrada' : (STATUS_LABELS[raw.status] || raw.status || 'Em analise'),
    statusColor: STATUS_COLORS[rawStatus] || 'bg-slate-100 text-slate-800',
    etapaAtual: raw.etapa_atual_nome || 'Triagem',
    dataInscricaoFormatada: formatDate(raw.data_inscricao),
    dataAtualizacaoFormatada: formatDate(raw.data_atualizacao),
    scoreMatchFormatado: raw.score_match && !isVagaClosed ? `${Math.round(raw.score_match)}%` : null,
  }
}

const getEtapaStatus = (etapa, etapaAtualNome) => {
  const etapaNormalizada = (etapa.titulo || '').toLowerCase().trim()
  const etapaAtualNormalizada = (etapaAtualNome || '').toLowerCase().trim()
  
  if (etapaNormalizada === etapaAtualNormalizada) {
    return 'em_andamento'
  }
  
  // Aqui você pode adicionar lógica para determinar se uma etapa foi completada
  // Por enquanto, consideraremos apenas a etapa atual
  return 'futura'
}

const InfoBlock = ({ label, value }) => {
  if (!value) return null

  return (
    <div>
      <p className="text-xs font-black uppercase text-slate-400 tracking-wider mb-2">{label}</p>
      <p className="font-bold text-slate-800">{value}</p>
    </div>
  )
}

const ListSection = ({ title, icon: Icon, items, iconColorClass = 'text-[#483434]', bulletClass = 'bg-[#483434]' }) => {
  const validItems = (items || []).map(formatListItem).filter(Boolean)
  if (!validItems.length) return null

  return (
    <Card className="border-slate-200 shadow-lg">
      <CardHeader className="border-b pb-4">
        <CardTitle className="flex items-center gap-2">
          <Icon className={`w-5 h-5 ${iconColorClass}`} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        <ul className="space-y-3">
          {validItems.map((label, index) => (
            <li key={`${title}-${index}`} className="flex gap-3">
              <span className={`w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0 ${bulletClass}`} />
              <span className="text-slate-700">{label}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function DetalhesVagaCandidatura({ candidatura, onBack }) {
  const navigate = useNavigate()
  const { id } = useParams()
  const [vaga, setVaga] = useState(candidatura ? normalizeVaga(candidatura) : null)
  const candidaturaNormalizada = candidatura ? normalizeCandidatura(candidatura) : null
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // DEBUG: Log dos dados recebidos
  console.log('🔍 DetalhesVagaCandidatura recebeu:', {
    candidatura_id: candidatura?.id,
    vaga_id: candidatura?.vaga_id,
    fluxo_etapas_id: candidatura?.fluxo_etapas_id,
    tem_fluxo_etapas: !!candidatura?.fluxo_etapas,
    fluxo_etapas: candidatura?.fluxo_etapas,
  })

  useEffect(() => {
    const loadVaga = async () => {
      try {
        setLoading(true)
        setError(null)

        // Usa os dados da candidatura como base
        if (candidatura) {
          const vagaNormalizada = normalizeVaga(candidatura)
          setVaga(vagaNormalizada)
          console.log('✅ Vaga carregada com sucesso! Campos disponíveis:')
          console.log('  - Responsabilidades:', vagaNormalizada.responsabilidadesLista?.length || 0)
          console.log('  - Requisitos:', vagaNormalizada.requisitosLista?.length || 0)
          console.log('  - Benefícios:', vagaNormalizada.beneficiosLista?.length || 0)
          console.log('  - Soft Skills:', vagaNormalizada.softSkillsLista?.length || 0)
          console.log('  - Idiomas:', vagaNormalizada.idiomasLista?.length || 0)
          console.log('  - Etapas do Processo:', vagaNormalizada.etapasProcesso?.length || 0)
          console.log('  - Dados brutos de etapas:', candidatura.etapas_processo || candidatura.fluxo_etapas)
          console.log('  - vagaNormalizada.etapasProcesso:', vagaNormalizada.etapasProcesso)
          setLoading(false)
          return
        }

        setError('A vaga nao foi encontrada')
        setLoading(false)
      } catch (err) {
        console.error('Erro ao processar vaga:', err)
        setError('A vaga nao foi encontrada')
        setLoading(false)
      }
    }

    loadVaga()
  }, [candidatura])

  const handleBack = () => {
    if (onBack) {
      onBack()
      return
    }
    navigate('/portal-candidato/candidaturas')
  }

  if (loading && !vaga) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 rounded-full border-4 border-slate-200 border-t-[#483434] animate-spin mx-auto" />
          <p className="text-slate-600 font-medium">Carregando detalhes da vaga...</p>
        </div>
      </div>
    )
  }

  if (error || !vaga) {
    return (
      <div className="w-full max-w-4xl mx-auto space-y-6">
        <Button
          variant="outline"
          size="sm"
          onClick={handleBack}
          className="gap-2 border-[#483434] text-[#483434] hover:bg-[#483434]/10 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" /> Voltar
        </Button>
        <Card className="border-red-200 bg-red-50/50">
          <CardContent className="flex items-center gap-3 py-6">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <div>
              <p className="font-bold text-red-800">Erro ao carregar vaga</p>
              <p className="text-sm text-red-700">{error || 'A vaga nao foi encontrada'}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" onClick={handleBack} className="gap-2 border-[#483434] text-[#483434] hover:bg-[#483434]/10 rounded-lg">
          <ArrowLeft className="w-4 h-4" /> Voltar
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-2 border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg">
            <Share2 className="w-4 h-4" /> Compartilhar
          </Button>
          <Button variant="outline" size="sm" className="gap-2 border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg">
            <BookmarkPlus className="w-4 h-4" /> Salvar
          </Button>
        </div>
      </div>

      <Card className="border-0 shadow-lg bg-gradient-to-br from-[#483434] to-[#3A2828] text-white">
        <CardContent className="p-8 lg:p-10 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="space-y-3 flex-1">
              <h1 className="text-4xl font-black">{vaga.titulo}</h1>
              <div className="flex flex-wrap items-center gap-4 text-white/90">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4" />
                  <span className="font-bold">{vaga.empresaNome}</span>
                </div>
                {vaga.localizacao && (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    <span>{vaga.localizacao}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 font-black text-emerald-200">
                  <DollarSign className="w-4 h-4" />
                  <span>{vaga.salarioFormatado}</span>
                </div>
              </div>
            </div>

            {candidaturaNormalizada && (
              <div className="lg:w-[340px] w-full rounded-2xl bg-white/10 border border-white/20 p-4 backdrop-blur-sm">
                <p className="text-xs font-black uppercase tracking-widest text-white/70 mb-3">Sua Candidatura</p>
                <Badge className={`w-full py-2.5 flex justify-center text-sm font-black border-0 rounded-xl ${candidaturaNormalizada.statusColor}`}>
                  {candidaturaNormalizada.statusLabel}
                </Badge>
                <div className="mt-3 space-y-2 text-sm">
                  {candidaturaNormalizada.etapaAtual && <p><span className="font-black">Etapa:</span> {candidaturaNormalizada.etapaAtual}</p>}
                  {candidaturaNormalizada.dataInscricaoFormatada && <p><span className="font-black">Inscricao:</span> {candidaturaNormalizada.dataInscricaoFormatada}</p>}
                  {candidaturaNormalizada.scoreMatchFormatado && <p><span className="font-black">Match:</span> {candidaturaNormalizada.scoreMatchFormatado}</p>}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {vaga.codigo && <Badge variant="secondary" className="bg-white/20 text-white border-white/30">Codigo: {vaga.codigo}</Badge>}
            {vaga.status && <Badge variant="secondary" className="bg-white/20 text-white border-white/30">{vaga.status}</Badge>}
            {vaga.areaAtuacao && <Badge variant="secondary" className="bg-white/20 text-white border-white/30">{vaga.areaAtuacao}</Badge>}
            {vaga.tipoVaga && <Badge variant="secondary" className="bg-white/20 text-white border-white/30">{vaga.tipoVaga}</Badge>}
            {vaga.modalidadeTrabalho && <Badge variant="secondary" className="bg-white/20 text-white border-white/30">{vaga.modalidadeTrabalho}</Badge>}
            {vaga.tipoContratacao && <Badge variant="secondary" className="bg-white/20 text-white border-white/30">{vaga.tipoContratacao}</Badge>}
          </div>
        </CardContent>
      </Card>

      {vaga.etapasProcesso && vaga.etapasProcesso.length > 0 ? (
        <Card className="border-slate-200 shadow-lg">
          <CardHeader className="border-b pb-4">
            <CardTitle className="flex items-center gap-2"><Zap className="w-5 h-5 text-[#483434]" /> Etapas do Processo</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {/* Timeline Horizontal com Setas */}
            <div className="mb-8">
              <div className="flex items-center gap-2 overflow-x-auto pb-4">
                {vaga.etapasProcesso.map((etapa, index) => {
                  const status = getEtapaStatus(etapa, candidaturaNormalizada?.etapaAtual)
                  const isAtual = status === 'em_andamento'
                  const isConcluida = index < vaga.etapasProcesso.findIndex(e => getEtapaStatus(e, candidaturaNormalizada?.etapaAtual) === 'em_andamento')
                  
                  return (
                    <div key={etapa.id || index} className="flex items-center gap-2 flex-shrink-0">
                      <div className={`relative flex flex-col items-center ${isAtual ? 'scale-110' : ''} transition-transform`}>
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-sm transition-all ${
                          isAtual 
                            ? 'bg-[#483434] text-white shadow-lg shadow-[#483434]/30' 
                            : isConcluida
                            ? 'bg-emerald-100 text-emerald-700 border-2 border-emerald-300'
                            : 'bg-slate-100 text-slate-400 border-2 border-slate-200'
                        }`}>
                          {isConcluida ? <Check className="w-5 h-5" /> : index + 1}
                        </div>
                        <p className={`text-xs font-black mt-2 text-center max-w-[80px] ${
                          isAtual ? 'text-[#483434]' : 'text-slate-400'
                        }`}>
                          {etapa.titulo || 'Etapa'}
                        </p>
                      </div>
                      
                      {index < vaga.etapasProcesso.length - 1 && (
                        <div className="flex items-center gap-1">
                          <ChevronRight className={`w-5 h-5 transition-colors ${
                            isConcluida || isAtual ? 'text-[#483434]' : 'text-slate-200'
                          }`} />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              
              {candidaturaNormalizada?.etapaAtual && (
                <div className="flex items-center gap-2 p-3 bg-[#483434]/5 border border-[#483434]/20 rounded-lg">
                  <div className="w-2 h-2 rounded-full bg-[#483434]" />
                  <p className="text-sm font-bold text-[#483434]">
                    Você está em: <span className="font-black">{candidaturaNormalizada.etapaAtual}</span>
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-slate-200 shadow-lg bg-slate-50">
          <CardHeader className="border-b pb-4">
            <CardTitle className="flex items-center gap-2"><Zap className="w-5 h-5 text-slate-400" /> Etapas do Processo</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <p className="text-slate-500 font-medium">As etapas do processo não estão disponíveis para esta vaga.</p>
              <p className="text-xs text-slate-400 mt-2">Acompanhe seu status de candidatura acima.</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary Stats Grid - informações principais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: Briefcase, label: "Modelo", value: vaga.modalidadeTrabalho, color: "text-[#483434] bg-[#483434]/5" },
          { icon: Plus, label: "Regime", value: vaga.tipoContratacao, color: "text-[#EED6C4] bg-[#EED6C4]/10" },
          { icon: ShieldCheck, label: "Setor", value: vaga.areaAtuacao, color: "text-sky-600 bg-sky-50" },
          { icon: GraduationCap, label: "Escolaridade", value: vaga.nivelEscolaridade || 'Não informada', color: "text-purple-600 bg-purple-50" },
          { icon: Clock, label: "Experiência", value: vaga.nivelExperiencia || 'Não informada', color: "text-amber-600 bg-amber-50" },
          { icon: DollarSign, label: "Salário", value: vaga.salarioFormatado, color: "text-[#483434] bg-[#483434]/5" }
        ].map((stat, i) => (
          (stat.value) && (
            <Card key={i} className="border-none shadow-sm flex items-center gap-4 p-5 hover:shadow-md transition-shadow bg-white">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${stat.color}`}>
                <stat.icon size={22} />
              </div>
              <div>
                <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest">{stat.label}</p>
                <p className="text-sm font-bold text-slate-700 capitalize leading-tight">{stat.value}</p>
              </div>
            </Card>
          )
        ))}
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="border-b pb-4">
          <CardTitle>Sobre a Oportunidade</CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-4">
          <div className="text-slate-700 leading-relaxed whitespace-pre-line">{vaga.descricao}</div>
          {vaga.experienciasRelevantesTexto && (
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
              <p className="text-xs font-black uppercase text-slate-400 tracking-wider mb-2">Experiencia relevante</p>
              <p className="text-slate-700">{vaga.experienciasRelevantesTexto}</p>
            </div>
          )}
          {vaga.justificativaAbertura && (
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
              <p className="text-xs font-black uppercase text-slate-400 tracking-wider mb-2">Justificativa de abertura</p>
              <p className="text-slate-700">{vaga.justificativaAbertura}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <ListSection title="Responsabilidades" icon={Briefcase} items={vaga.responsabilidadesLista} />

      {vaga.requisitosLista.length > 0 && (
        <Card className="border-slate-200 shadow-lg">
          <CardHeader className="border-b pb-4">
            <CardTitle className="flex items-center gap-2"><Award className="w-5 h-5 text-[#483434]" /> O que buscamos?</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <ul className="space-y-2">
              {vaga.requisitosLista.map((item, index) => (
                <li key={`requisito-${index}`} className="text-slate-600 leading-relaxed">
                  <span className="font-medium">• {formatListItem(item)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {vaga.beneficiosLista.length > 0 && (
        <Card className="border-slate-200 shadow-lg">
          <CardHeader className="border-b pb-4">
            <CardTitle className="flex items-center gap-2"><Star className="w-5 h-5 text-[#483434]" /> Nossos Benefícios</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <ul className="space-y-2">
              {vaga.beneficiosLista.map((item, index) => (
                <li key={`beneficio-${index}`} className="text-slate-600 leading-relaxed">
                  <span className="font-medium">• {formatListItem(item)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {(vaga.tagsLista.length > 0 || vaga.softSkillsLista.length > 0 || vaga.idiomasLista.length > 0) && (
        <Card className="border-slate-200 shadow-lg p-8 bg-white overflow-hidden">
          <div className="space-y-10">
            {vaga.tagsLista.length > 0 && (
              <div>
                <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-3">
                  Competências Técnicas
                  <div className="h-[1px] flex-1 bg-slate-100" />
                </h3>
                <div className="flex flex-wrap gap-2">
                  {vaga.tagsLista.map((tag, index) => (
                    <Badge key={`tag-${index}`} variant="secondary" className="bg-slate-100/80 hover:bg-slate-200 text-slate-600 border-none font-bold px-4 py-2 rounded-xl">
                      {formatListItem(tag)}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {vaga.softSkillsLista.length > 0 && (
              <div>
                <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-3">
                  Habilidades Comportamentais
                  <div className="h-[1px] flex-1 bg-slate-100" />
                </h3>
                <div className="flex flex-wrap gap-3">
                  {vaga.softSkillsLista.map((skill, index) => (
                    <div key={`skill-${index}`} className="flex items-center gap-2 bg-[#483434]/5 text-[#483434] px-5 py-2.5 rounded-2xl text-sm font-bold border border-[#483434]/10 transition-colors hover:bg-[#483434]/10">
                      <CheckCircle2 size={16} /> {formatListItem(skill)}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {vaga.idiomasLista.length > 0 && (
              <div>
                <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-3">
                  Idiomas Exigidos
                  <div className="h-[1px] flex-1 bg-slate-100" />
                </h3>
                <div className="flex flex-wrap gap-3">
                  {vaga.idiomasLista.map((idioma, index) => (
                    <div key={`idioma-${index}`} className="flex items-center gap-3 bg-sky-50 text-sky-700 px-5 py-2.5 rounded-2xl text-sm font-bold border border-sky-100 transition-colors hover:bg-sky-100">
                      <Globe2 size={16} />
                      <span>{(() => {
                        if (typeof idioma === 'string') {
                          return idioma;
                        }
                        if (idioma.idioma) {
                          return idioma.idioma;
                        }
                        return formatListItem(idioma);
                      })()}</span>
                      {(() => {
                        const nivel = typeof idioma === 'object' && idioma.nivel ? idioma.nivel : null;
                        return nivel && (
                          <Badge variant="outline" className="bg-white/50 border-sky-200 text-sky-600 text-[10px] font-black uppercase">
                            {nivel}
                          </Badge>
                        );
                      })()}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      <ListSection title="Diferenciais" icon={Sparkles} items={vaga.diferenciaisLista} bulletClass="bg-[#EED6C4]" iconColorClass="text-[#EED6C4]" />
      <ListSection title="Cursos Relevantes" icon={GraduationCap} items={vaga.cursosLista} />

      {/* <div className="pt-2">
        <Button className="w-full bg-[#483434] hover:bg-[#3A2828] text-white rounded-xl h-11 font-bold" onClick={handleBack}>
          Ver Status da Candidatura
        </Button>
      </div> */}
    </div>
  )
}

export default DetalhesVagaCandidatura