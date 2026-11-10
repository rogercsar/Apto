import React, { useEffect, useState, useMemo } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Checkbox } from '@/components/ui/checkbox'
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Calendar,
  Clock,
  DollarSign,
  Edit,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Phone,
  Plus,
  StickyNote,
  Trash2,
  User,
  History,
  GraduationCap,
  Building2,
  CheckCircle2,
  AlertCircle,
  Scale,
  Printer,
  Share2,
  FileCheck,
  Eye,
  Download,
  Users,
  BookOpen,
  Fingerprint,
  Activity,
  ClipboardCheck,
  BarChart3,
} from 'lucide-react'
import api from '@/lib/api'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { formatarDataBR, toDateInputValue as toDateInput, calculateAge } from '@/utils/dateUtils'

const STATUS_LABELS = {
  INSCRITO: 'Inscrito',
  TRIAGEM: 'Triagem',
  ENTREVISTA_RH: 'Entrevista RH',
  ENTREVISTA_GESTOR: 'Entrevista Gestor',
  ENTREVISTA: 'Entrevista',
  TESTE_TECNICO: 'Teste Tecnico',
  DINAMICA_GRUPO: 'Dinamica',
  ENTREVISTA_FINAL: 'Ent. Final',
  PROPOSTA: 'Proposta',
  APROVADO: 'Aprovado',
  REPROVADO: 'Reprovado',
  CONTRATADO: 'Contratado',
  CANCELADO: 'Cancelado',
  EM_ANALISE: 'Em Analise',
  ADMISSAO: 'Admissao',
  ACEITOU_PROPOSTA: 'Aceitou Proposta',
  RECUSOU_PROPOSTA: 'Recusou Proposta',
}

const STATUS_COLORS = {
  INSCRITO: 'bg-blue-100 text-blue-800',
  TRIAGEM: 'bg-indigo-100 text-indigo-800',
  APROVADO: 'bg-green-100 text-green-800',
  REPROVADO: 'bg-red-100 text-red-800',
  CONTRATADO: 'bg-emerald-100 text-emerald-800',
  EM_ANALISE: 'bg-yellow-100 text-yellow-800',
  ACEITOU_PROPOSTA: 'bg-emerald-500 text-white',
  RECUSOU_PROPOSTA: 'bg-rose-500 text-white',
}

const EMPTY_FORM = {
  empresa_id: '',
  nome: '',
  email: '',
  email_secundario: '',
  telefone: '',
  data_nascimento: '',
  cpf: '',
  documentos_pessoais: '',
  estado_civil: '',
  nacionalidade: '',
  endereco: '',
  numero: '',
  cidade: '',
  estado: '',
  cep: '',
  linkedin: '',
  portfolio: '',
  github: '',
  curriculo_url: '',
  foto_url: '',
  anos_experiencia: '',
  pretensao_salarial: '',
  disponibilidade_inicio: '',
  modalidade_trabalho: '',
  tipo_contratacao: '',
  disponibilidade_viagem: false,
  origem_candidato: '',
  consentimento_lgpd: false,
  data_consentimento: '',
  banco_talentos: false,
  observacoes: '',
  respostas_roteiro: '',
  possui_deficiencia: false,
  sexo: '',
  raca_cor: '',
  orientacao_sexual: '',
  identidade_genero: '',
  nivel_escolaridade: '',
  vaga_id: '',
  cnh: '',
}

// Mappers para opções de select
const mappers = {
  estadoCivil: {
    solteiro: 'Solteiro(a)',
    casado: 'Casado(a)',
    divorciado: 'Divorciado(a)',
    viuvo: 'Viúvo(a)',
    uniao_estavel: 'União Estável',
  },
  nacionalidade: {
    brasileira: 'Brasileira',
    estrangeira: 'Estrangeira',
  },
  nivelEscolaridade: {
    'Ensino Fundamental': 'Ensino Fundamental',
    'Ensino Médio': 'Ensino Médio',
    'Técnico': 'Técnico',
    'Tecnólogo': 'Tecnólogo',
    'Graduação': 'Graduação',
    'Pós-Graduação': 'Pós-Graduação',
    'Mestrado': 'Mestrado',
    'Doutorado': 'Doutorado',
    'Curso Livre': 'Curso Livre',
  },
  modalidadeTrabalho: {
    presencial: 'Presencial',
    remoto: 'Remoto',
    hibrido: 'Híbrido',
  },
  tipoContratacao: {
    clt: 'CLT',
    pj: 'PJ',
    temporario: 'Temporário',
    autonomo: 'Autônomo',
    estagio: 'Estágio',
  },
  sexo: {
    M: 'Masculino',
    F: 'Feminino',
    O: 'Prefiro não informar',
  },
  racaCor: {
    BRANCA: 'Branca',
    PRETA: 'Preta',
    PARDA: 'Parda',
    AMARELA: 'Amarela',
    INDIGENA: 'Indígena',
    OUTRA: 'Outra / Não declarado',
  },
  orientacaoSexual: {
    HETERO: 'Heterossexual',
    HOMO: 'Homossexual',
    BI: 'Bissexual',
    OUTRO: 'Outro',
  },
  identidadeGenero: {
    CIS: 'Cisgênero',
    TRANS: 'Transgênero',
    NAO_BINARIO: 'Não-binário',
    OUTRO: 'Outro',
  },
}

function getSelectLabel(mapper, value) {
  return mapper[value] || value || '-'
}

function normalizePayload(form) {
  const payload = { ...form }

  if (payload.empresa_id !== '') {
    payload.empresa_id = parseInt(payload.empresa_id, 10)
  } else {
    delete payload.empresa_id
  }

  if (payload.pretensao_salarial !== '') {
    payload.pretensao_salarial = Number(payload.pretensao_salarial)
  }

  if (payload.anos_experiencia !== '') {
    payload.anos_experiencia = parseInt(payload.anos_experiencia, 10)
  }

  if (payload.vaga_id !== '') {
    payload.vaga_id = parseInt(payload.vaga_id, 10)
  } else {
    delete payload.vaga_id
  }

  if (!payload.data_consentimento) {
    delete payload.data_consentimento
  }

  if (payload.data_nascimento) {
    payload.data_nascimento = toDateInput(payload.data_nascimento)
  }

  return payload
}

function toArray(value) {
  if (Array.isArray(value)) return value
  if (value && typeof value === 'object') return [value]
  if (typeof value === 'string') {
    const text = value.trim()
    if (!text) return []
    try {
      const parsed = JSON.parse(text)
      if (Array.isArray(parsed)) return parsed
      if (parsed && typeof parsed === 'object') return [parsed]
      return []
    } catch {
      return []
    }
  }
  return []
}

const NIVEIS_ESCOLARIDADE_DETALHES = [
  { value: 'fundamental', label: 'Ensino Fundamental' },
  { value: 'medio', label: 'Ensino Médio' },
  { value: 'tecnico', label: 'Ensino Técnico' },
  { value: 'superior', label: 'Ensino Superior' },
  { value: 'especializado', label: 'Especializado' },
  { value: 'mestrado', label: 'Mestrado' },
  { value: 'doutorado', label: 'Doutorado' },
]

const mapNivelBackendToValue = (nivelBackend) => {
  if (!nivelBackend) return ''
  const mapping = {
    'ENSINO_FUNDAMENTAL': 'fundamental',
    'ENSINO_MEDIO': 'medio',
    'ENSINO_TECNICO': 'tecnico',
    'ENSINO_SUPERIOR': 'superior',
    'ESPECIALIZADO': 'especializado',
    'MESTRADO': 'mestrado',
    'DOUTORADO': 'doutorado',
  }
  return mapping[nivelBackend] || nivelBackend
}

const normalizeEscolaridades = (data) => {
  const arr = toArray(data)
  return arr.map(item => {
    if (typeof item === 'string') {
      return {
        instituicao: '',
        nivel: mapNivelBackendToValue(item),
        curso: '',
        data_inicio: '',
        data_conclusao: '',
        cursando: false
      }
    }
    return {
      instituicao: item.instituicao || '',
      nivel: mapNivelBackendToValue(item.nivel) || item.nivel || '',
      curso: item.curso || '',
      data_inicio: item.data_inicio || '',
      data_conclusao: item.data_conclusao || item.data_fim || '',
      cursando: item.cursando || false
    }
  })
}

const getNivelLabel = (nivel) => {
  const found = NIVEIS_ESCOLARIDADE_DETALHES.find(n => n.value === nivel)
  if (found) return found.label
  const mapping = {
    'ENSINO_FUNDAMENTAL': 'Ensino Fundamental',
    'ENSINO_MEDIO': 'Ensino Médio',
    'ENSINO_TECNICO': 'Ensino Técnico',
    'ENSINO_SUPERIOR': 'Ensino Superior',
    'ESPECIALIZADO': 'Especializado',
    'MESTRADO': 'Mestrado',
    'DOUTORADO': 'Doutorado',
    'fundamental': 'Ensino Fundamental',
    'medio': 'Ensino Médio',
    'tecnico': 'Ensino Técnico',
    'superior': 'Ensino Superior',
    'especializado': 'Especializado',
    'mestrado': 'Mestrado',
    'doutorado': 'Doutorado',
  }
  return mapping[nivel] || nivel || 'N/I'
}

function getStatusValue(status) {
  if (typeof status === 'string' && status.includes('.')) {
    return status.split('.').pop()
  }
  return status
}


export default function CandidatoDetalhes() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') || 'perfil'

  const handleTabChange = (value) => {
    const newParams = new URLSearchParams(searchParams)
    newParams.set('tab', value)
    setSearchParams(newParams)
  }
  const isNovo = id === 'novo' || !id
  const { hasPermission } = useAuth()
  const { empresaSelecionada } = useEmpresa()

  const canCreateCandidato = hasPermission('candidatos.criar') || hasPermission('candidatos.editar')
  const canEditCandidato = hasPermission('candidatos.editar')
  const canManageAnotacoes = hasPermission('candidatos.editar')
  const canMoverEtapa = hasPermission('candidatos.editar')
  const canSalvarCandidato = isNovo ? canCreateCandidato : canEditCandidato

  const [loading, setLoading] = useState(!isNovo)
  const [saving, setSaving] = useState(false)
  const [editando, setEditando] = useState(isNovo)

  const [candidato, setCandidato] = useState(null)
  const [formEdit, setFormEdit] = useState(EMPTY_FORM)

  const [anotacoes, setAnotacoes] = useState([])
  const [historico, setHistorico] = useState([])
  const [novaAnotacao, setNovaAnotacao] = useState('')
  const [savingAnotacao, setSavingAnotacao] = useState(false)

  const [moverDialogOpen, setMoverDialogOpen] = useState(false)
  const [etapaDestino, setEtapaDestino] = useState('')
  const [resultadoEtapa, setResultadoEtapa] = useState('APROVADO')
  const [observacaoMover, setObservacaoMover] = useState('')
  
  // Estados para Processos Jurídicos
  const [processos, setProcessos] = useState([])
  const [loadingProcessos, setLoadingProcessos] = useState(false)
  const [processoDialogOpen, setProcessoDialogOpen] = useState(false)
  const [processoDetalhesOpen, setProcessoDetalhesOpen] = useState(false)
  const [processoEditando, setProcessoEditando] = useState(null)
  const [processoVisualizando, setProcessoVisualizando] = useState(null)
  const [formProcesso, setFormProcesso] = useState({
    titulo: '',
    numero: '',
    tipo: '',
    status: 'Ativo',
    descricao: '',
    termo_buscado: '',
    polo: '',
    primario: false,
    processo_originario: '',
    tipo_relacao: '',
    url_processo: '',
    numero_antigo: '',
    instancia: '',
    tribunal: '',
    segmento: '',
    uf: '',
    unidade_origem: '',
    orgao_julgador: '',
    juiz_relator: '',
    assuntos: '',
    ramo_direito: '',
    classe_processual: '',
    data_distribuicao: '',
    valor_causa: '',
    data_arquivamento: '',
    data_transito_julgado: '',
    processo_digital: true,
    justica_gratuita: false,
    tutela_antecipada: false,
    partes_ativas: '',
    partes_passivas: '',
    outras_partes: '',
    advogados_ativos: '',
    advogados_passivos: '',
    outros_advogados: '',
    julgamentos: '',
    movimentacao_1: '',
    movimentacao_2: '',
    movimentacao_3: '',
    data_abertura: '',
    documento_url: ''
  })

  const [experiencias, setExperiencias] = useState([])
  const [escolaridade, setEscolaridade] = useState([])
  const [novaExperiencia, setNovaExperiencia] = useState({ empresa: '', cargo: '', data_inicio: '', data_fim: '', atual: false, descricao: '' })
  const [novaEscolaridade, setNovaEscolaridade] = useState({ instituicao: '', curso: '', nivel: '', data_inicio: '', data_conclusao: '', cursando: false })
  const [editandoExperienciaIdx, setEditandoExperienciaIdx] = useState(null)
  const [editandoEscolaridadeIdx, setEditandoEscolaridadeIdx] = useState(null)

  // Verifica se o teste comportamental está realmente preenchido e concluído
  const hasTesteConcluido = useMemo(() => {
    if (!candidato?.teste_comportamental) return false
    try {
      const data = typeof candidato.teste_comportamental === 'string'
        ? JSON.parse(candidato.teste_comportamental)
        : candidato.teste_comportamental
      // Um teste DISC completo deve ter as duas partes preenchidas (não vazias)
      return !!(data && data.parte1 && data.parte1.length > 0 && data.parte2 && data.parte2.length > 0)
    } catch (e) {
      return false
    }
  }, [candidato?.teste_comportamental])

  const experienciasList = toArray(candidato?.experiencias)
  const escolaridadeList = toArray(candidato?.escolaridade)

  useEffect(() => {
    if (!isNovo) {
      loadCandidato()
    } else {
      setCandidato(null)
      setFormEdit(EMPTY_FORM)
      setEditando(true)
      setLoading(false)
      setExperiencias([])
      setEscolaridade([])
      setAnotacoes([])
      setHistorico([])
    }
  }, [id, isNovo])

  useEffect(() => {
    // Sincroniza experiências e escolaridades quando candidato muda
    if (candidato) {
      setExperiencias(toArray(candidato.experiencias))
      setEscolaridade(normalizeEscolaridades(candidato.escolaridade))
    }
  }, [candidato])

  const loadCandidato = async () => {
    try {
      setLoading(true)
      const query = { empresa_id: empresaSelecionada?.id }
      const [candData, anotData, histData, procData] = await Promise.all([
        api.getCandidato(id, query),
        api.getAnotacoesCandidato(id, query).catch(() => ({ anotacoes: [] })),
        api.getHistoricoCandidato(id, query).catch(() => ({ historico: [] })),
        api.getProcessosJuridicos(id, query).catch(() => ([])),
      ])

      setCandidato(candData)
      setFormEdit({
        ...EMPTY_FORM,
        ...candData,
        data_nascimento: toDateInput(candData?.data_nascimento),
        data_consentimento: toDateInput(candData?.data_consentimento),
      })
      setAnotacoes(Array.isArray(anotData) ? anotData : anotData?.anotacoes || [])
      setHistorico(Array.isArray(histData) ? histData : histData?.historico || [])
      setProcessos(procData || [])
    } catch (err) {
      console.error('Erro ao carregar candidato:', err)
      setCandidato(null)
    } finally {
      setLoading(false)
    }
  }

  const iniciarEdicao = () => {
    if (!canEditCandidato) {
      toast.warning('Sem permissão para editar candidatos.')
      return
    }
    if (!candidato) return
    setFormEdit({
      ...EMPTY_FORM,
      ...candidato,
      data_nascimento: toDateInput(candidato.data_nascimento),
      data_consentimento: toDateInput(candidato.data_consentimento),
    })
    setEditando(true)
  }

  const salvarEdicao = async () => {
    if (!canSalvarCandidato) {
      toast.warning('Sem permissão para salvar alterações de candidato.')
      return
    }

    if (!formEdit.nome || !formEdit.email || !formEdit.telefone || !formEdit.data_nascimento || !formEdit.cpf) {
      toast.warning('Preencha os campos obrigatórios: nome, email, celular, data de nascimento e CPF.')
      return
    }

    try {
      setSaving(true)
      const payload = normalizePayload(formEdit)
      if (!payload.empresa_id && empresaSelecionada?.id) {
        payload.empresa_id = empresaSelecionada.id
      }
      // Adiciona experiências e escolaridades ao payload
      if (experiencias.length > 0) {
        payload.experiencias = JSON.stringify(experiencias)
      }
      if (escolaridade.length > 0) {
        payload.escolaridade = JSON.stringify(escolaridade)
      }

      if (isNovo) {
        const resp = await api.createCandidato(payload)
        const novoId = resp?.candidato?.id
        toast.success('Candidato cadastrado com sucesso!')
        if (novoId) {
          navigate(`/ats/candidatos/${novoId}`)
        } else {
          navigate('/ats/candidatos')
        }
        return
      }

      await api.updateCandidato(id, payload)
      toast.success('Candidato atualizado com sucesso!')
      setEditando(false)
      await loadCandidato()
    } catch (err) {
      console.error('Erro ao salvar candidato:', err)
      if (err?.status === 401 && String(err?.message || '').toLowerCase().includes('empresa')) {
        toast.error('Seu usuário está sem empresa vinculada para ATS. Se for SUPERADMIN, informe o campo Empresa ID e tente novamente.')
        return
      }
      const msg = err?.data?.erro || err?.message || 'Erro desconhecido ao salvar candidato.'
      toast.error(`Erro ao salvar candidato: ${msg}`)
    } finally {
      setSaving(false)
    }
  }

  const criarAnotacao = async () => {
    if (!canManageAnotacoes) {
      alert('Sem permissão para gerenciar anotações.')
      return
    }

    if (!novaAnotacao.trim() || !candidato?.id) return
    try {
      setSavingAnotacao(true)
      await api.createAnotacaoCandidato(candidato.id, { conteudo: novaAnotacao.trim() })
      setNovaAnotacao('')
      const data = await api.getAnotacoesCandidato(candidato.id)
      setAnotacoes(Array.isArray(data) ? data : data?.anotacoes || [])
      toast.success('Anotação adicionada com sucesso!')
    } catch (err) {
      console.error('Erro ao criar anotacao:', err)
      toast.error(`Erro ao criar anotação: ${err.message}`)
    } finally {
      setSavingAnotacao(false)
    }
  }

  const editarAnotacao = async (anotacao) => {
    if (!canManageAnotacoes) {
      toast.warning('Sem permissão para gerenciar anotações.')
      return
    }

    const textoAtual = anotacao?.conteudo || ''
    const novoTexto = window.prompt('Editar anotação:', textoAtual)
    if (novoTexto === null) return

    try {
      await api.updateAnotacaoCandidato(candidato.id, anotacao.id, { conteudo: novoTexto })
      const data = await api.getAnotacoesCandidato(candidato.id)
      setAnotacoes(Array.isArray(data) ? data : data?.anotacoes || [])
      toast.success('Anotação atualizada!')
    } catch (err) {
      console.error('Erro ao editar anotacao:', err)
      toast.error(`Erro ao editar anotação: ${err.message}`)
    }
  }

  const deletarAnotacao = async (anotacaoId) => {
    if (!canManageAnotacoes) {
      toast.warning('Sem permissão para gerenciar anotações.')
      return
    }

    if (!window.confirm('Excluir esta anotação?')) return
    try {
      await api.deleteAnotacaoCandidato(candidato.id, anotacaoId)
      const data = await api.getAnotacoesCandidato(candidato.id)
      setAnotacoes(Array.isArray(data) ? data : data?.anotacoes || [])
      toast.success('Anotação excluída.')
    } catch (err) {
      console.error('Erro ao excluir anotacao:', err)
      toast.error(`Erro ao excluir anotação: ${err.message}`)
    }
  }

  const adicionarExperiencia = () => {
    if (!novaExperiencia.empresa || !novaExperiencia.cargo) {
      toast.warning('Preencha Empresa e Cargo')
      return
    }
    if (editandoExperienciaIdx !== null) {
      const novaLista = [...experiencias]
      novaLista[editandoExperienciaIdx] = novaExperiencia
      setExperiencias(novaLista)
      setEditandoExperienciaIdx(null)
    } else {
      setExperiencias([...experiencias, novaExperiencia])
    }
    setNovaExperiencia({ empresa: '', cargo: '', data_inicio: '', data_fim: '', atual: false, descricao: '' })
  }

  const editarExperiencia = (idx) => {
    setNovaExperiencia(experiencias[idx])
    setEditandoExperienciaIdx(idx)
  }

  const deletarExperiencia = (idx) => {
    setExperiencias(experiencias.filter((_, i) => i !== idx))
    if (editandoExperienciaIdx === idx) {
      setEditandoExperienciaIdx(null)
      setNovaExperiencia({ empresa: '', cargo: '', data_inicio: '', data_fim: '', atual: false, descricao: '' })
    }
  }

  const adicionarEscolaridade = () => {
    if (!novaEscolaridade.instituicao || !novaEscolaridade.curso) {
      toast.warning('Preencha Instituição e Curso')
      return
    }
    const itemToAdd = {
      ...novaEscolaridade,
      data_conclusao: novaEscolaridade.cursando ? '' : novaEscolaridade.data_conclusao
    }
    if (editandoEscolaridadeIdx !== null) {
      const novaLista = [...escolaridade]
      novaLista[editandoEscolaridadeIdx] = itemToAdd
      setEscolaridade(novaLista)
      setEditandoEscolaridadeIdx(null)
    } else {
      setEscolaridade([...escolaridade, itemToAdd])
    }
    setNovaEscolaridade({ instituicao: '', curso: '', nivel: '', data_inicio: '', data_conclusao: '', cursando: false })
  }

  const editarEscolaridade = (idx) => {
    const item = escolaridade[idx]
    setNovaEscolaridade({
      instituicao: item.instituicao || '',
      curso: item.curso || '',
      nivel: item.nivel || '',
      data_inicio: item.data_inicio || '',
      data_conclusao: item.data_conclusao || '',
      cursando: item.cursando || false
    })
    setEditandoEscolaridadeIdx(idx)
  }

  const deletarEscolaridade = (idx) => {
    setEscolaridade(escolaridade.filter((_, i) => i !== idx))
    if (editandoEscolaridadeIdx === idx) {
      setEditandoEscolaridadeIdx(null)
      setNovaEscolaridade({ instituicao: '', curso: '', nivel: '', data_inicio: '', data_conclusao: '', cursando: false })
    }
  }

  const moverEtapa = async () => {

    if (!etapaDestino.trim() || !candidato?.id) {
      toast.warning('Informe a etapa de destino.')
      return
    }

    try {
      await api.moverCandidatoEtapa(candidato.id, {
        etapa_destino: etapaDestino.trim(),
        resultado: resultadoEtapa,
        observacao: observacaoMover,
      })
      toast.success('Candidato movido com sucesso!')
      setMoverDialogOpen(false)
      setEtapaDestino('')
      setObservacaoMover('')
      await loadCandidato()
    } catch (err) {
      console.error('Erro ao mover candidato:', err)
      toast.error(`Erro ao mover candidato: ${err.message}`)
    }
  }

  // Funções para Processos Jurídicos
  const loadProcessos = async () => {
    if (isNovo || !id) return
    try {
      setLoadingProcessos(true)
      const data = await api.getProcessosJuridicos(id)
      setProcessos(data || [])
    } catch (err) {
      console.error('Erro ao carregar processos:', err)
    } finally {
      setLoadingProcessos(false)
    }
  }

  const salvarProcesso = async () => {
    if (!formProcesso.titulo) {
      toast.warning('O título é obrigatório')
      return
    }
    try {
      if (processoEditando) {
        await api.updateProcessoJuridico(id, processoEditando.id, formProcesso)
        toast.success('Processo jurídico atualizado!')
      } else {
        await api.createProcessoJuridico(id, formProcesso)
        toast.success('Processo jurídico cadastrado!')
      }
      setProcessoDialogOpen(false)
      loadProcessos()
    } catch (err) {
      toast.error(`Erro ao salvar processo: ${err.message}`)
    }
  }

  const abrirNovoProcesso = () => {
    setProcessoEditando(null)
    setFormProcesso({
      titulo: '',
      numero: '',
      tipo: '',
      status: 'Ativo',
      descricao: '',
      termo_buscado: '',
      polo: '',
      primario: false,
      processo_originario: '',
      tipo_relacao: '',
      url_processo: '',
      numero_antigo: '',
      instancia: '',
      tribunal: '',
      segmento: '',
      uf: '',
      unidade_origem: '',
      orgao_julgador: '',
      juiz_relator: '',
      assuntos: '',
      ramo_direito: '',
      classe_processual: '',
      data_distribuicao: '',
      valor_causa: '',
      data_arquivamento: '',
      data_transito_julgado: '',
      processo_digital: true,
      justica_gratuita: false,
      tutela_antecipada: false,
      partes_ativas: '',
      partes_passivas: '',
      outras_partes: '',
      advogados_ativos: '',
      advogados_passivos: '',
      outros_advogados: '',
      julgamentos: '',
      movimentacao_1: '',
      movimentacao_2: '',
      movimentacao_3: '',
      data_abertura: new Date().toISOString().split('T')[0],
      documento_url: ''
    })
    setProcessoDialogOpen(true)
  }

  const abrirEditarProcesso = (p) => {
    setProcessoEditando(p)
    const normalizedStatus = (p.status || '').toUpperCase();
    const statusValue = normalizedStatus.includes('ATIVO') ? 'ATIVO' : 
                        normalizedStatus.includes('ENCERRADO') ? 'ENCERRADO' : 
                        normalizedStatus.includes('SUSPENSO') ? 'SUSPENSO' : 
                        normalizedStatus.includes('ARQUIVADO') ? 'ARQUIVADO' : p.status;

    setFormProcesso({
      ...p,
      status: statusValue || 'ATIVO',
      polo: (p.polo || '').toUpperCase().includes('PASSIVO') ? 'PASSIVO' : 
            (p.polo || '').toUpperCase().includes('ATIVO') ? 'ATIVO' : (p.polo || ''),
      data_distribuicao: p.data_distribuicao ? p.data_distribuicao.split('T')[0] : '',
      data_arquivamento: p.data_arquivamento ? p.data_arquivamento.split('T')[0] : '',
      data_transito_julgado: p.data_transito_julgado ? p.data_transito_julgado.split('T')[0] : '',
      data_abertura: p.data_abertura ? p.data_abertura.split('T')[0] : ''
    })
    setProcessoDialogOpen(true)
  }

  const handleImportarExcel = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    try {
      setLoadingProcessos(true)
      const res = await api.importarProcessosJuridicos(id, file)
      toast.success(res.mensagem || 'Importação concluída com sucesso!')
      loadProcessos()
    } catch (err) {
      console.error('Erro na importação:', err)
      toast.error(`Erro ao importar processos: ${err.message}`)
    } finally {
      setLoadingProcessos(false)
      // Limpa o input
      e.target.value = ''
    }
  }

  const deletarProcesso = async (processoId) => {
    if (!window.confirm('Excluir este processo jurídico?')) return
    try {
      await api.deleteProcessoJuridico(id, processoId)
      toast.success('Processo jurídico excluído.')
      loadProcessos()
    } catch (err) {
      toast.error(`Erro ao excluir processo: ${err.message}`)
    }
  }

  const abrirVisualizarProcesso = (p) => {
    setProcessoVisualizando(p)
    setProcessoDetalhesOpen(true)
  }

  const imprimirProcesso = (p) => {
    const printWindow = window.open('', '_blank')
    const dataFormatada = (d) => formatarDataBR(d);
    const valorFormatado = (v) => v ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v) : '-';

    printWindow.document.write(`
      <html>
        <head>
          <title>Relatório de Processo Jurídico - ${p.numero || 'Sem Número'}</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.5; color: #333; padding: 40px; max-width: 900px; margin: auto; }
            .header { text-align: center; border-bottom: 2px solid #483434; padding-bottom: 20px; margin-bottom: 30px; }
            .header h1 { color: #483434; margin: 0; font-size: 24px; }
            .section { margin-bottom: 25px; }
            .section-title { background: #f4f4f4; padding: 8px 12px; font-weight: bold; font-size: 14px; text-transform: uppercase; border-left: 4px solid #483434; margin-bottom: 15px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
            .item { margin-bottom: 10px; }
            .label { font-size: 11px; color: #777; text-transform: uppercase; font-weight: bold; display: block; }
            .value { font-size: 14px; font-weight: 500; }
            .full-width { grid-column: span 2; }
            .footer { margin-top: 50px; font-size: 10px; color: #999; text-align: center; border-top: 1px solid #eee; padding-top: 10px; }
            @media print {
              body { padding: 20px; }
              button { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Relatório de Processo Jurídico</h1>
            <p><strong>Candidato:</strong> ${candidato?.nome} | <strong>CPF:</strong> ${candidato?.cpf || '-'}</p>
          </div>

          <div class="section">
            <div class="section-title">Dados de Identificação</div>
            <div class="grid">
              <div class="item">
                <span class="label">Número do Processo</span>
                <span class="value">${p.numero || '-'}</span>
              </div>
              <div class="item">
                <span class="label">Número Antigo</span>
                <span class="value">${p.numero_antigo || '-'}</span>
              </div>
              <div class="item full-width">
                <span class="label">Título</span>
                <span class="value">${p.titulo || '-'}</span>
              </div>
              <div class="item">
                <span class="label">Status</span>
                <span class="value">${p.status || '-'}</span>
              </div>
              <div class="item">
                <span class="label">Tipo / Natureza</span>
                <span class="value">${p.tipo || '-'}</span>
              </div>
              <div class="item">
                <span class="label">Polo</span>
                <span class="value">${p.polo || '-'}</span>
              </div>
              <div class="item">
                <span class="label">Instância</span>
                <span class="value">${p.instancia || '-'}</span>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Órgão e Localização</div>
            <div class="grid">
              <div class="item">
                <span class="label">Tribunal</span>
                <span class="value">${p.tribunal || '-'}</span>
              </div>
              <div class="item">
                <span class="label">UF</span>
                <span class="value">${p.uf || '-'}</span>
              </div>
              <div class="item">
                <span class="label">Órgão Julgador</span>
                <span class="value">${p.orgao_julgador || '-'}</span>
              </div>
              <div class="item">
                <span class="label">Juiz / Relator</span>
                <span class="value">${p.juiz_relator || '-'}</span>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Assunto e Classe</div>
            <div class="grid">
              <div class="item full-width">
                <span class="label">Assuntos</span>
                <span class="value">${p.assuntos || '-'}</span>
              </div>
              <div class="item">
                <span class="label">Classe Processual</span>
                <span class="value">${p.classe_processual || '-'}</span>
              </div>
              <div class="item">
                <span class="label">Ramo do Direito</span>
                <span class="value">${p.ramo_direito || '-'}</span>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Datas e Valores</div>
            <div class="grid">
              <div class="item">
                <span class="label">Data de Distribuição</span>
                <span class="value">${dataFormatada(p.data_distribuicao)}</span>
              </div>
              <div class="item">
                <span class="label">Valor da Causa</span>
                <span class="value">${valorFormatado(p.valor_causa)}</span>
              </div>
              <div class="item">
                <span class="label">Data de Arquivamento</span>
                <span class="value">${dataFormatada(p.data_arquivamento)}</span>
              </div>
              <div class="item">
                <span class="label">Trânsito em Julgado</span>
                <span class="value">${dataFormatada(p.data_transito_julgado)}</span>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Partes e Advogados</div>
            <div class="item">
              <span class="label">Partes Ativas</span>
              <span class="value">${p.partes_ativas || '-'}</span>
            </div>
            <div class="item">
              <span class="label">Partes Passivas</span>
              <span class="value">${p.partes_passivas || '-'}</span>
            </div>
            <div class="item">
              <span class="label">Advogados Ativos</span>
              <span class="value">${p.advogados_ativos || '-'}</span>
            </div>
            <div class="item">
              <span class="label">Advogados Passivos</span>
              <span class="value">${p.advogados_passivos || '-'}</span>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Movimentações e Descrição</div>
            <div class="item">
              <span class="label">Julgamentos</span>
              <span class="value">${p.julgamentos || '-'}</span>
            </div>
            <div class="item">
              <span class="label">Movimentações</span>
              <div style="font-size: 13px; color: #555; margin-top: 5px;">
                ${p.movimentacao_1 ? `<p>• ${p.movimentacao_1}</p>` : ''}
                ${p.movimentacao_2 ? `<p>• ${p.movimentacao_2}</p>` : ''}
                ${p.movimentacao_3 ? `<p>• ${p.movimentacao_3}</p>` : ''}
                ${(!p.movimentacao_1 && !p.movimentacao_2 && !p.movimentacao_3) ? '-' : ''}
              </div>
            </div>
            <div class="item" style="margin-top: 15px;">
              <span class="label">Descrição Geral / Observações</span>
              <span class="value" style="white-space: pre-wrap;">${p.descricao || '-'}</span>
            </div>
            <div class="item">
              <span class="label">Termo Buscado</span>
              <span class="value">${p.termo_buscado || '-'}</span>
            </div>
            <div class="item">
              <span class="label">URL do Processo</span>
              <span class="value">${p.url_processo || '-'}</span>
            </div>
            <div class="grid">
              <div class="item"><span class="label">Primário</span><span class="value">${p.primario ? 'Sim' : 'Não'}</span></div>
              <div class="item"><span class="label">Processo Digital</span><span class="value">${p.processo_digital ? 'Sim' : 'Não'}</span></div>
              <div class="item"><span class="label">Justiça Gratuita</span><span class="value">${p.justica_gratuita ? 'Sim' : 'Não'}</span></div>
              <div class="item"><span class="label">Tutela Antecipada</span><span class="value">${p.tutela_antecipada ? 'Sim' : 'Não'}</span></div>
            </div>
          </div>
          </div>

          <div class="footer">
            Relatório gerado em ${new Date().toLocaleString('pt-BR')} por Antigravity ATS
          </div>

          <script>
            window.onload = function() { window.print(); setTimeout(window.close, 500); }
          </script>
        </body>
      </html>
    `)
    printWindow.document.close()
  }

  const compartilharProcesso = (p) => {
    const text = `Processo Jurídico: ${p.titulo}\nNúmero: ${p.numero || 'N/I'}\nStatus: ${p.status}\nCandidato: ${candidato?.nome}`
    if (navigator.share) {
      navigator.share({
        title: 'Processo Jurídico',
        text: text,
        url: window.location.href
      })
    } else {
      navigator.clipboard.writeText(text)
      toast.success('Dados do processo copiados para a área de transferência')
    }
  }

  const imprimirPerfil = () => {
    const printWindow = window.open('', '_blank')
    const dataFormatada = (d) => formatarDataBR(d);
    
    printWindow.document.write(`
      <html>
        <head>
          <title>Dossiê do Candidato - ${candidato?.nome}</title>
          <style>
            body { font-family: sans-serif; line-height: 1.4; color: #333; padding: 25px; }
            .h1 { color: #483434; border-bottom: 2px solid #483434; margin-bottom: 20px; }
            .section { margin-bottom: 20px; break-inside: auto; page-break-inside: auto; }
            .section-title { background: #f0f0f0; padding: 5px 10px; font-weight: bold; margin-bottom: 10px; border-left: 4px solid #483434; break-after: avoid; page-break-after: avoid; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
            .label { font-weight: bold; font-size: 11px; color: #666; }
            .value { font-size: 13px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 12px; }
            th { background: #f9f9f9; }
            tr { break-inside: avoid; page-break-inside: avoid; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          <h1 class="h1">Dossiê do Candidato</h1>
          
          <div class="section">
            <div class="section-title">Informações Pessoais</div>
            <div class="grid">
              <div><span class="label">Nome:</span> <span class="value">${candidato?.nome}</span></div>
              <div><span class="label">E-mail:</span> <span class="value">${candidato?.email}</span></div>
              <div><span class="label">Telefone:</span> <span class="value">${candidato?.telefone}</span></div>
              <div><span class="label">CPF:</span> <span class="value">${candidato?.cpf}</span></div>
              <div><span class="label">Nascimento:</span> <span class="value">${dataFormatada(candidato?.data_nascimento)}</span></div>
              <div><span class="label">Cidade/UF:</span> <span class="value">${candidato?.cidade || '-'}/${candidato?.estado || '-'}</span></div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Experiência Profissional</div>
            ${experiencias.length > 0 ? `
              <table>
                <thead>
                  <tr><th>Empresa</th><th>Cargo</th><th>Período</th></tr>
                </thead>
                <tbody>
                  ${experiencias.map(exp => `
                    <tr>
                      <td>${exp.empresa}</td>
                      <td>${exp.cargo}</td>
                      <td>${exp.data_inicio} - ${exp.atual ? 'Atual' : exp.data_fim}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : '<p>Nenhuma experiência registrada.</p>'}
          </div>

          <div class="section">
            <div class="section-title">Processos Jurídicos (${processos.length})</div>
            ${processos.length > 0 ? `
              <table>
                <thead>
                  <tr><th>Número</th><th>Título</th><th>Tribunal</th><th>Polo</th><th>Status</th></tr>
                </thead>
                <tbody>
                  ${processos.map(p => `
                    <tr>
                      <td>${p.numero || '-'}</td>
                      <td>${p.titulo}</td>
                      <td>${p.tribunal || '-'}</td>
                      <td>${p.polo || '-'}</td>
                      <td>${p.status}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : '<p>Nenhum processo registrado.</p>'}
          </div>

          ${candidato?.observacoes ? `
            <div class="section">
              <div class="section-title">Observações Internas</div>
              <p style="font-size: 12px; white-space: pre-wrap;">${candidato.observacoes}</p>
            </div>
          ` : ''}

          <script>window.onload = function() { window.print(); }</script>
        </body>
      </html>
    `)
    printWindow.document.close()
  }

  const imprimirCurriculo = async () => {
    const logoUrl = empresaSelecionada?.logo_url || '/_ 1@300x.png';
    let logoBase64 = null;
    try {
      logoBase64 = await new Promise((resolve) => {
        const img = new Image();
        if (logoUrl.startsWith('http')) {
          img.crossOrigin = 'Anonymous';
        }
        img.onload = () => {
          const cropY = img.height > 120 ? 50 : 0;
          const croppedHeight = img.height > 120 ? (img.height - 100) : img.height;
          const targetWidth = Math.min(img.width, 600);
          const scale = targetWidth / img.width;
          const targetHeight = Math.round(croppedHeight * scale);

          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, targetWidth, targetHeight);
          ctx.drawImage(img, 0, cropY, img.width, croppedHeight, 0, 0, targetWidth, targetHeight);
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => {
          resolve(null);
        };
        img.src = logoUrl.startsWith('http') ? logoUrl : `${window.location.origin}${logoUrl}`;
      });
    } catch (e) {
      console.warn("Falha ao processar a logo do currículo", e);
    }

    const printWindow = window.open('', '_blank')
    const formatarAno = (dataStr) => {
      if (!dataStr) return '';
      const trimVal = String(dataStr).trim();
      if (trimVal.includes('-')) {
        return trimVal.split('-')[0];
      }
      if (trimVal.includes('/')) {
        const parts = trimVal.split('/');
        return parts[parts.length - 1];
      }
      return trimVal;
    };

    const formatarTelefone = (tel) => {
      if (!tel) return '';
      const num = String(tel).replace(/\D/g, '');
      if (num.length === 11) {
        return `(${num.substring(0, 2)}) ${num.substring(2, 7)}-${num.substring(7)}`;
      }
      if (num.length === 10) {
        return `(${num.substring(0, 2)}) ${num.substring(2, 6)}-${num.substring(6)}`;
      }
      return tel;
    };

    const formatarEndereco = () => {
      const parts = [];
      if (candidato?.endereco) {
        parts.push(candidato.endereco + (candidato.numero ? `, nº ${candidato.numero}` : ''));
      }
      const cityStateStr = [candidato?.cidade, candidato?.estado].filter(Boolean).join('/');
      if (cityStateStr) parts.push(cityStateStr);
      if (candidato?.cep) parts.push(`CEP: ${candidato.cep}`);
      return parts.join(' — ');
    };

    const formatarSalario = (val) => {
      if (!val) return 'Não informada';
      try {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(val));
      } catch (e) {
        return `R$ ${val}`;
      }
    };

    const encurtarLink = (url) => {
      if (!url) return '';
      const str = String(url);
      if (str.length > 50) {
        return str.substring(0, 50) + '...';
      }
      return str;
    };

    const sortedExps = [...experiencias].sort((a, b) => {
      if (a.atual && !b.atual) return -1;
      if (!a.atual && b.atual) return 1;
      const endA = a.data_fim || "";
      const endB = b.data_fim || "";
      if (endA !== endB) return endB.localeCompare(endA);
      const startA = a.data_inicio || "";
      const startB = b.data_inicio || "";
      return startB.localeCompare(startA);
    });

    const sortedEscs = [...escolaridade].sort((a, b) => {
      if (a.cursando && !b.cursando) return -1;
      if (!a.cursando && b.cursando) return 1;
      const endA = a.data_conclusao || "";
      const endB = b.data_conclusao || "";
      return endB.localeCompare(endA);
    });

    const formatarNivel = (nivel) => {
      if (!nivel) return '';
      const mapping = {
        'fundamental': 'Ensino Fundamental',
        'medio': 'Ensino Médio',
        'tecnico': 'Ensino Técnico',
        'superior': 'Ensino Superior',
        'especializado': 'Especializado',
        'mestrado': 'Mestrado',
        'doutorado': 'Doutorado',
        'ENSINO_FUNDAMENTAL': 'Ensino Fundamental',
        'ENSINO_MEDIO': 'Ensino Médio',
        'ENSINO_TECNICO': 'Ensino Técnico',
        'ENSINO_SUPERIOR': 'Ensino Superior',
        'ESPECIALIZADO': 'Especializado',
        'MESTRADO': 'Mestrado',
        'DOUTORADO': 'Doutorado',
      };
      return mapping[nivel] || mapping[nivel.toLowerCase()] || nivel;
    };

    const idade = candidato?.data_nascimento ? calculateAge(candidato.data_nascimento) : null;
    const idadeTexto = idade ? `${idade} anos` : '';
    const estadoCivilTexto = candidato?.estado_civil ? candidato.estado_civil.charAt(0).toUpperCase() + candidato.estado_civil.slice(1) : '';
    const dadosPessoaisExtra = [idadeTexto, estadoCivilTexto, candidato?.nacionalidade].filter(Boolean).join(' • ');

    printWindow.document.write(`
      <html>
        <head>
          <title>Currículo - ${candidato?.nome || 'Candidato'}</title>
          <style>
            @page {
              margin: 12mm 15mm 15mm 15mm;
              size: A4 portrait;
            }
            * {
              box-sizing: border-box;
            }
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              color: #2c3e50;
              line-height: 1.5;
              margin: 0;
              padding: 20px 25px;
            }
            .header {
              border-bottom: 2px solid #483434;
              padding-bottom: 16px;
              margin-bottom: 20px;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .logo-container {
              display: flex;
              justify-content: center;
              margin-bottom: 15px;
            }
            .logo-img {
              max-height: 55px;
              max-width: 240px;
              object-fit: contain;
            }
            .name {
              font-size: 26px;
              font-weight: 700;
              color: #1a252f;
              margin: 0 0 4px 0;
            }
            .subtitle {
              font-size: 13px;
              color: #7f8c8d;
              margin: 0 0 12px 0;
              font-weight: 600;
            }
            .contacts {
              display: flex;
              flex-wrap: wrap;
              gap: 10px 18px;
              font-size: 12.5px;
              color: #34495e;
            }
            .contact-item {
              display: flex;
              align-items: center;
              gap: 5px;
            }
            .section {
              margin-bottom: 20px;
              break-inside: auto;
              page-break-inside: auto;
            }
            .section-title {
              font-size: 14px;
              font-weight: bold;
              color: #483434;
              border-bottom: 1.5px solid #483434;
              padding-bottom: 4px;
              margin-bottom: 12px;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              break-after: avoid;
              page-break-after: avoid;
            }
            .exp-item, .edu-item {
              margin-bottom: 14px;
              break-inside: auto;
              page-break-inside: auto;
            }
            .item-header {
              display: flex;
              justify-content: space-between;
              font-weight: bold;
              font-size: 13.5px;
              color: #2c3e50;
              break-after: avoid;
              page-break-after: avoid;
            }
            .item-subheader {
              font-size: 12.5px;
              color: #7f8c8d;
              margin: 2px 0 4px 0;
              font-weight: 600;
              break-after: avoid;
              page-break-after: avoid;
            }
            .item-desc {
              font-size: 12px;
              color: #34495e;
              white-space: pre-wrap;
              margin: 4px 0 0 0;
              line-height: 1.45;
              break-inside: auto;
              page-break-inside: auto;
            }
            .info-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 8px 16px;
              font-size: 12.5px;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .info-block {
              margin-bottom: 4px;
            }
            .info-label {
              font-weight: bold;
              color: #7f8c8d;
              display: inline-block;
              width: 170px;
            }
            .info-value {
              color: #2c3e50;
            }
            @media print {
              body {
                padding: 0;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
              .section {
                break-inside: auto !important;
                page-break-inside: auto !important;
              }
              .section-title {
                break-after: avoid !important;
                page-break-after: avoid !important;
              }
              .exp-item, .edu-item {
                break-inside: auto !important;
                page-break-inside: auto !important;
              }
            }
          </style>
        </head>
        <body>
          <div class="header">
            ${logoBase64 ? `
              <div class="logo-container">
                <img src="${logoBase64}" class="logo-img" />
              </div>
            ` : ''}
            <h1 class="name">${candidato?.nome || 'Sem Nome'}</h1>
            ${dadosPessoaisExtra ? `<div class="subtitle">${dadosPessoaisExtra}</div>` : ''}
            <div class="contacts">
              ${candidato?.telefone ? `<div class="contact-item"><strong>Telefone:</strong> ${formatarTelefone(candidato.telefone)}</div>` : ''}
              ${candidato?.email ? `<div class="contact-item"><strong>E-mail:</strong> ${candidato.email}</div>` : ''}
              ${(candidato?.endereco || candidato?.cidade || candidato?.cep) ? `<div class="contact-item" style="width: 100%;"><strong>Endereço:</strong> ${formatarEndereco()}</div>` : ''}
              ${candidato?.linkedin ? `<div class="contact-item"><strong>LinkedIn:</strong> <a href="${candidato.linkedin}" target="_blank" style="color: #2980b9; text-decoration: none;">${encurtarLink(candidato.linkedin)}</a></div>` : ''}
              ${candidato?.portfolio ? `<div class="contact-item"><strong>Portfólio:</strong> <a href="${candidato.portfolio}" target="_blank" style="color: #2980b9; text-decoration: none;">${encurtarLink(candidato.portfolio)}</a></div>` : ''}
              ${candidato?.github ? `<div class="contact-item"><strong>GitHub:</strong> <a href="${candidato.github}" target="_blank" style="color: #2980b9; text-decoration: none;">${encurtarLink(candidato.github)}</a></div>` : ''}
            </div>
          </div>

          <div class="section">
            <div class="section-title">Formação Acadêmica</div>
            ${sortedEscs.length > 0 ? sortedEscs.map(esc => `
              <div class="edu-item">
                <div class="item-header">
                  <span>${esc.curso || 'Curso não informado'}</span>
                  <span>
                    ${esc.cursando ? 'Em curso' : 'Concluído'}
                    ${(esc.data_inicio || esc.data_conclusao) ? ` (${[formatarAno(esc.data_inicio), esc.cursando ? 'Atual' : formatarAno(esc.data_conclusao)].filter(Boolean).join(' — ')})` : ''}
                  </span>
                </div>
                <div class="item-subheader">${formatarNivel(esc.nivel)} ${esc.instituicao ? `• ${esc.instituicao}` : ''}</div>
              </div>
            `).join('') : '<p style="font-size: 13px; color: #7f8c8d; font-style: italic;">Nenhuma formação acadêmica registrada.</p>'}
          </div>

          <div class="section">
            <div class="section-title">Experiência Profissional</div>
            ${sortedExps.length > 0 ? sortedExps.map(exp => `
              <div class="exp-item">
                <div class="item-header">
                  <span>${exp.cargo || 'Cargo não informado'}</span>
                  <span>${formatarAno(exp.data_inicio)} — ${exp.atual ? 'Atual' : formatarAno(exp.data_fim)}</span>
                </div>
                <div class="item-subheader">${exp.empresa || 'Empresa não informada'}</div>
                ${exp.descricao ? `<div class="item-desc">${exp.descricao}</div>` : ''}
              </div>
            `).join('') : '<p style="font-size: 13px; color: #7f8c8d; font-style: italic;">Nenhuma experiência registrada.</p>'}
          </div>

          <div class="section">
            <div class="section-title">Informações Adicionais</div>
            <div class="info-grid">
              <div class="info-block"><span class="info-label">Pretensão Salarial:</span> <span class="info-value">${formatarSalario(candidato?.pretensao_salarial)}</span></div>
              <div class="info-block"><span class="info-label">Disponibilidade de Início:</span> <span class="info-value">${candidato?.disponibilidade_inicio || 'Imediata'}</span></div>
              <div class="info-block"><span class="info-label">Modalidade Preferencial:</span> <span class="info-value">${candidato?.modalidade_trabalho ? candidato.modalidade_trabalho.toUpperCase() : '-'}</span></div>
              <div class="info-block"><span class="info-label">Regime de Contratação:</span> <span class="info-value">${candidato?.tipo_contratacao ? candidato.tipo_contratacao.toUpperCase() : '-'}</span></div>
              <div class="info-block"><span class="info-label">Disponibilidade p/ Viagens:</span> <span class="info-value">${candidato?.disponibilidade_viagem ? 'Sim' : 'Não'}</span></div>
              <div class="info-block"><span class="info-label">CNH:</span> <span class="info-value">${candidato?.cnh || 'Não possui'}</span></div>
              <div class="info-block"><span class="info-label">Pessoa com Deficiência (PCD):</span> <span class="info-value">${candidato?.possui_deficiencia ? 'Sim' : 'Não'}</span></div>
            </div>
          </div>

          ${candidato?.observacoes ? `
            <div class="section">
              <div class="section-title">Informações Complementares</div>
              <p style="font-size: 12px; white-space: pre-wrap; margin: 0; color: #34495e; line-height: 1.6;">${candidato.observacoes}</p>
            </div>
          ` : ''}

          <script>
            window.onload = function() {
              window.print();
              setTimeout(window.close, 500);
            }
          </script>
        </body>
      </html>
    `)
    printWindow.document.close()
  }

  const imprimirTodosProcessos = () => {
    const printWindow = window.open('', '_blank')
    printWindow.document.write(`
      <html>
        <head>
          <title>Relatório Consolidado de Processos - ${candidato?.nome}</title>
          <style>
            body { font-family: sans-serif; padding: 30px; }
            h1 { color: #483434; border-bottom: 2px solid #483434; }
            .process-block { margin-bottom: 30px; border: 1px solid #eee; padding: 15px; break-inside: avoid; }
            .proc-title { font-weight: bold; font-size: 16px; margin-bottom: 10px; color: #333; }
            .grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; font-size: 12px; }
            .label { font-weight: bold; color: #666; }
            .desc { margin-top: 10px; font-size: 12px; border-top: 1px solid #f0f0f0; pt: 5px; }
          </style>
        </head>
        <body>
          <h1>Relatório Consolidado de Processos</h1>
          <p><strong>Candidato:</strong> ${candidato?.nome} | CPF: ${candidato?.cpf}</p>
          <hr/>
          ${processos.map(p => `
            <div class="process-block">
              <div class="proc-title">${p.numero || 'Sem Número'} - ${p.titulo}</div>
              <div class="grid">
                <div><span class="label">Status:</span> ${p.status}</div>
                <div><span class="label">Polo:</span> ${p.polo || '-'}</div>
                <div><span class="label">Tribunal:</span> ${p.tribunal || '-'}</div>
                <div><span class="label">UF:</span> ${p.uf || '-'}</div>
                <div><span class="label">Tipo:</span> ${p.tipo || '-'}</div>
                <div><span class="label">Instância:</span> ${p.instancia || '-'}</div>
                <div><span class="label">Juiz:</span> ${p.juiz_relator || '-'}</div>
                <div><span class="label">Distribuição:</span> ${p.data_distribuicao ? formatarDataBR(p.data_distribuicao) : '-'}</div>
                <div><span class="label">Valor Causa:</span> ${p.valor_causa ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(p.valor_causa) : '-'}</div>
              </div>
              <div class="desc" style="margin-top: 10px; border-top: 1px solid #f0f0f0; padding-top: 10px;">
                <p><strong>Descrição:</strong> ${p.descricao || '-'}</p>
                ${p.julgamentos ? `<p><strong>Julgamentos:</strong> ${p.julgamentos}</p>` : ''}
                ${p.movimentacao_1 ? `<p><strong>Movimentações:</strong> ${p.movimentacao_1}</p>` : ''}
              </div>
            </div>
          `).join('')}
          <script>window.onload = function() { window.print(); }</script>
        </body>
      </html>
    `)
    printWindow.document.close()
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-96" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2"><Skeleton className="h-96" /></div>
          <Skeleton className="h-96" />
        </div>
      </div>
    )
  }

  if (!isNovo && !candidato) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Candidato nao encontrado</p>
        <Link to="/ats/candidatos"><Button className="mt-4">Voltar</Button></Link>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link to="/ats/candidatos">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Voltar
            </Button>
          </Link>
          <h1 className="text-3xl font-bold">
            {isNovo ? 'Novo Candidato' : candidato?.nome || 'Carregando...'}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {!editando && !isNovo && (
            <>
              <Button size="sm" onClick={imprimirCurriculo} className="gap-2 bg-[#483434] hover:bg-[#3A2828] text-white">
                <FileText className="w-4 h-4" /> Gerar Currículo
              </Button>
              <Button size="sm" variant="outline" onClick={imprimirPerfil} className="gap-2">
                <Printer className="w-4 h-4" /> Imprimir Perfil
              </Button>
            </>
          )}
          {!editando && !isNovo && canEditCandidato && (
            <Button size="sm" variant="outline" onClick={iniciarEdicao} className="gap-2">
              <Edit className="w-4 h-4" /> Editar
            </Button>
          )}
        </div>
      </div>

      {/* Main Content with Tabs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={(isNovo || editando) ? "lg:col-span-3" : "lg:col-span-2"}>

          <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
            <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
              <TabsList className="bg-slate-100 p-1 rounded-xl w-full grid grid-cols-4 gap-1 min-w-max sm:min-w-full">
                <TabsTrigger value="perfil" className="rounded-lg text-xs sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2">Perfil</TabsTrigger>
                <TabsTrigger value="experiencia" className="rounded-lg text-xs sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2">Exp. & Est.</TabsTrigger>
                <TabsTrigger value="anotacoes" className="rounded-lg text-xs sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2">Anot. ({anotacoes.length})</TabsTrigger>
                <TabsTrigger value="historico" className="rounded-lg text-xs sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2">Hist. ({historico.length})</TabsTrigger>
              </TabsList>
            </div>

            {/* TAB: PERFIL */}
            <TabsContent value="perfil" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle>{editando ? 'Editar Perfil e Currículo' : 'Perfil e Currículo'}</CardTitle>
                </CardHeader>
                <CardContent>
                  {editando ? (
                    // MODO EDIÇÃO
                    <div className="space-y-6">
                      <div>
                        <h3 className="text-sm font-bold mb-4 uppercase tracking-wider text-slate-400">Dados Pessoais</h3>
                        <div className="grid grid-cols-2 gap-4">
                          <TextField label="Nome Completo *" value={formEdit.nome} onChange={v => setFormEdit({ ...formEdit, nome: v })} />
                          <TextField label="E-mail *" value={formEdit.email} onChange={v => setFormEdit({ ...formEdit, email: v })} disabled={!isNovo} />
                          <TextField label="Celular *" value={formEdit.telefone} onChange={v => setFormEdit({ ...formEdit, telefone: v })} />
                          <DateField label="Data de Nascimento *" value={formEdit.data_nascimento} onChange={v => setFormEdit({ ...formEdit, data_nascimento: v })} />
                          <TextField label="CPF *" value={formEdit.cpf} onChange={v => setFormEdit({ ...formEdit, cpf: v })} disabled={!isNovo} />
                          <SelectField label="CNH" value={formEdit.cnh} onChange={v => setFormEdit({ ...formEdit, cnh: v })} options={[
                            { value: 'NÃO POSSUI', label: 'NÃO POSSUI' },
                            { value: 'A', label: 'A' },
                            { value: 'B', label: 'B' },
                            { value: 'AB', label: 'AB' },
                            { value: 'C', label: 'C' },
                            { value: 'D', label: 'D' },
                            { value: 'E', label: 'E' },
                          ]} />
                          <TextField label="Documentos Pessoais" value={formEdit.documentos_pessoais} onChange={v => setFormEdit({ ...formEdit, documentos_pessoais: v })} />
                          <SelectField label="Estado Civil" value={formEdit.estado_civil} onChange={v => setFormEdit({ ...formEdit, estado_civil: v })} options={[
                            { value: 'solteiro', label: 'Solteiro(a)' },
                            { value: 'casado', label: 'Casado(a)' },
                            { value: 'divorciado', label: 'Divorciado(a)' },
                            { value: 'viuvo', label: 'Viúvo(a)' },
                            { value: 'uniao_estavel', label: 'União Estável' },
                          ]} />
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <h3 className="text-sm font-bold mb-4 uppercase tracking-wider text-slate-400">Localização</h3>
                        <div className="grid grid-cols-2 gap-4">
                          <TextField label="Endereço" value={formEdit.endereco} onChange={v => setFormEdit({ ...formEdit, endereco: v })} />
                          <TextField label="Número" value={formEdit.numero} onChange={v => setFormEdit({ ...formEdit, numero: v })} />
                          <TextField label="Cidade" value={formEdit.cidade} onChange={v => setFormEdit({ ...formEdit, cidade: v })} />
                          <TextField label="Estado (UF)" value={formEdit.estado} onChange={v => setFormEdit({ ...formEdit, estado: v })} />
                          <TextField label="CEP" value={formEdit.cep} onChange={v => setFormEdit({ ...formEdit, cep: v })} />
                          <SelectField label="Nacionalidade" value={formEdit.nacionalidade} onChange={v => setFormEdit({ ...formEdit, nacionalidade: v })} options={[
                            { value: 'brasileira', label: 'Brasileira' },
                            { value: 'estrangeira', label: 'Estrangeira' },
                          ]} />
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <h3 className="text-sm font-bold mb-4 uppercase tracking-wider text-slate-400">Formação e Experiência</h3>
                        <div className="grid grid-cols-2 gap-4">
                          <SelectField label="Nível de Escolaridade" value={formEdit.nivel_escolaridade} onChange={v => setFormEdit({ ...formEdit, nivel_escolaridade: v })} options={[
                            { value: 'Ensino Fundamental', label: 'Ensino Fundamental' },
                            { value: 'Ensino Médio', label: 'Ensino Médio' },
                            { value: 'Técnico', label: 'Técnico' },
                            { value: 'Tecnólogo', label: 'Tecnólogo' },
                            { value: 'Graduação', label: 'Graduação' },
                            { value: 'Pós-Graduação', label: 'Pós-Graduação' },
                            { value: 'Mestrado', label: 'Mestrado' },
                            { value: 'Doutorado', label: 'Doutorado' },
                            { value: 'Curso Livre', label: 'Curso Livre' },
                          ]} />
                          <NumberField label="Meses de Experiência" value={formEdit.anos_experiencia} onChange={v => setFormEdit({ ...formEdit, anos_experiencia: v })} />
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <h3 className="text-sm font-bold mb-4 uppercase tracking-wider text-slate-400">Informações Profissionais</h3>
                        <div className="grid grid-cols-2 gap-4">
                          <NumberField label="Pretensão Salarial" value={formEdit.pretensao_salarial} onChange={v => setFormEdit({ ...formEdit, pretensao_salarial: v })} />
                          <TextField label="Disponibilidade para Início" value={formEdit.disponibilidade_inicio} onChange={v => setFormEdit({ ...formEdit, disponibilidade_inicio: v })} />
                          <SelectField label="Modalidade de Trabalho" value={formEdit.modalidade_trabalho} onChange={v => setFormEdit({ ...formEdit, modalidade_trabalho: v })} options={[
                            { value: 'presencial', label: 'Presencial' },
                            { value: 'remoto', label: 'Remoto' },
                            { value: 'hibrido', label: 'Híbrido' },
                          ]} />
                          <SelectField label="Tipo de Contratação" value={formEdit.tipo_contratacao} onChange={v => setFormEdit({ ...formEdit, tipo_contratacao: v })} options={[
                            { value: 'clt', label: 'CLT' },
                            { value: 'pj', label: 'PJ' },
                            { value: 'temporario', label: 'Temporário' },
                            { value: 'autonomo', label: 'Autônomo' },
                            { value: 'estagio', label: 'Estágio' },
                          ]} />
                          <BooleanField label="Disponibilidade para Viagem" value={formEdit.disponibilidade_viagem} onChange={v => setFormEdit({ ...formEdit, disponibilidade_viagem: v })} />
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <h3 className="text-sm font-bold mb-4 uppercase tracking-wider text-slate-400">Links Externos</h3>
                        <div className="grid grid-cols-2 gap-4">
                          <TextField label="LinkedIn" value={formEdit.linkedin} onChange={v => setFormEdit({ ...formEdit, linkedin: v })} />
                          <TextField label="Portfolio" value={formEdit.portfolio} onChange={v => setFormEdit({ ...formEdit, portfolio: v })} />
                          <TextField label="GitHub" value={formEdit.github} onChange={v => setFormEdit({ ...formEdit, github: v })} />
                          <TextField label="Currículo (URL)" value={formEdit.curriculo_url} onChange={v => setFormEdit({ ...formEdit, curriculo_url: v })} />
                          <TextField label="Foto (URL)" value={formEdit.foto_url} onChange={v => setFormEdit({ ...formEdit, foto_url: v })} />
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <h3 className="text-sm font-bold mb-4 uppercase tracking-wider text-slate-400">Diversidade & Inclusão</h3>
                        <div className="grid grid-cols-2 gap-4">
                          <BooleanField label="Pessoa com Deficiência" value={formEdit.possui_deficiencia} onChange={v => setFormEdit({ ...formEdit, possui_deficiencia: v })} />
                          <SelectField label="Sexo" value={formEdit.sexo} onChange={v => setFormEdit({ ...formEdit, sexo: v })} options={[
                            { value: 'M', label: 'Masculino' },
                            { value: 'F', label: 'Feminino' },
                            { value: 'O', label: 'Prefiro não informar' },
                          ]} />
                          <SelectField label="Raça/Cor" value={formEdit.raca_cor} onChange={v => setFormEdit({ ...formEdit, raca_cor: v })} options={[
                            { value: 'BRANCA', label: 'Branca' },
                            { value: 'PRETA', label: 'Preta' },
                            { value: 'PARDA', label: 'Parda' },
                            { value: 'AMARELA', label: 'Amarela' },
                            { value: 'INDIGENA', label: 'Indígena' },
                            { value: 'OUTRA', label: 'Outra / Não declarado' },
                          ]} />
                          <SelectField label="Orientação Sexual" value={formEdit.orientacao_sexual} onChange={v => setFormEdit({ ...formEdit, orientacao_sexual: v })} options={[
                            { value: 'HETERO', label: 'Heterossexual' },
                            { value: 'HOMO', label: 'Homossexual' },
                            { value: 'BI', label: 'Bissexual' },
                            { value: 'OUTRO', label: 'Outro' },
                          ]} />
                          <SelectField label="Identidade de Gênero" value={formEdit.identidade_genero} onChange={v => setFormEdit({ ...formEdit, identidade_genero: v })} options={[
                            { value: 'CIS', label: 'Cisgênero' },
                            { value: 'TRANS', label: 'Transgênero' },
                            { value: 'NAO_BINARIO', label: 'Não-binário' },
                            { value: 'OUTRO', label: 'Outro' },
                          ]} />
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <h3 className="text-sm font-bold mb-4 uppercase tracking-wider text-slate-400">Informações Adicionais</h3>
                        <div className="space-y-4">
                          <div>
                            <Label>Observações Internas</Label>
                            <Textarea value={formEdit.observacoes ?? ''} onChange={e => setFormEdit({ ...formEdit, observacoes: e.target.value })} rows={3} />
                          </div>
                          <div>
                            <Label>Respostas de Roteiro</Label>
                            <Textarea value={formEdit.respostas_roteiro ?? ''} onChange={e => setFormEdit({ ...formEdit, respostas_roteiro: e.target.value })} rows={3} />
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <BooleanField label="Consentimento LGPD" value={formEdit.consentimento_lgpd} onChange={v => setFormEdit({ ...formEdit, consentimento_lgpd: v })} />
                            <DateField label="Data do Consentimento" value={formEdit.data_consentimento} onChange={v => setFormEdit({ ...formEdit, data_consentimento: v })} />
                          </div>
                          <BooleanField label="Banco de Talentos" value={formEdit.banco_talentos} onChange={v => setFormEdit({ ...formEdit, banco_talentos: v })} />
                          <NumberField label="Vaga ID (opcional)" value={formEdit.vaga_id} onChange={v => setFormEdit({ ...formEdit, vaga_id: v })} />
                        </div>
                      </div>

                      {!isNovo && (
                        <p className="text-xs text-muted-foreground bg-blue-50 p-3 rounded">
                          Em edição de candidato existente: Email e CPF não são alterados.
                        </p>
                      )}
                    </div>
                  ) : (
                    // MODO VISUALIZAÇÃO
                    <div className="space-y-6">
                      <div>
                        <h3 className="text-sm font-bold mb-3 uppercase tracking-wider text-slate-400">Dados Pessoais</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <InfoItem icon={User} label="Nome Completo" value={candidato?.nome} />
                          <InfoItem icon={Mail} label="E-mail" value={candidato?.email} />
                          <InfoItem icon={Phone} label="Celular" value={candidato?.telefone} />
                          <InfoItem icon={Calendar} label="Data de Nascimento" value={formatarDataBR(candidato?.data_nascimento)} />
                          <InfoItem icon={FileText} label="CPF" value={candidato?.cpf} />
                          <InfoItem icon={FileText} label="CNH" value={candidato?.cnh || '-'} />
                          <InfoItem icon={FileText} label="Documentos" value={candidato?.documentos_pessoais || '-'} />
                          <InfoItem icon={User} label="Estado Civil" value={getSelectLabel(mappers.estadoCivil, candidato?.estado_civil)} />
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <h3 className="text-sm font-bold mb-3 uppercase tracking-wider text-slate-400">Localização</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <InfoItem icon={MapPin} label="Endereço" value={candidato?.endereco || '-'} />
                          <InfoItem icon={MapPin} label="Número" value={candidato?.numero || '-'} />
                          <InfoItem icon={MapPin} label="Cidade" value={candidato?.cidade || '-'} />
                          <InfoItem icon={MapPin} label="Estado" value={candidato?.estado || '-'} />
                          <InfoItem icon={MapPin} label="CEP" value={candidato?.cep || '-'} />
                          <InfoItem icon={MapPin} label="Nacionalidade" value={getSelectLabel(mappers.nacionalidade, candidato?.nacionalidade)} />
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <h3 className="text-sm font-bold mb-3 uppercase tracking-wider text-slate-400">Formação e Experiência</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <InfoItem icon={GraduationCap} label="Nível de Escolaridade" value={getSelectLabel(mappers.nivelEscolaridade, candidato?.nivel_escolaridade)} />
                          <InfoItem icon={Briefcase} label="Meses de Experiência" value={candidato?.anos_experiencia ? `${candidato.anos_experiencia} meses` : '-'} />
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <h3 className="text-sm font-bold mb-3 uppercase tracking-wider text-slate-400">Informações Profissionais</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <InfoItem icon={DollarSign} label="Pretensão Salarial" value={candidato?.pretensao_salarial ? `R$ ${Number(candidato.pretensao_salarial).toLocaleString('pt-BR')}` : '-'} />
                          <InfoItem icon={Clock} label="Disponibilidade" value={candidato?.disponibilidade_inicio || '-'} />
                          <InfoItem icon={Briefcase} label="Modalidade" value={getSelectLabel(mappers.modalidadeTrabalho, candidato?.modalidade_trabalho)} />
                          <InfoItem icon={Briefcase} label="Contratação" value={getSelectLabel(mappers.tipoContratacao, candidato?.tipo_contratacao)} />
                          <InfoItem icon={Briefcase} label="Viagem" value={candidato?.disponibilidade_viagem ? 'Sim' : 'Não'} />
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <h3 className="text-sm font-bold mb-3 uppercase tracking-wider text-slate-400">Diversidade & Inclusão</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <InfoItem icon={User} label="Pessoa com Deficiência" value={candidato?.possui_deficiencia ? 'Sim' : 'Não'} />
                          <InfoItem icon={User} label="Sexo" value={getSelectLabel(mappers.sexo, candidato?.sexo)} />
                          <InfoItem icon={User} label="Raça/Cor" value={getSelectLabel(mappers.racaCor, candidato?.raca_cor)} />
                          <InfoItem icon={User} label="Orientação Sexual" value={getSelectLabel(mappers.orientacaoSexual, candidato?.orientacao_sexual)} />
                          <InfoItem icon={User} label="Identidade de Gênero" value={getSelectLabel(mappers.identidadeGenero, candidato?.identidade_genero)} />
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <h3 className="text-sm font-bold mb-3 uppercase tracking-wider text-slate-400">Teste Comportamental</h3>
                        {hasTesteConcluido ? (
                          <div className="bg-[#FFF3E4]/30 border border-[#483434]/20 rounded-lg p-4 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-[#483434] rounded-full flex items-center justify-center text-white">
                                <ClipboardCheck className="w-5 h-5" />
                              </div>
                              <div>
                                <p className="font-bold text-[#483434]">Teste Concluído</p>
                                <p className="text-xs text-[#483434]">O candidato finalizou a avaliação DISC</p>
                              </div>
                            </div>
                            <Button 
                              onClick={() => navigate(`/ats/candidatos/${candidato.id}/disc`)}
                              className="bg-[#483434] hover:bg-[#483434] text-white gap-2"
                            >
                              <BarChart3 className="w-4 h-4" />
                              Ver Dashboard DISC
                            </Button>
                          </div>
                        ) : (
                          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-center gap-3">
                            <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center text-slate-400">
                              <Clock className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="font-bold text-slate-500">Pendente</p>
                              <p className="text-xs text-slate-400">O candidato ainda não respondeu ao teste</p>
                            </div>
                          </div>
                        )}
                      </div>

                      {(candidato?.observacoes || candidato?.respostas_roteiro) && (
                        <>
                          <Separator />
                          <div>
                            <h3 className="text-sm font-bold mb-3 uppercase tracking-wider text-slate-400">Informações Adicionais</h3>
                            <div className="space-y-4">
                              {candidato?.observacoes && (
                                <div>
                                  <p className="text-sm text-muted-foreground">Observações Internas</p>
                                  <p className="font-medium text-sm mt-2 whitespace-pre-wrap bg-slate-50 p-3 rounded border">{candidato.observacoes}</p>
                                </div>
                              )}
                              {candidato?.respostas_roteiro && (
                                <div>
                                  <p className="text-sm text-muted-foreground">Respostas de Roteiro</p>
                                  <p className="font-medium text-sm mt-2 whitespace-pre-wrap bg-slate-50 p-3 rounded border">{candidato.respostas_roteiro}</p>
                                </div>
                              )}
                            </div>
                          </div>
                        </>
                      )}

                      {(candidato?.linkedin || candidato?.portfolio || candidato?.github || candidato?.curriculo_url) && (
                        <>
                          <Separator />
                          <div>
                            <h3 className="text-sm font-bold mb-3 uppercase tracking-wider text-slate-400">Links Externos</h3>
                            <div className="flex flex-wrap gap-2 sm:gap-3">
                              {candidato?.linkedin && (
                                <a href={candidato.linkedin} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-2 sm:px-3 py-2 border rounded-lg hover:bg-slate-50 transition-colors text-blue-600 font-semibold text-sm">
                                  <ExternalLink className="w-4 h-4" /> <span className="hidden sm:inline">LinkedIn</span><span className="sm:hidden">Li</span>
                                </a>
                              )}
                              {candidato?.portfolio && (
                                <a href={candidato.portfolio} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-2 sm:px-3 py-2 border rounded-lg hover:bg-slate-50 transition-colors text-blue-600 font-semibold text-sm">
                                  <ExternalLink className="w-4 h-4" /> <span className="hidden sm:inline">Portfolio</span><span className="sm:hidden">Por</span>
                                </a>
                              )}
                              {candidato?.github && (
                                <a href={candidato.github} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-2 sm:px-3 py-2 border rounded-lg hover:bg-slate-50 transition-colors text-slate-700 font-semibold text-sm">
                                  <ExternalLink className="w-4 h-4" /> GitHub
                                </a>
                              )}
                              {candidato?.curriculo_url && (
                                <a href={candidato.curriculo_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-2 sm:px-3 py-2 bg-[#483434] text-white rounded-lg hover:bg-[#3A2828] transition-colors font-bold shadow-sm text-sm">
                                  <FileText className="w-4 h-4" /> <span className="hidden sm:inline">Currículo</span><span className="sm:hidden">CV</span>
                                </a>
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB: EXPERIÊNCIA E ESTUDO */}
            <TabsContent value="experiencia" className="mt-4 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-[#483434]" />
                    Experiência Profissional
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {editando && editandoExperienciaIdx === null && (
                    <div className="space-y-4 mb-6 p-3 sm:p-4 bg-slate-50 rounded-lg border">
                      <h4 className="font-bold text-sm mb-3">Adicionar Nova Experiência</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        <TextField label="Empresa *" value={novaExperiencia.empresa} onChange={v => setNovaExperiencia({ ...novaExperiencia, empresa: v })} />
                        <TextField label="Cargo *" value={novaExperiencia.cargo} onChange={v => setNovaExperiencia({ ...novaExperiencia, cargo: v })} />
                        <DateField label="Data Início" value={novaExperiencia.data_inicio} onChange={v => setNovaExperiencia({ ...novaExperiencia, data_inicio: v })} />
                        <DateField label="Data Fim" value={novaExperiencia.data_fim} onChange={v => setNovaExperiencia({ ...novaExperiencia, data_fim: v })} disabled={novaExperiencia.atual} />
                        <BooleanField label="Trabalho Atual" value={novaExperiencia.atual} onChange={v => setNovaExperiencia({ ...novaExperiencia, atual: v })} />
                      </div>
                      <div>
                        <Label>Descrição</Label>
                        <Textarea value={novaExperiencia.descricao} onChange={e => setNovaExperiencia({ ...novaExperiencia, descricao: e.target.value })} rows={3} placeholder="Descrição das atividades..." />
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        <Button size="sm" onClick={adicionarExperiencia} className="bg-[#483434] hover:bg-[#3A2828] flex-1 sm:flex-none min-w-fit">
                          Adicionar
                        </Button>
                      </div>
                    </div>
                  )}

                  {experiencias.length === 0 ? (
                    <p className="text-muted-foreground text-sm italic">Nenhuma experiência registrada.</p>
                  ) : (
                    <div className="space-y-4">
                      {experiencias.map((exp, idx) => (
                        <div key={idx} className="p-4 border rounded-lg bg-slate-50">
                          {editandoExperienciaIdx === idx ? (
                            <div className="space-y-3 sm:space-y-4">
                              <h4 className="font-bold text-sm mb-3">Editar Experiência</h4>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                                <TextField label="Empresa *" value={novaExperiencia.empresa} onChange={v => setNovaExperiencia({ ...novaExperiencia, empresa: v })} />
                                <TextField label="Cargo *" value={novaExperiencia.cargo} onChange={v => setNovaExperiencia({ ...novaExperiencia, cargo: v })} />
                                <DateField label="Data Início" value={novaExperiencia.data_inicio} onChange={v => setNovaExperiencia({ ...novaExperiencia, data_inicio: v })} />
                                <DateField label="Data Fim" value={novaExperiencia.data_fim} onChange={v => setNovaExperiencia({ ...novaExperiencia, data_fim: v })} disabled={novaExperiencia.atual} />
                                <BooleanField label="Trabalho Atual" value={novaExperiencia.atual} onChange={v => setNovaExperiencia({ ...novaExperiencia, atual: v })} />
                              </div>
                              <div>
                                <Label>Descrição</Label>
                                <Textarea value={novaExperiencia.descricao} onChange={e => setNovaExperiencia({ ...novaExperiencia, descricao: e.target.value })} rows={3} placeholder="Descrição das atividades..." />
                              </div>
                              <div className="flex gap-2 flex-wrap">
                                <Button size="sm" onClick={adicionarExperiencia} className="bg-[#483434] hover:bg-[#3A2828] flex-1 sm:flex-none min-w-fit">
                                  Atualizar
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => {
                                  setEditandoExperienciaIdx(null)
                                  setNovaExperiencia({ empresa: '', cargo: '', data_inicio: '', data_fim: '', atual: false, descricao: '' })
                                }} className="flex-1 sm:flex-none min-w-fit">
                                  Cancelar
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex justify-between items-start mb-2">
                                <div className="flex-1">
                                  <h4 className="font-bold text-slate-800">{exp.cargo || 'Sem cargo'}</h4>
                                  <p className="text-sm text-[#483434] font-semibold flex items-center gap-1.5 mt-1">
                                    <Building2 size={14} /> {exp.empresa || 'Sem empresa'}
                                  </p>
                                </div>
                                <Badge variant="secondary" className="text-[10px] whitespace-nowrap ml-2">
                                  {exp.data_inicio} — {exp.atual ? 'Atual' : exp.data_fim}
                                </Badge>
                              </div>
                              {exp.descricao && (
                                <p className="text-sm text-slate-600 bg-white p-3 rounded-lg border border-slate-100 whitespace-pre-wrap break-words overflow-hidden">
                                  {exp.descricao}
                                </p>
                              )}
                              {editando && (
                                <div className="flex gap-2 mt-3 pt-3 border-t flex-wrap">
                                  <Button size="sm" variant="outline" onClick={() => editarExperiencia(idx)} className="gap-1 flex-1 sm:flex-none min-w-fit">
                                    <Edit className="w-3 h-3" /> Editar
                                  </Button>
                                  <Button size="sm" variant="destructive" onClick={() => deletarExperiencia(idx)} className="gap-1 flex-1 sm:flex-none min-w-fit">
                                    <Trash2 className="w-3 h-3" /> Deletar
                                  </Button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-[#483434]" />
                    Formação Acadêmica
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {editando && editandoEscolaridadeIdx === null && (
                    <div className="space-y-3 sm:space-y-4 mb-6 p-3 sm:p-4 bg-slate-50 rounded-lg border">
                      <h4 className="font-bold text-sm mb-3">Adicionar Nova Formação</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        <TextField label="Instituição *" value={novaEscolaridade.instituicao} onChange={v => setNovaEscolaridade({ ...novaEscolaridade, instituicao: v })} />
                        <TextField label="Curso *" value={novaEscolaridade.curso} onChange={v => setNovaEscolaridade({ ...novaEscolaridade, curso: v })} />
                        <SelectField label="Nível" value={novaEscolaridade.nivel} onChange={v => setNovaEscolaridade({ ...novaEscolaridade, nivel: v })} options={NIVEIS_ESCOLARIDADE_DETALHES} />
                        <div className="grid grid-cols-2 gap-3">
                          <DateField label="Data de Início" value={novaEscolaridade.data_inicio} onChange={v => setNovaEscolaridade({ ...novaEscolaridade, data_inicio: v })} />
                          <div className="space-y-2">
                            <DateField label="Data de Conclusão" value={novaEscolaridade.data_conclusao} onChange={v => setNovaEscolaridade({ ...novaEscolaridade, data_conclusao: v })} disabled={novaEscolaridade.cursando} />
                            <div className="flex items-center gap-2 mt-2">
                              <Checkbox 
                                id="nova-escolaridade-cursando" 
                                checked={novaEscolaridade.cursando || false} 
                                onCheckedChange={(checked) => setNovaEscolaridade({ ...novaEscolaridade, cursando: !!checked })} 
                              />
                              <label htmlFor="nova-escolaridade-cursando" className="text-xs font-bold text-slate-500 cursor-pointer">Estou cursando</label>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        <Button size="sm" onClick={adicionarEscolaridade} className="bg-[#483434] hover:bg-[#3A2828] flex-1 sm:flex-none min-w-fit">
                          Adicionar
                        </Button>
                      </div>
                    </div>
                  )}

                  {escolaridade.length === 0 ? (
                    <p className="text-muted-foreground text-sm italic">Nenhuma formação registrada.</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {escolaridade.map((esc, idx) => (
                        <div key={idx} className="p-3 sm:p-4 border rounded-lg bg-slate-50 flex flex-col">
                          {editandoEscolaridadeIdx === idx ? (
                            <div className="space-y-3 sm:space-y-4">
                              <h4 className="font-bold text-sm mb-3">Editar Formação</h4>
                              <div className="grid grid-cols-1 gap-3 sm:gap-4">
                                <TextField label="Instituição *" value={novaEscolaridade.instituicao} onChange={v => setNovaEscolaridade({ ...novaEscolaridade, instituicao: v })} />
                                <TextField label="Curso *" value={novaEscolaridade.curso} onChange={v => setNovaEscolaridade({ ...novaEscolaridade, curso: v })} />
                                <SelectField label="Nível" value={novaEscolaridade.nivel} onChange={v => setNovaEscolaridade({ ...novaEscolaridade, nivel: v })} options={NIVEIS_ESCOLARIDADE_DETALHES} />
                                <div className="grid grid-cols-2 gap-3">
                                  <DateField label="Data de Início" value={novaEscolaridade.data_inicio} onChange={v => setNovaEscolaridade({ ...novaEscolaridade, data_inicio: v })} />
                                  <div className="space-y-2">
                                    <DateField label="Data de Conclusão" value={novaEscolaridade.data_conclusao} onChange={v => setNovaEscolaridade({ ...novaEscolaridade, data_conclusao: v })} disabled={novaEscolaridade.cursando} />
                                    <div className="flex items-center gap-2 mt-2">
                                      <Checkbox 
                                        id="edit-escolaridade-cursando" 
                                        checked={novaEscolaridade.cursando || false} 
                                        onCheckedChange={(checked) => setNovaEscolaridade({ ...novaEscolaridade, cursando: !!checked })} 
                                      />
                                      <label htmlFor="edit-escolaridade-cursando" className="text-xs font-bold text-slate-500 cursor-pointer">Estou cursando</label>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div className="flex gap-2 flex-wrap">
                                <Button size="sm" onClick={adicionarEscolaridade} className="bg-[#483434] hover:bg-[#3A2828] flex-1 sm:flex-none min-w-fit">
                                  Atualizar
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => {
                                  setEditandoEscolaridadeIdx(null)
                                  setNovaEscolaridade({ instituicao: '', curso: '', nivel: '', data_inicio: '', data_conclusao: '', cursando: false })
                                }} className="flex-1 sm:flex-none min-w-fit">
                                  Cancelar
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex gap-3 flex-1">
                                <div className="w-10 h-10 rounded-full bg-[#483434]/10 flex items-center justify-center shrink-0">
                                  <GraduationCap className="w-5 h-5 text-[#483434]" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h4 className="font-bold text-slate-800 text-sm break-words">{esc.curso || 'Sem curso'}</h4>
                                  <p className="text-xs text-slate-500 font-medium break-words">{esc.instituicao || 'Sem instituição'}</p>
                                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                                    <Badge variant="outline" className="text-[9px] px-1 py-0">
                                      {getNivelLabel(esc.nivel)}
                                    </Badge>
                                    <Badge variant={esc.cursando ? "secondary" : "outline"} className="text-[9px] px-1 py-0 uppercase">
                                      {esc.cursando ? 'Cursando' : 'Concluído'}
                                    </Badge>
                                    {(esc.data_inicio || esc.data_conclusao) && (
                                      <span className="text-[10px] text-slate-400">
                                        {esc.data_inicio ? esc.data_inicio.split('-')[0] : ''} — {esc.cursando ? 'Atual' : (esc.data_conclusao ? esc.data_conclusao.split('-')[0] : '')}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              {editando && (
                                <div className="flex gap-2 mt-3 pt-3 border-t flex-wrap">
                                  <Button size="sm" variant="outline" onClick={() => editarEscolaridade(idx)} className="gap-1 flex-1 sm:flex-none min-w-fit">
                                    <Edit className="w-3 h-3" /> Editar
                                  </Button>
                                  <Button size="sm" variant="destructive" onClick={() => deletarEscolaridade(idx)} className="gap-1 flex-1 sm:flex-none min-w-fit">
                                    <Trash2 className="w-3 h-3" />
                                  </Button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB: ANOTAÇÕES */}
            <TabsContent value="anotacoes" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <StickyNote className="w-5 h-5" />
                    Anotações Privadas
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Textarea
                      value={novaAnotacao}
                      onChange={e => setNovaAnotacao(e.target.value)}
                      placeholder="Adicionar anotação privada..."
                      rows={3}
                      disabled={!canManageAnotacoes}
                    />
                    <Button size="sm" onClick={criarAnotacao} disabled={savingAnotacao || !novaAnotacao.trim() || !canManageAnotacoes} className="gap-2">
                      <Plus className="w-3 h-3" />
                      {savingAnotacao ? 'Salvando...' : 'Adicionar Anotação'}
                    </Button>
                  </div>

                  <Separator />

                  {anotacoes.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">Nenhuma anotação registrada</p>
                  ) : (
                    <div className="space-y-3">
                      {anotacoes.map(a => (
                        <div key={a.id} className="p-3 border rounded-lg bg-muted/30">
                          <div className="flex items-start justify-between mb-2">
                            <div>
                              <span className="text-sm font-medium">{a.autor_nome || 'Recrutador'}</span>
                              <span className="text-xs text-muted-foreground ml-2">
                                {a.data_criacao ? new Date(a.data_criacao).toLocaleString('pt-BR') : ''}
                              </span>
                            </div>
                            <div className="flex gap-1">
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => editarAnotacao(a)} disabled={!canManageAnotacoes}>
                                <Edit className="w-3 h-3" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => deletarAnotacao(a.id)} disabled={!canManageAnotacoes}>
                                <Trash2 className="w-3 h-3 text-red-500" />
                              </Button>
                            </div>
                          </div>
                          <p className="text-sm whitespace-pre-wrap">{a.conteudo}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Seção Jurídica dentro de Anotações */}
              <Card className="mt-6">
                <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Scale className="w-5 h-5 text-[#483434]" />
                      Processos Jurídicos e Documentais
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">Gestão de antecedentes e documentação legal</p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input type="file" id="import-excel-proc" className="hidden" accept=".xlsx, .xls" onChange={handleImportarExcel} />
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={imprimirTodosProcessos} 
                      className="gap-2 w-full sm:w-auto"
                      disabled={processos.length === 0}
                    >
                      <Printer className="w-4 h-4" /> <span className="sm:inline">Imprimir Todos</span>
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => document.getElementById('import-excel-proc').click()} 
                      className="gap-2 w-full sm:w-auto"
                      disabled={loadingProcessos}
                    >
                      <FileText className="w-4 h-4" /> <span className="sm:inline">Importar XLS</span>
                    </Button>
                    <Button size="sm" onClick={abrirNovoProcesso} className="bg-[#483434] hover:bg-[#3A2828] gap-2 w-full sm:w-auto">
                      <Plus className="w-4 h-4" /> <span className="sm:inline">Novo Processo</span>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  {/* Desktop View: Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-slate-50 text-slate-500 font-semibold border-b">
                        <tr>
                          <th className="px-3 py-2">Processo</th>
                          <th className="px-3 py-2">Tribunal / UF</th>
                          <th className="px-3 py-2">Polo</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {processos.length === 0 ? (
                          <tr>
                            <td colSpan="5" className="px-3 py-8 text-center text-muted-foreground italic">
                              Nenhum processo jurídico registrado para este candidato.
                            </td>
                          </tr>
                        ) : (
                          processos.map((p) => (
                            <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-3 py-2">
                                <div className="font-semibold text-slate-800 leading-tight">{p.numero || 'Sem número'}</div>
                                <div className="text-[10px] text-slate-500 truncate max-w-[200px]">{p.classe_processual || p.tipo || 'Outro'}</div>
                              </td>
                              <td className="px-3 py-2">
                                <div className="font-medium">{p.tribunal || '-'}</div>
                                <div className="text-[10px] text-slate-500">{p.uf}</div>
                              </td>
                              <td className="px-3 py-2">
                                <Badge variant="outline" className={`text-[9px] px-1.5 py-0 font-medium ${(p.polo || '').toUpperCase() === 'PASSIVO' ? 'border-red-200 bg-red-50 text-red-700' : 'border-green-200 bg-green-50 text-green-700'}`}>
                                  {p.polo || '-'}
                                </Badge>
                              </td>
                              <td className="px-3 py-2">
                                <Badge className={`${(p.status || '').toUpperCase().includes('ATIVO') ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-800'} text-[9px] px-1.5 py-0`}>
                                  {p.status}
                                </Badge>
                              </td>
                              <td className="px-3 py-2 text-right">
                                <div className="flex items-center justify-end gap-0.5">
                                  <Button size="icon" variant="ghost" title="Visualizar Detalhes" onClick={() => abrirVisualizarProcesso(p)} className="h-7 w-7 text-[#483434]">
                                    <Eye className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button size="icon" variant="ghost" title="Imprimir" onClick={() => imprimirProcesso(p)} className="h-7 w-7 text-slate-400">
                                    <Printer className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button size="icon" variant="ghost" title="Editar" onClick={() => abrirEditarProcesso(p)} className="h-7 w-7 text-blue-400">
                                    <Edit className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button size="icon" variant="ghost" title="Excluir" onClick={() => deletarProcesso(p.id)} className="h-7 w-7 text-red-400">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile View: Cards */}
                  <div className="md:hidden divide-y">
                    {processos.length === 0 ? (
                      <div className="px-6 py-12 text-center text-muted-foreground italic text-sm">
                        Nenhum processo jurídico registrado.
                      </div>
                    ) : (
                      processos.map((p) => (
                        <div key={p.id} className="p-4 space-y-3 bg-white">
                          <div className="flex justify-between items-start gap-2">
                            <div className="flex-1">
                              <div className="font-bold text-slate-900 text-sm">{p.numero || 'Sem número'}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">{p.classe_processual || p.tipo || 'Outro'}</div>
                            </div>
                            <div className="flex flex-col gap-1 items-end">
                              <Badge variant="outline" className={`text-[10px] px-1.5 py-0 font-medium ${(p.polo || '').toUpperCase() === 'PASSIVO' ? 'border-red-200 bg-red-50 text-red-700' : 'border-green-200 bg-green-50 text-green-700'}`}>
                                {p.polo || '-'}
                              </Badge>
                              <Badge className={`${(p.status || '').toUpperCase().includes('ATIVO') ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-800'} text-[10px] px-1.5 py-0`}>
                                {p.status}
                              </Badge>
                            </div>
                          </div>
                          
                          <div className="flex items-center text-xs text-slate-600 bg-slate-50 p-2 rounded-md">
                            <div className="flex-1 border-r border-slate-200 pr-2">
                              <span className="text-slate-400 uppercase text-[10px] block font-bold">Tribunal</span>
                              <span className="font-medium">{p.tribunal || '-'}</span>
                            </div>
                            <div className="flex-1 pl-3">
                              <span className="text-slate-400 uppercase text-[10px] block font-bold">Estado (UF)</span>
                              <span className="font-medium">{p.uf || '-'}</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <div className="text-[10px] text-slate-400">
                              ID: #{p.id}
                            </div>
                            <div className="flex gap-1">
                              <Button size="sm" variant="outline" onClick={() => abrirVisualizarProcesso(p)} className="h-8 px-2 text-[#483434] border-[#483434]/20">
                                <Eye className="w-3.5 h-3.5 mr-1" /> Detalhes
                              </Button>
                              <Button size="icon" variant="ghost" onClick={() => abrirEditarProcesso(p)} className="h-8 w-8 text-blue-500">
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button size="icon" variant="ghost" onClick={() => deletarProcesso(p.id)} className="h-8 w-8 text-red-500">
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB: HISTÓRICO */}
            <TabsContent value="historico" className="mt-4">
              <div className="space-y-4">

                {/* Candidaturas em vagas */}
                {candidato?.candidaturas?.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Briefcase className="w-5 h-5 text-[#483434]" />
                        Candidaturas ({candidato.candidaturas.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                      <div className="divide-y">
                        {candidato.candidaturas.map((c, i) => (
                          <div key={i} className="flex items-center justify-between gap-4 px-6 py-3">
                            <div className="flex-1 min-w-0">
                              <Link
                                to={`/ats/vagas/${c.vaga_id}`}
                                className="font-medium text-sm text-[#483434] hover:underline truncate block"
                              >
                                {c.titulo || c.vaga_titulo || `Vaga #${c.vaga_id}`}
                              </Link>
                              {c.etapa_atual_nome && (
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  Etapa: {c.etapa_atual_nome}
                                </p>
                              )}
                              <p className="text-xs text-muted-foreground">
                                Inscrito em: {c.data_inscricao ? new Date(c.data_inscricao).toLocaleDateString('pt-BR') : '-'}
                              </p>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                               <Badge className={`${STATUS_COLORS[getStatusValue(c.status)] || 'bg-blue-100 text-blue-800'} text-xs shrink-0`}>
                                 {STATUS_LABELS[getStatusValue(c.status)] || c.status || 'Inscrito'}
                               </Badge>
                               {c.resultado_etapa && c.resultado_etapa !== 'EM_ANALISE' && (
                                 <Badge className={`${STATUS_COLORS[c.resultado_etapa] || 'bg-slate-100 text-slate-800'} text-[10px] shrink-0`}>
                                   {STATUS_LABELS[c.resultado_etapa] || c.resultado_etapa}
                                 </Badge>
                               )}
                             </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Histórico de movimentações */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <History className="w-5 h-5" />
                      Movimentações ({historico.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {historico.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-4 text-center">Nenhuma movimentação registrada</p>
                    ) : (
                      <div className="relative">
                        <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />
                        <div className="space-y-4">
                          {historico.map((h, idx) => (
                            <div key={idx} className="flex gap-4 relative">
                              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center z-10 shrink-0">
                                <ArrowRight className="w-4 h-4" />
                              </div>
                              <div className="flex-1 pb-4">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-sm">{h.etapa_origem || '-'}</span>
                                  <ArrowRight className="w-3 h-3 text-muted-foreground" />
                                  <span className="font-medium text-sm">{h.etapa_destino || '-'}</span>
                                </div>
                                {h.vaga_id && (
                                  <Link to={`/ats/vagas/${h.vaga_id}`} className="text-xs text-[#483434] hover:underline">
                                    {h.vaga_titulo || `Vaga #${h.vaga_id}`}
                                  </Link>
                                )}
                                <div className="flex items-center gap-2 mt-1">
                                  {h.resultado && <Badge variant="outline" className="text-xs">{h.resultado}</Badge>}
                                  <span className="text-xs text-muted-foreground">
                                    {h.data_criacao ? new Date(h.data_criacao).toLocaleString('pt-BR') : ''}
                                  </span>
                                  {h.responsavel_nome && <span className="text-xs text-muted-foreground">por {h.responsavel_nome}</span>}
                                </div>
                                {h.observacao && <p className="text-sm text-muted-foreground mt-1">{h.observacao}</p>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* SIDEBAR: Status e Ações */}
        {!isNovo && !editando && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Status Atual</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge className={`${STATUS_COLORS[getStatusValue(candidato?.status)] || 'bg-blue-100 text-blue-800'} text-sm px-3 py-1`}>
                     {STATUS_LABELS[getStatusValue(candidato?.status)] || getStatusValue(candidato?.status)}
                   </Badge>
                   {candidato?.resultado_etapa && candidato?.resultado_etapa !== 'EM_ANALISE' && (
                     <Badge className={`${STATUS_COLORS[candidato.resultado_etapa] || 'bg-slate-100 text-slate-800'} text-xs px-2 py-0.5`}>
                       {STATUS_LABELS[candidato.resultado_etapa] || candidato.resultado_etapa}
                     </Badge>
                   )}
                </div>

                {candidato?.etapa_atual && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Etapa Atual</p>
                    <p className="font-medium text-sm">{candidato.etapa_atual}</p>
                  </div>
                )}

                {candidato?.vaga_titulo ? (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Vaga Atual</p>
                    <Link
                      to={`/ats/vagas/${candidato.vaga_id}`}
                      className="font-medium text-sm flex items-center gap-1.5 text-[#483434] hover:underline"
                    >
                      <Briefcase className="w-3.5 h-3.5" />
                      {candidato.vaga_titulo}
                    </Link>
                  </div>
                ) : (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Vaga</p>
                    <p className="text-sm text-muted-foreground italic">Banco de Talentos</p>
                  </div>
                )}

              </CardContent>
            </Card>

            {/* <Button className="w-full gap-2" onClick={() => setMoverDialogOpen(true)} disabled={!canMoverEtapa}>
              <ArrowRight className="w-4 h-4" />
              Mover de Etapa
            </Button> */}
          </div>
        )}
      </div>

      {!isNovo && (
        <Dialog open={moverDialogOpen} onOpenChange={setMoverDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Mover Candidato de Etapa</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Etapa Destino</Label>
                <Input value={etapaDestino} onChange={e => setEtapaDestino(e.target.value)} placeholder="Ex: Entrevista RH" disabled={!canMoverEtapa} />
              </div>
              <div>
                <Label>Resultado</Label>
                <Select value={resultadoEtapa} onValueChange={setResultadoEtapa} disabled={!canMoverEtapa}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="APROVADO">Aprovado</SelectItem>
                    <SelectItem value="REPROVADO">Reprovado</SelectItem>
                    <SelectItem value="EM_ANALISE">Em Analise</SelectItem>
                    <SelectItem value="ACEITOU_PROPOSTA">Aceitou Proposta</SelectItem>
                    <SelectItem value="RECUSOU_PROPOSTA">Recusou Proposta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Observacao</Label>
                <Textarea
                  value={observacaoMover}
                  onChange={e => setObservacaoMover(e.target.value)}
                  rows={3}
                  placeholder="Observacoes sobre a movimentacao..."
                  disabled={!canMoverEtapa}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setMoverDialogOpen(false)}>Cancelar</Button>
                <Button onClick={moverEtapa} className="gap-2" disabled={!canMoverEtapa}>
                  <ArrowRight className="w-4 h-4" />
                  Mover
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Footer Actions - Replicating CriarVaga style */}
      {editando && (
        <div className="flex items-center justify-between gap-4 p-6 bg-white rounded-lg shadow-md border border-gray-100 mt-8 mb-12">
          <Link to="/ats/candidatos">
            <Button
              variant="outline"
              className="gap-2 border-gray-300 hover:bg-gray-50 h-9"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar
            </Button>
          </Link>

          <div className="flex-1 flex items-center justify-center text-sm text-gray-500 font-medium">
            Formulário de Candidato
          </div>

          <div className="flex gap-3">
            {!isNovo && (
              <Button
                variant="outline"
                onClick={() => setEditando(false)}
                className="h-9"
              >
                Cancelar
              </Button>
            )}
            <Button
              onClick={salvarEdicao}
              disabled={saving}
              className="gap-2 bg-[#483434] hover:bg-[#483434] text-white h-9"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        </div>
      )}
    </div>

    {/* Diálogo de Processo Jurídico */}
    <Dialog open={processoDialogOpen} onOpenChange={setProcessoDialogOpen}>
      <DialogContent className="sm:max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="border-b pb-4 mb-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#483434]/10 flex items-center justify-center text-[#483434]">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-slate-800">
                {processoEditando ? 'Editar Processo Jurídico' : 'Novo Processo Jurídico'}
              </DialogTitle>
              <p className="text-sm text-slate-500">Gestão técnica de antecedentes e documentação legal</p>
            </div>
          </div>
        </DialogHeader>
        
        <Tabs defaultValue="identificacao" className="w-full mt-2">
          <TabsList className="bg-slate-100/50 p-1 rounded-xl w-full grid grid-cols-3 md:grid-cols-6 h-auto gap-1 border border-slate-200/60 shadow-sm">
            <TabsTrigger value="identificacao" className="data-[state=active]:bg-white data-[state=active]:text-[#483434] data-[state=active]:shadow-sm py-2.5 gap-2 rounded-lg transition-all">
              <Fingerprint className="w-4 h-4" />
              <span className="hidden sm:inline">Identificação</span>
              <span className="sm:hidden">Iden.</span>
            </TabsTrigger>
            <TabsTrigger value="orgao" className="data-[state=active]:bg-white data-[state=active]:text-[#483434] data-[state=active]:shadow-sm py-2.5 gap-2 rounded-lg transition-all">
              <Building2 className="w-4 h-4" />
              <span className="hidden sm:inline">Órgão/Local</span>
              <span className="sm:hidden">Local</span>
            </TabsTrigger>
            <TabsTrigger value="assunto" className="data-[state=active]:bg-white data-[state=active]:text-[#483434] data-[state=active]:shadow-sm py-2.5 gap-2 rounded-lg transition-all">
              <Scale className="w-4 h-4" />
              <span className="hidden sm:inline">Assunto</span>
              <span className="sm:hidden">Assun.</span>
            </TabsTrigger>
            <TabsTrigger value="datas" className="data-[state=active]:bg-white data-[state=active]:text-[#483434] data-[state=active]:shadow-sm py-2.5 gap-2 rounded-lg transition-all">
              <Calendar className="w-4 h-4" />
              <span className="hidden sm:inline">Datas/Valores</span>
              <span className="sm:hidden">Datas</span>
            </TabsTrigger>
            <TabsTrigger value="partes" className="data-[state=active]:bg-white data-[state=active]:text-[#483434] data-[state=active]:shadow-sm py-2.5 gap-2 rounded-lg transition-all">
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline">Partes/Adv.</span>
              <span className="sm:hidden">Partes</span>
            </TabsTrigger>
            <TabsTrigger value="movimentacao" className="data-[state=active]:bg-white data-[state=active]:text-[#483434] data-[state=active]:shadow-sm py-2.5 gap-2 rounded-lg transition-all">
              <Activity className="w-4 h-4" />
              <span className="hidden sm:inline">Movimentação</span>
              <span className="sm:hidden">Movim.</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="identificacao" className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <TextField label="Título do Processo *" value={formProcesso.titulo} onChange={v => setFormProcesso({ ...formProcesso, titulo: v })} />
              </div>
              <TextField label="Número do Processo" value={formProcesso.numero} onChange={v => setFormProcesso({ ...formProcesso, numero: v })} />
              <TextField label="Número Antigo" value={formProcesso.numero_antigo} onChange={v => setFormProcesso({ ...formProcesso, numero_antigo: v })} />
              <TextField label="Tipo / Natureza" value={formProcesso.tipo} onChange={v => setFormProcesso({ ...formProcesso, tipo: v })} />
              <SelectField label="Status" value={formProcesso.status} onChange={v => setFormProcesso({ ...formProcesso, status: v })} options={[
                { value: 'ATIVO', label: 'Ativo' },
                { value: 'ENCERRADO', label: 'Encerrado' },
                { value: 'SUSPENSO', label: 'Suspenso' },
                { value: 'ARQUIVADO', label: 'Arquivado' },
              ]} />
              <TextField label="Termo Buscado" value={formProcesso.termo_buscado} onChange={v => setFormProcesso({ ...formProcesso, termo_buscado: v })} />
              <SelectField label="Polo" value={formProcesso.polo} onChange={v => setFormProcesso({ ...formProcesso, polo: v })} options={[
                { value: 'ATIVO', label: 'ATIVO (Autor)' },
                { value: 'PASSIVO', label: 'PASSIVO (Réu)' },
              ]} />
              <BooleanField label="Primário" value={formProcesso.primario} onChange={v => setFormProcesso({ ...formProcesso, primario: v })} />
              <TextField label="Processo Originário" value={formProcesso.processo_originario} onChange={v => setFormProcesso({ ...formProcesso, processo_originario: v })} />
              <TextField label="Tipo de Relação" value={formProcesso.tipo_relacao} onChange={v => setFormProcesso({ ...formProcesso, tipo_relacao: v })} />
              <TextField label="URL do Processo" value={formProcesso.url_processo} onChange={v => setFormProcesso({ ...formProcesso, url_processo: v })} />
            </div>
          </TabsContent>

          <TabsContent value="orgao" className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <TextField label="Instância" value={formProcesso.instancia} onChange={v => setFormProcesso({ ...formProcesso, instancia: v })} />
              <TextField label="Tribunal" value={formProcesso.tribunal} onChange={v => setFormProcesso({ ...formProcesso, tribunal: v })} />
              <TextField label="Segmento" value={formProcesso.segmento} onChange={v => setFormProcesso({ ...formProcesso, segmento: v })} />
              <TextField label="UF" value={formProcesso.uf} onChange={v => setFormProcesso({ ...formProcesso, uf: v })} />
              <TextField label="Unidade de Origem" value={formProcesso.unidade_origem} onChange={v => setFormProcesso({ ...formProcesso, unidade_origem: v })} />
              <TextField label="Órgão Julgador" value={formProcesso.orgao_julgador} onChange={v => setFormProcesso({ ...formProcesso, orgao_julgador: v })} />
              <TextField label="Juiz / Relator" value={formProcesso.juiz_relator} onChange={v => setFormProcesso({ ...formProcesso, juiz_relator: v })} />
            </div>
          </TabsContent>

          <TabsContent value="assunto" className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <TextField label="Assuntos" value={formProcesso.assuntos} onChange={v => setFormProcesso({ ...formProcesso, assuntos: v })} />
              <TextField label="Ramo do Direito" value={formProcesso.ramo_direito} onChange={v => setFormProcesso({ ...formProcesso, ramo_direito: v })} />
              <TextField label="Classe Processual" value={formProcesso.classe_processual} onChange={v => setFormProcesso({ ...formProcesso, classe_processual: v })} />
            </div>
          </TabsContent>

          <TabsContent value="datas" className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <DateField label="Data de Distribuição" value={formProcesso.data_distribuicao} onChange={v => setFormProcesso({ ...formProcesso, data_distribuicao: v })} />
              <TextField label="Valor da Causa" value={formProcesso.valor_causa} onChange={v => setFormProcesso({ ...formProcesso, valor_causa: v })} />
              <DateField label="Data do Arquivamento" value={formProcesso.data_arquivamento} onChange={v => setFormProcesso({ ...formProcesso, data_arquivamento: v })} />
              <DateField label="Data Trânsito em Julgado" value={formProcesso.data_transito_julgado} onChange={v => setFormProcesso({ ...formProcesso, data_transito_julgado: v })} />
              <DateField label="Data Abertura (Sistema)" value={formProcesso.data_abertura} onChange={v => setFormProcesso({ ...formProcesso, data_abertura: v })} />
              <BooleanField label="Processo Digital" value={formProcesso.processo_digital} onChange={v => setFormProcesso({ ...formProcesso, processo_digital: v })} />
              <BooleanField label="Justiça Gratuita" value={formProcesso.justica_gratuita} onChange={v => setFormProcesso({ ...formProcesso, justica_gratuita: v })} />
              <BooleanField label="Tutela Antecipada" value={formProcesso.tutela_antecipada} onChange={v => setFormProcesso({ ...formProcesso, tutela_antecipada: v })} />
            </div>
          </TabsContent>

          <TabsContent value="partes" className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <Label>Partes Ativas</Label>
                <Textarea value={formProcesso.partes_ativas} onChange={e => setFormProcesso({ ...formProcesso, partes_ativas: e.target.value })} rows={2} />
              </div>
              <div className="md:col-span-2">
                <Label>Partes Passivas</Label>
                <Textarea value={formProcesso.partes_passivas} onChange={e => setFormProcesso({ ...formProcesso, partes_passivas: e.target.value })} rows={2} />
              </div>
              <div className="md:col-span-2">
                <Label>Outras Partes</Label>
                <Textarea value={formProcesso.outras_partes} onChange={e => setFormProcesso({ ...formProcesso, outras_partes: e.target.value })} rows={2} />
              </div>
              <div className="md:col-span-2">
                <Label>Advogados Ativos</Label>
                <Textarea value={formProcesso.advogados_ativos} onChange={e => setFormProcesso({ ...formProcesso, advogados_ativos: e.target.value })} rows={2} />
              </div>
              <div className="md:col-span-2">
                <Label>Advogados Passivos</Label>
                <Textarea value={formProcesso.advogados_passivos} onChange={e => setFormProcesso({ ...formProcesso, advogados_passivos: e.target.value })} rows={2} />
              </div>
              <div className="md:col-span-2">
                <Label>Outros Advogados</Label>
                <Textarea value={formProcesso.outros_advogados} onChange={e => setFormProcesso({ ...formProcesso, outros_advogados: e.target.value })} rows={2} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="movimentacao" className="space-y-4 py-4">
            <div className="space-y-4">
              <div>
                <Label>Julgamentos</Label>
                <Textarea value={formProcesso.julgamentos} onChange={e => setFormProcesso({ ...formProcesso, julgamentos: e.target.value })} rows={2} />
              </div>
              <div>
                <Label>1ª Movimentação</Label>
                <Textarea value={formProcesso.movimentacao_1} onChange={e => setFormProcesso({ ...formProcesso, movimentacao_1: e.target.value })} rows={2} />
              </div>
              <div>
                <Label>2ª Movimentação</Label>
                <Textarea value={formProcesso.movimentacao_2} onChange={e => setFormProcesso({ ...formProcesso, movimentacao_2: e.target.value })} rows={2} />
              </div>
              <div>
                <Label>3ª Movimentação</Label>
                <Textarea value={formProcesso.movimentacao_3} onChange={e => setFormProcesso({ ...formProcesso, movimentacao_3: e.target.value })} rows={2} />
              </div>
              <div>
                <Label>Descrição / Observações Gerais</Label>
                <Textarea value={formProcesso.descricao} onChange={e => setFormProcesso({ ...formProcesso, descricao: e.target.value })} rows={4} />
              </div>
              <TextField label="URL do Documento (Anexo)" value={formProcesso.documento_url} onChange={v => setFormProcesso({ ...formProcesso, documento_url: v })} />
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-3 border-t pt-6 mt-4">
          <Button variant="outline" onClick={() => setProcessoDialogOpen(false)} className="px-6">
            Cancelar
          </Button>
          <Button onClick={salvarProcesso} className="bg-[#483434] hover:bg-[#3A2828] gap-2 px-8 shadow-md">
            <FileCheck className="w-4 h-4" />
            {processoEditando ? 'Atualizar Processo' : 'Salvar Novo Processo'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
      <Dialog open={processoDetalhesOpen} onOpenChange={setProcessoDetalhesOpen}>
        <DialogContent className="sm:max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <Scale className="w-6 h-6 text-[#483434]" />
              Detalhes do Processo Jurídico
            </DialogTitle>
          </DialogHeader>
          
          {processoVisualizando && (
            <div className="space-y-6 py-4">
              {/* Seção 1: Dados Principais */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <DetailItem label="Número" value={processoVisualizando.numero} bold />
                <DetailItem label="Número Antigo" value={processoVisualizando.numero_antigo} />
                <DetailItem label="Processo Originário" value={processoVisualizando.processo_originario} />
                <DetailItem label="Título" value={processoVisualizando.titulo} />
                <DetailItem label="Status" value={processoVisualizando.status} />
                <DetailItem label="Tipo" value={processoVisualizando.tipo} />
                <DetailItem label="Tipo de Relação" value={processoVisualizando.tipo_relacao} />
                <DetailItem label="Classe Processual" value={processoVisualizando.classe_processual} />
                <DetailItem label="Ramo do Direito" value={processoVisualizando.ramo_direito} />
                <DetailItem label="Instância" value={processoVisualizando.instancia} />
                <DetailItem label="Tribunal" value={processoVisualizando.tribunal} />
                <DetailItem label="Segmento" value={processoVisualizando.segmento} />
                <DetailItem label="UF" value={processoVisualizando.uf} />
                <DetailItem label="Polo" value={processoVisualizando.polo} />
                <DetailItem label="Primário" value={processoVisualizando.primario ? 'Sim' : 'Não'} />
              </div>

              <div className="h-px bg-slate-100" />

              {/* Seção 2: Datas e Valores */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <DetailItem label="Data Distribuição" value={processoVisualizando.data_distribuicao ? formatarDataBR(processoVisualizando.data_distribuicao) : '-'} />
                <DetailItem label="Data Arquivamento" value={processoVisualizando.data_arquivamento ? formatarDataBR(processoVisualizando.data_arquivamento) : '-'} />
                <DetailItem label="Trânsito em Julgado" value={processoVisualizando.data_transito_julgado ? formatarDataBR(processoVisualizando.data_transito_julgado) : '-'} />
                <DetailItem label="Valor da Causa" value={processoVisualizando.valor_causa ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(processoVisualizando.valor_causa) : '-'} />
              </div>

              <div className="h-px bg-slate-100" />

              {/* Seção 3: Localização e Juízo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <DetailItem label="Unidade de Origem" value={processoVisualizando.unidade_origem} />
                <DetailItem label="Órgão Julgador" value={processoVisualizando.orgao_julgador} />
                <DetailItem label="Juiz / Relator" value={processoVisualizando.juiz_relator} />
                <DetailItem label="Assuntos" value={processoVisualizando.assuntos} fullWidth />
              </div>

              <div className="h-px bg-slate-100" />

              {/* Seção 4: Partes e Advogados */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <DetailItem label="Partes Ativas" value={processoVisualizando.partes_ativas} fullWidth />
                <DetailItem label="Partes Passivas" value={processoVisualizando.partes_passivas} fullWidth />
                <DetailItem label="Outras Partes" value={processoVisualizando.outras_partes} fullWidth />
                <DetailItem label="Advogados Ativos" value={processoVisualizando.advogados_ativos} fullWidth />
                <DetailItem label="Advogados Passivos" value={processoVisualizando.advogados_passivos} fullWidth />
                <DetailItem label="Outros Advogados" value={processoVisualizando.outros_advogados} fullWidth />
              </div>

              <div className="h-px bg-slate-100" />

              {/* Seção 5: Movimentações e Julgamentos */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm text-slate-500 uppercase tracking-wider">Movimentações e Julgamentos</h4>
                <div className="space-y-3">
                  <DetailItem label="Julgamentos" value={processoVisualizando.julgamentos} fullWidth />
                  <DetailItem label="1ª Movimentação" value={processoVisualizando.movimentacao_1} fullWidth />
                  <DetailItem label="2ª Movimentação" value={processoVisualizando.movimentacao_2} fullWidth />
                  <DetailItem label="3ª Movimentação" value={processoVisualizando.movimentacao_3} fullWidth />
                </div>
              </div>

              <div className="h-px bg-slate-100" />

              {/* Seção 6: Informações Adicionais */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <DetailItem label="Processo Digital" value={processoVisualizando.processo_digital ? 'Sim' : 'Não'} />
                <DetailItem label="Justiça Gratuita" value={processoVisualizando.justica_gratuita ? 'Sim' : 'Não'} />
                <DetailItem label="Tutela Antecipada" value={processoVisualizando.tutela_antecipada ? 'Sim' : 'Não'} />
                <DetailItem label="Termo Buscado" value={processoVisualizando.termo_buscado} />
                <DetailItem label="URL do Processo" value={processoVisualizando.url_processo ? <a href={processoVisualizando.url_processo} target="_blank" className="text-blue-600 hover:underline">Acessar link</a> : '-'} />
                <DetailItem label="Data Atualização (Crawler)" value={processoVisualizando.data_atualizacao_externa ? new Date(processoVisualizando.data_atualizacao_externa).toLocaleString('pt-BR') : '-'} />
              </div>
            </div>
          )}
          
          <div className="flex justify-end pt-4 mt-6 border-t">
            <Button onClick={() => setProcessoDetalhesOpen(false)}>Fechar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="flex items-center gap-2 mt-1">
        <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
        <span className="font-medium text-sm">{value || '-'}</span>
      </div>
    </div>
  )
}

function DetailItem({ label, value, bold = false, fullWidth = false }) {
  return (
    <div className={fullWidth ? "col-span-full" : ""}>
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">{label}</p>
      <div className={`text-sm ${bold ? "font-bold" : "font-medium"} text-slate-700 break-words`}>
        {value || '-'}
      </div>
    </div>
  )
}

function TextField({ label, value, onChange, disabled = false }) {
  return (
    <div>
      <Label>{label}</Label>
      <Input value={value ?? ''} onChange={e => onChange(e.target.value)} disabled={disabled} />
    </div>
  )
}

function NumberField({ label, value, onChange }) {
  return (
    <div>
      <Label>{label}</Label>
      <Input type="number" value={value ?? ''} onChange={e => onChange(e.target.value)} />
    </div>
  )
}

function DateField({ label, value, onChange, disabled = false }) {
  return (
    <div>
      <Label>{label}</Label>
      <Input type="date" value={toDateInput(value) || ''} onChange={e => onChange(e.target.value)} disabled={disabled} />
    </div>
  )
}

function SelectField({ label, value, onChange, options = [], disabled = false }) {
  return (
    <div>
      <Label>{label}</Label>
      {disabled ? (
        <div className="text-sm font-medium bg-slate-50 p-2 rounded border border-slate-200 h-10 flex items-center">
          {options.find(opt => opt.value === value)?.label || value || '-'}
        </div>
      ) : (
        <Select value={value || ''} onValueChange={onChange}>
          <SelectTrigger>
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            {options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  )
}

function BooleanField({ label, value, onChange }) {
  return (
    <div>
      <Label>{label}</Label>
      <Select value={value ? 'sim' : 'nao'} onValueChange={v => onChange(v === 'sim')}>
        <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="sim">Sim</SelectItem>
          <SelectItem value="nao">Nao</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}
