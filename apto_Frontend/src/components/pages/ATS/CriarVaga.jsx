import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  ArrowLeft, ArrowRight, Save, Check, Plus, X, Trash2, GripVertical, Search,
  Briefcase, FileText, BookOpen, Users, MapPin, Handshake, GitBranch,
  DollarSign, MessageSquare, ClipboardCheck, Globe, Heart, Info, Image, Building2
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useEmpresa } from '@/contexts/EmpresaContext'
import api from '@/lib/api'
import { toast } from 'sonner'

const STEPS = [
  { id: 1, title: 'Informações Básicas', icon: Briefcase },
  { id: 2, title: 'Descrição da Vaga', icon: FileText },
  { id: 3, title: 'Formação Acadêmica', icon: BookOpen },
  { id: 4, title: 'Experiência Profissional', icon: Users },
  { id: 5, title: 'Localização', icon: MapPin },
  { id: 6, title: 'Modelo de Contratação', icon: Handshake },
  { id: 7, title: 'Fluxo de Etapas', icon: GitBranch },
  { id: 8, title: 'Remuneração e Benefícios', icon: DollarSign },
  { id: 9, title: 'Roteiro de Entrevista', icon: MessageSquare, oculta: true },
  { id: 11, title: 'Idiomas', icon: Globe },
  { id: 12, title: 'Soft Skills', icon: Heart },
  { id: 13, title: 'Outras Informações', icon: Info },
  { id: 14, title: 'Personalizar Logotipo', icon: Image },
]

const BENEFICIOS_PADRAO = [
  'Vale Refeição', 'Vale Transporte', 'Plano de Saúde', 'Plano Odontológico',
  'Seguro de Vida', 'Auxílio Creche', 'PLR', 'Gympass', 'Vale Alimentação',
  'Home Office', 'Horário Flexível'
]

const SOFT_SKILLS_PADRAO = [
  'Liderança', 'Comunicação', 'Trabalho em Equipe', 'Proatividade',
  'Resiliência', 'Criatividade', 'Organização', 'Empatia',
  'Adaptabilidade', 'Pensamento Analítico'
]

export default function CriarVaga() {
  const navigate = useNavigate()
  const { id } = useParams()
  const { empresaSelecionada } = useEmpresa()
  const isEditing = !!id

  const [currentStep, setCurrentStep] = useState(1)
  const [saving, setSaving] = useState(false)
  const [fluxos, setFluxos] = useState([])
  const [unidades, setUnidades] = useState([])
  const [empresas, setEmpresas] = useState([])
  const [tags, setTags] = useState([])
  const [responsavelModalOpen, setResponsavelModalOpen] = useState(false)
  const [canalResponsavel, setCanalResponsavel] = useState('UNIDADE')
  const [buscaResponsavel, setBuscaResponsavel] = useState('')
  const [selecionadoResponsavelModal, setSelecionadoResponsavelModal] = useState(null)
  const [availableBeneficios, setAvailableBeneficios] = useState(BENEFICIOS_PADRAO)
  const [newBeneficio, setNewBeneficio] = useState('')
  const [availableSoftSkills, setAvailableSoftSkills] = useState(SOFT_SKILLS_PADRAO)
  const [newSoftSkill, setNewSoftSkill] = useState('')
  const [form, setForm] = useState({
    // Step 1 - Info Básicas
    titulo: '', area_atuacao: '', tipo_vaga: 'EXTERNA', codigo: '', unidade_id: '', tag_id: '',
    responsavel_tipo: 'EMPRESA', responsavel_id: '', vagas_disponiveis: '1',
    // Step 2 - Descrição
    descricao: '', responsabilidades: '', requisitos: '',
    // Step 3 - Formação
    nivel_escolaridade: '', cursos_relevantes: '',
    // Step 4 - Experiência
    anos_experiencia: '', experiencias_relevantes: '',
    // Step 5 - Localização
    regime_trabalho: 'PRESENCIAL', endereco: '', estado: '', cidade: '', empresa_filial_id: '',
    // Step 6 - Contratação
    tipo_contrato: 'CLT', jornada_trabalho: 'INTEGRAL', setor: '',
    // Step 7 - Fluxo
    fluxo_etapas_id: '', etapas_custom: [],
    // Step 8 - Remuneração
    salario_minimo: '', salario_maximo: '', margem_comissao: '', beneficios: [],
    // Step 9 - Roteiro
    roteiro_entrevista: [],
    // Step 11 - Idiomas
    idiomas: [],
    // Step 12 - Soft Skills
    soft_skills: [],
    // Step 13 - Outras Info
    data_publicacao: '', data_fechamento: '', justificativa_abertura: '',
    justificativa_fechamento: '', empresa_confidencial: false, status: 'EM_ANDAMENTO',
    // Step 14 - Logo
    logo_vaga_url: '',
  })

  useEffect(() => {
    console.log('[CriarVaga] useEffect: empresaSelecionada.id =', empresaSelecionada?.id)
    loadFluxos()
    loadUnidades()
    loadEmpresas()
    loadTags()
  }, [empresaSelecionada?.id])

  useEffect(() => {
    if (isEditing && id) {
      loadVaga()
    } else {
      setAvailableBeneficios(BENEFICIOS_PADRAO)
    }
  }, [id, isEditing, empresaSelecionada?.id])

  const loadFluxos = async () => {
    try {
      const filtros = {}
      if (empresaSelecionada?.id) {
        filtros.empresa_id = empresaSelecionada.id
      }
      const data = await api.getFluxosEtapas(filtros)
      setFluxos(Array.isArray(data) ? data : data?.fluxos || [])
    } catch (err) {
      console.error('Erro ao carregar fluxos:', err)
    }
  }

  const loadUnidades = async () => {
    try {
      const filtros = {}
      if (empresaSelecionada?.id) {
        filtros.empresa_id = empresaSelecionada.id
      }
      console.log('[CriarVaga] loadUnidades filtros:', filtros)
      const data = await api.getUnidades(filtros)
      console.log('[CriarVaga] loadUnidades raw data:', data)
      const unidadesData = Array.isArray(data)
        ? data
        : (data?.unidades || data?.empresas || [])
      console.log('[CriarVaga] loadUnidades result count:', unidadesData.length)
      if (unidadesData.length > 0) console.log('[CriarVaga] loadUnidades sample:', unidadesData.slice(0,3))
      setUnidades(unidadesData)
    } catch (err) {
      console.error('Erro ao carregar unidades:', err)
      setUnidades([])
    }
  }

  const loadEmpresas = async () => {
    try {
      const data = await api.getEmpresas()
      const empresasData = Array.isArray(data) ? data : data?.empresas || []
      console.log('[CriarVaga] loadEmpresas result count:', empresasData.length)
      if (empresasData.length > 0) console.log('[CriarVaga] loadEmpresas sample:', empresasData.slice(0,3))
      setEmpresas(empresasData)
    } catch (err) {
      console.error('Erro ao carregar empresas:', err)
      setEmpresas([])
    }
  }

  const loadTags = async () => {
    try {
      const data = await api.getTags()
      const tagsData = Array.isArray(data) ? data : data?.tags || []
      setTags(tagsData)
    } catch (err) {
      console.error('Erro ao carregar tags:', err)
      setTags([])
    }
  }

  const loadVaga = async () => {
    try {
      // Passar empresa_id como query param para o GET
      const queryParams = {}
      if (empresaSelecionada?.id) {
        queryParams.empresa_id = empresaSelecionada.id
      }
      const data = await api.getVaga(id, queryParams)
      console.log('📥 Dados recebidos do backend:', data)
      
      // Helper to parse JSON fields
      const parseJsonField = (value, defaultValue = []) => {
        if (!value) return defaultValue
        if (Array.isArray(value)) return value
        if (typeof value === 'string') {
          try {
            return JSON.parse(value)
          } catch (e) {
            console.warn('Failed to parse JSON:', value)
            return defaultValue
          }
        }
        return defaultValue
      }
      
      // Normalize data from backend
      const normalized = {
        // Step 1
        titulo: data.titulo || '',
        area_atuacao: data.area_atuacao || '',
        tipo_vaga: data.tipo_vaga || 'EXTERNA',
        codigo: data.codigo || '',
        unidade_id: data.unidade_id ? String(data.unidade_id) : '',
        responsavel_tipo: data.unidade_id ? 'UNIDADE' : 'EMPRESA',
        responsavel_id: data.unidade_id
          ? String(data.unidade_id)
          : (data.empresa_id ? String(data.empresa_id) : ''),
        // Step 2
        descricao: data.descricao || '',
        responsabilidades: data.responsabilidades || '',
        requisitos: data.requisitos || '',
        // Step 3
        nivel_escolaridade: data.nivel_escolaridade || '',
        cursos_relevantes: data.cursos_relevantes || '',
        // Step 4
        anos_experiencia: data.anos_experiencia !== null && data.anos_experiencia !== undefined ? String(data.anos_experiencia) : '',
        experiencias_relevantes: data.experiencias_relevantes || '',
        // Step 5
        regime_trabalho: data.regime_trabalho || 'PRESENCIAL',
        endereco: data.endereco || '',
        estado: data.estado || '',
        cidade: data.cidade || '',
        empresa_filial_id: data.empresa_filial_id ? String(data.empresa_filial_id) : (data.unidade_id ? String(data.unidade_id) : ''),
        // Step 6
        tipo_contrato: data.tipo_contrato || 'CLT',
        jornada_trabalho: data.jornada_trabalho || 'INTEGRAL',
        setor: data.setor || (Array.isArray(data.setores) && data.setores[0]?.setor_nome) || '',
        // Step 7
        fluxo_etapas_id: data.fluxo_etapas_id ? String(data.fluxo_etapas_id) : '',
        etapas_custom: [], // Frontend only
        vagas_disponiveis: data.vagas_disponiveis !== null && data.vagas_disponiveis !== undefined ? String(data.vagas_disponiveis) : '1',
        // Step 1b - Tags
        tag_id: (
          (Array.isArray(data.tags) && data.tags[0]?.id) ||
          (Array.isArray(data.tag_ids) && (data.tag_ids[0]?.id || data.tag_ids[0])) ||
          ''
        ).toString(),
        // Step 8
        salario_minimo: data.salario_minimo !== null && data.salario_minimo !== undefined ? String(data.salario_minimo) : '',
        salario_maximo: data.salario_maximo !== null && data.salario_maximo !== undefined ? String(data.salario_maximo) : '',
        margem_comissao: data.margem_comissao !== null && data.margem_comissao !== undefined ? String(data.margem_comissao) : '',
        beneficios: parseJsonField(data.beneficios, []),
        // Step 9 - Frontend only
        roteiro_entrevista: [],
        // Step 11
        idiomas: parseJsonField(data.idiomas, []),
        // Step 12
        soft_skills: parseJsonField(data.soft_skills, []),
        // Step 13
        data_publicacao: data.data_publicacao ? data.data_publicacao.split('T')[0] : '',
        data_fechamento: data.data_fechamento ? data.data_fechamento.split('T')[0] : '',
        justificativa_abertura: data.justificativa_abertura || '',
        justificativa_fechamento: data.justificativa_fechamento || '',
        empresa_confidencial: Boolean(data.empresa_confidencial),
        status: data.status || 'EM_ANDAMENTO',
        // Step 14
        logo_vaga_url: data.logo_vaga_url || '',
      }
      
      if (Array.isArray(normalized.beneficios)) {
        setAvailableBeneficios(prev => {
          const newBens = normalized.beneficios.filter(b => !prev.includes(b))
          return [...prev, ...newBens]
        })
      }
      
      if (Array.isArray(normalized.soft_skills)) {
        setAvailableSoftSkills(prev => {
          const newSkills = normalized.soft_skills.filter(s => !prev.includes(s))
          return [...prev, ...newSkills]
        })
      }
      
      console.log('✅ Dados normalizados para o form:', normalized)
      setForm(normalized)
    } catch (err) {
      console.error('Erro ao carregar vaga:', err)
      toast.error(`Erro ao carregar vaga: ${err.message || 'Erro desconhecido'}`)
    }
  }

  const updateForm = (field, value) => setForm(prev => ({ ...prev, [field]: value }))

  const abrirModalResponsavel = () => {
    const tipoAtual = form.responsavel_tipo || (form.unidade_id ? 'UNIDADE' : 'EMPRESA')
    const idAtual = form.responsavel_id || form.unidade_id || ''

    setCanalResponsavel(tipoAtual)
    setBuscaResponsavel('')
    setSelecionadoResponsavelModal(
      idAtual
        ? { tipo: tipoAtual, id: String(idAtual) }
        : null
    )
    setResponsavelModalOpen(true)
  }

  const confirmarResponsavelSelecionado = () => {
    if (!selecionadoResponsavelModal) {
      updateForm('responsavel_tipo', 'EMPRESA')
      updateForm('responsavel_id', '')
      updateForm('unidade_id', '')
      setResponsavelModalOpen(false)
      return
    }

    updateForm('responsavel_tipo', selecionadoResponsavelModal.tipo)
    updateForm('responsavel_id', selecionadoResponsavelModal.id)

    if (selecionadoResponsavelModal.tipo === 'UNIDADE') {
      updateForm('unidade_id', selecionadoResponsavelModal.id)
    } else {
      updateForm('unidade_id', '')
    }

    setResponsavelModalOpen(false)
  }

  const getResponsavelLabel = () => {
    if (!form.responsavel_id) return 'Não definido'

    if (form.responsavel_tipo === 'UNIDADE') {
      const unidade = unidades.find((u) => String(u.id) === String(form.responsavel_id))
      return unidade ? `Unidade: ${unidade.nome}` : `Unidade ID #${form.responsavel_id}`
    }

    const empresa = empresas.find((e) => String(e.id) === String(form.responsavel_id))
    return empresa ? `Empresa: ${empresa.nome}` : `Empresa ID #${form.responsavel_id}`
  }

  const handleSave = async (advance = false) => {
    try {
      setSaving(true)
      const payload = { ...form }
      
      console.log('📤 Dados do form antes de processar:', payload)
      
      // Clean up empty strings to null
      Object.keys(payload).forEach(k => {
        if (payload[k] === '') payload[k] = null
      })
      
      // Convert numeric fields
      if (payload.salario_minimo) payload.salario_minimo = parseFloat(payload.salario_minimo)
      if (payload.salario_maximo) payload.salario_maximo = parseFloat(payload.salario_maximo)
      if (payload.margem_comissao) payload.margem_comissao = parseFloat(payload.margem_comissao)
      if (payload.anos_experiencia) payload.anos_experiencia = parseInt(payload.anos_experiencia)
      if (payload.fluxo_etapas_id) payload.fluxo_etapas_id = parseInt(payload.fluxo_etapas_id)

      if (payload.responsavel_tipo === 'UNIDADE' && payload.responsavel_id) {
        payload.unidade_id = parseInt(payload.responsavel_id, 10)
      } else {
        payload.unidade_id = null
      }

      if (payload.responsavel_tipo === 'EMPRESA' && payload.responsavel_id) {
        payload.empresa_id = parseInt(payload.responsavel_id, 10)
      } else if (payload.responsavel_tipo === 'EMPRESA' && empresaSelecionada?.id) {
        // Se for EMPRESA mas não selecionou responsável, usa empresa do contexto
        payload.empresa_id = empresaSelecionada.id
      }

      // Send a single selected tag as tag_ids list for backend compatibility.
      payload.tag_ids = payload.tag_id ? [parseInt(payload.tag_id, 10)] : null
      delete payload.tag_id
      delete payload.responsavel_tipo
      delete payload.responsavel_id

      // Convert arrays to JSON strings for backend storage
      if (Array.isArray(payload.beneficios)) {
        payload.beneficios = payload.beneficios.length > 0 ? JSON.stringify(payload.beneficios) : null
      }
      if (Array.isArray(payload.idiomas)) {
        payload.idiomas = payload.idiomas.length > 0 ? JSON.stringify(payload.idiomas) : null
      }
      if (Array.isArray(payload.soft_skills)) {
        payload.soft_skills = payload.soft_skills.length > 0 ? JSON.stringify(payload.soft_skills) : null
      }
      
      // Remove frontend-only fields not in backend model
      delete payload.etapas_custom
      delete payload.roteiro_entrevista

      console.log('📮 Payload enviado para API:', payload)

      if (isEditing) {
        const queryParams = {}
        await api.updateVaga(id, payload, queryParams)
        console.log('✅ Vaga atualizada com sucesso!')
        // Recarregar dados após salvar
        await loadVaga()
        if (advance) {
          nextStep()
        } else {
          navigate('/ats/vagas')
        }
      } else {
        const result = await api.createVaga(payload)
        console.log('✅ Vaga criada com sucesso:', result)
        if (result?.vaga?.id) {
          navigate(`/ats/vagas/${result.vaga.id}`)
        } else {
          navigate('/ats/vagas')
        }
      }
    } catch (err) {
      console.error('❌ Erro ao salvar vaga:', err)
      const msg = err?.data?.erro || err?.message || 'Erro desconhecido ao salvar vaga.'
      toast.error(`Erro ao salvar: ${msg}`)
    } finally {
      setSaving(false)
    }
  }

  const visibleSteps = STEPS.filter(s => !s.oculta)

  const nextStep = () => {
    // Pular steps ocultos do atual pro próximo
    let nextIdx = STEPS.findIndex(s => s.id === currentStep) + 1;
    while(nextIdx < STEPS.length && STEPS[nextIdx].oculta) {
      nextIdx++;
    }
    if (nextIdx < STEPS.length) {
      setCurrentStep(STEPS[nextIdx].id);
    }
  }

  const prevStep = () => {
    // Voltar steps ocultos
    let prevIdx = STEPS.findIndex(s => s.id === currentStep) - 1;
    while(prevIdx >= 0 && STEPS[prevIdx].oculta) {
      prevIdx--;
    }
    if (prevIdx >= 0) {
      setCurrentStep(STEPS[prevIdx].id);
    }
  }

  // Add roteiro question
  const addPerguntaRoteiro = () => {
    updateForm('roteiro_entrevista', [
      ...form.roteiro_entrevista,
      { pergunta: '', tipo: 'TEXTO_LIVRE' }
    ])
  }

  // Add idioma
  const addIdioma = () => {
    updateForm('idiomas', [...form.idiomas, { idioma: '', nivel: 'BASICO' }])
  }

  // Selecionar unidade e preencher localidade
  const handleSelecionarUnidade = (unidadeId) => {
    if (!unidadeId || unidadeId === 'manual') {
      updateForm('empresa_filial_id', '')
      return
    }

    const unidade = unidades.find(u => String(u.id) === String(unidadeId))
    if (unidade) {
      updateForm('cidade', unidade.cidade || '')
      updateForm('estado', unidade.estado || '')
      updateForm('endereco', unidade.endereco ? `${unidade.endereco}${unidade.bairro ? `, ${unidade.bairro}` : ''}` : '')
      updateForm('empresa_filial_id', unidade.id)
    }
  }

  const toggleBeneficio = (b) => {
    const current = form.beneficios || []
    if (current.includes(b)) {
      updateForm('beneficios', current.filter(x => x !== b))
    } else {
      updateForm('beneficios', [...current, b])
    }
  }

  const handleAddBeneficio = () => {
    const val = newBeneficio.trim()
    if (!val) return
    if (!availableBeneficios.includes(val)) {
      setAvailableBeneficios(prev => [...prev, val])
    }
    const current = form.beneficios || []
    if (!current.includes(val)) {
      updateForm('beneficios', [...current, val])
    }
    setNewBeneficio('')
  }

  const handleAddSoftSkill = () => {
    const val = newSoftSkill.trim()
    if (!val) return
    if (!availableSoftSkills.includes(val)) {
      setAvailableSoftSkills(prev => [...prev, val])
    }
    const current = form.soft_skills || []
    if (!current.includes(val)) {
      updateForm('soft_skills', [...current, val])
    }
    setNewSoftSkill('')
  }

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Título da Vaga *</Label>
                <Input value={form.titulo} onChange={e => updateForm('titulo', e.target.value)} placeholder="Ex: Desenvolvedor Full Stack" />
              </div>
              <div>
                <Label>Código da Vaga</Label>
                <Input value={form.codigo} onChange={e => updateForm('codigo', e.target.value)} placeholder="Ex: DEV-2026-001" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Área de Atuação</Label>
                <Input value={form.area_atuacao} onChange={e => updateForm('area_atuacao', e.target.value)} placeholder="Ex: Tecnologia" />
              </div>
              <div>
                <Label>Número de Vagas</Label>
                <Input
                  type="number"
                  min="1"
                  value={form.vagas_disponiveis}
                  onChange={e => updateForm('vagas_disponiveis', e.target.value)}
                  placeholder="Ex: 2"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Tipo</Label>
                <Select value={form.tipo_vaga} onValueChange={v => updateForm('tipo_vaga', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EXTERNA">Externa</SelectItem>
                    <SelectItem value="INTERNA">Interna</SelectItem>
                    <SelectItem value="AMBAS">Ambas</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Responsável da Vaga</Label>
              <div className="relative mt-2 cursor-pointer" onClick={abrirModalResponsavel}>
                <Input
                  value={getResponsavelLabel()}
                  readOnly
                  className="pr-10 cursor-pointer"
                  placeholder="Clique para buscar responsável..."
                />
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Selecione de qual canal virá a responsabilidade da vaga: Empresa ou Unidade.
              </p>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Grupo de Tag</Label>
                {tags.length === 0 && (
                  <Link to="/ats/tags" className="text-xs underline text-muted-foreground">Criar grupo</Link>
                )}
              </div>
              <Select value={form.tag_id || 'none'} onValueChange={v => updateForm('tag_id', v === 'none' ? '' : v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione uma tag" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Não selecionar</SelectItem>
                  {tags.map((tag) => (
                    <SelectItem key={tag.id} value={String(tag.id)}>{tag.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )

      case 2:
        return (
          <div className="space-y-4">
            <div>
              <Label>Descrição Detalhada da Vaga</Label>
              <Textarea value={form.descricao} onChange={e => updateForm('descricao', e.target.value)} rows={6} placeholder="Descrição completa da vaga..." />
            </div>
            <div>
              <Label>Responsabilidades</Label>
              <Textarea value={form.responsabilidades} onChange={e => updateForm('responsabilidades', e.target.value)} rows={4} placeholder="Liste as responsabilidades do cargo..." />
            </div>
            <div>
              <Label>Requisitos</Label>
              <Textarea value={form.requisitos} onChange={e => updateForm('requisitos', e.target.value)} rows={4} placeholder="Liste os requisitos para a vaga..." />
            </div>
          </div>
        )

      case 3:
        return (
          <div className="space-y-4">
            <div>
              <Label>Nível de Escolaridade</Label>
              <Select value={form.nivel_escolaridade || 'none'} onValueChange={v => updateForm('nivel_escolaridade', v === 'none' ? '' : v)}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Não informar</SelectItem>
                  <SelectItem value="FUNDAMENTAL">Fundamental</SelectItem>
                  <SelectItem value="MEDIO">Ensino Médio</SelectItem>
                  <SelectItem value="TECNICO">Técnico</SelectItem>
                  <SelectItem value="SUPERIOR_INCOMPLETO">Superior Incompleto</SelectItem>
                  <SelectItem value="SUPERIOR_COMPLETO">Superior Completo</SelectItem>
                  <SelectItem value="POS_GRADUACAO">Pós-Graduação</SelectItem>
                  <SelectItem value="MESTRADO">Mestrado</SelectItem>
                  <SelectItem value="DOUTORADO">Doutorado</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Cursos Relevantes</Label>
              <Textarea value={form.cursos_relevantes} onChange={e => updateForm('cursos_relevantes', e.target.value)} rows={3} placeholder="Ex: Engenharia de Software, Ciência da Computação..." />
            </div>
          </div>
        )

      case 4:
        return (
          <div className="space-y-4">
            <div>
              <Label>Meses de Experiência Mínima</Label>
              <Input type="number" value={form.anos_experiencia} onChange={e => updateForm('anos_experiencia', e.target.value)} placeholder="Ex: 24" />
            </div>
            <div>
              <Label>Descrição da Experiência Desejada</Label>
              <Textarea value={form.experiencias_relevantes} onChange={e => updateForm('experiencias_relevantes', e.target.value)} rows={4} placeholder="Descreva a experiência profissional desejada..." />
            </div>
          </div>
        )

      case 5:
        return (
          <div className="space-y-4">
            <div>
              <Label>Selecionar da Empresa / Unidade</Label>
              <Select value={form.empresa_filial_id ? String(form.empresa_filial_id) : undefined} onValueChange={handleSelecionarUnidade}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolher localidade pré-cadastrada..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="manual" disabled>Preencher manualmente</SelectItem>
                  {unidades.map(u => {
                    const tipoLabel = u.tipo || (u.empresa_pai_id || u.is_filial ? 'FILIAL' : 'MATRIZ')
                    return (
                      <SelectItem key={u.id} value={String(u.id)}>{`${u.nome} (${tipoLabel}) — ${u.cidade || 'Sem cidade'}`}</SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">Selecione uma filial ou unidade vinculada à empresa selecionada para preencher o endereço automaticamente.</p>
            </div>

            <Separator />

            <div>
              <Label>Regime de Trabalho</Label>
              <Select value={form.regime_trabalho} onValueChange={v => updateForm('regime_trabalho', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="PRESENCIAL">Presencial</SelectItem>
                  <SelectItem value="HIBRIDO">Híbrido</SelectItem>
                  <SelectItem value="HOME_OFFICE">Home Office</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Cidade</Label>
                <Input value={form.cidade} onChange={e => updateForm('cidade', e.target.value)} placeholder="Ex: São Paulo" />
              </div>
              <div>
                <Label>Estado (UF)</Label>
                <Input
                  value={form.estado}
                  onChange={e => updateForm('estado', e.target.value.toUpperCase().slice(0, 2))}
                  placeholder="Ex: SP"
                  maxLength={2}
                />
              </div>
            </div>
            <div>
              <Label>Endereço</Label>
              <Input value={form.endereco} onChange={e => updateForm('endereco', e.target.value)} placeholder="Ex: Av. Paulista, 1000 - São Paulo, SP" />
            </div>
          </div>
        )

      case 6:
        return (
          <div className="space-y-4">
            <div>
              <Label>Tipo de Contrato</Label>
              <Select value={form.tipo_contrato} onValueChange={v => updateForm('tipo_contrato', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CLT">CLT</SelectItem>
                  <SelectItem value="PJ">PJ</SelectItem>
                  <SelectItem value="ESTAGIO">Estágio</SelectItem>
                  <SelectItem value="TEMPORARIO">Temporário</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Jornada de Trabalho</Label>
              <Select value={form.jornada_trabalho} onValueChange={v => updateForm('jornada_trabalho', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="INTEGRAL">Integral</SelectItem>
                  <SelectItem value="PARCIAL">Parcial</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Setor / Departamento</Label>
              <Input value={form.setor} onChange={e => updateForm('setor', e.target.value)} placeholder="Ex: Tecnologia" />
            </div>
          </div>
        )

      case 7:
        return (
          <div className="space-y-4">
            <div>
              <Label>Selecionar Fluxo Cadastrado</Label>
              <Select value={form.fluxo_etapas_id?.toString() || 'none'} onValueChange={v => updateForm('fluxo_etapas_id', v === 'none' ? '' : v)}>
                <SelectTrigger><SelectValue placeholder="Selecione um fluxo..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {fluxos.map(f => {
                    const idParaBusca = f.empresa_filial_id || f.empresa_id;
                    const empresa = empresas.find(e => String(e.id) === String(idParaBusca)) || 
                                    unidades.find(u => String(u.id) === String(idParaBusca));
                    const empresaNome = empresa ? (empresa.nome_fantasia || empresa.nome) : `Empresa #${idParaBusca}`;
                    return (
                      <SelectItem key={f.id} value={f.id.toString()}>
                        {f.nome} ({empresaNome})
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">Selecione um fluxo de etapas para esta vaga</p>
            </div>
          </div>
        )

      case 8:
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Salário Mínimo (R$)</Label>
                <Input type="number" value={form.salario_minimo} onChange={e => updateForm('salario_minimo', e.target.value)} placeholder="Ex: 5000" />
              </div>
              <div>
                <Label>Salário Máximo (R$)</Label>
                <Input type="number" value={form.salario_maximo} onChange={e => updateForm('salario_maximo', e.target.value)} placeholder="Ex: 8000" />
              </div>
            </div>
            <div>
              <Label>Margem de Comissão (%)</Label>
              <Input type="number" step="0.1" value={form.margem_comissao} onChange={e => updateForm('margem_comissao', e.target.value)} placeholder="Ex: 5" />
            </div>
            <Separator />
            <div>
              <Label className="mb-3 block">Benefícios</Label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
                {availableBeneficios.map((b) => (
                  <div key={b} className="flex items-center space-x-2">
                    <Checkbox
                      id={`ben-${b}`}
                      checked={(form.beneficios || []).includes(b)}
                      onCheckedChange={() => toggleBeneficio(b)}
                    />
                    <label htmlFor={`ben-${b}`} className="text-sm cursor-pointer">{b}</label>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 max-w-xs mt-3">
                <Input
                  value={newBeneficio}
                  onChange={e => setNewBeneficio(e.target.value)}
                  placeholder="Novo benefício..."
                  className="h-9"
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddBeneficio()
                    }
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddBeneficio}
                  className="bg-[#483434] hover:bg-[#3A2828] text-white shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        )

      case 9:
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Roteiro de Entrevista</Label>
              <Button type="button" variant="outline" size="sm" className="gap-1" onClick={addPerguntaRoteiro}>
                <Plus className="w-3 h-3" /> Adicionar Pergunta
              </Button>
            </div>
            {form.roteiro_entrevista.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma pergunta adicionada ao roteiro.</p>
            )}
            {form.roteiro_entrevista.map((p, idx) => (
              <div key={idx} className="p-3 border rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Pergunta {idx + 1}</span>
                  <Button type="button" variant="ghost" size="sm" onClick={() => {
                    updateForm('roteiro_entrevista', form.roteiro_entrevista.filter((_, i) => i !== idx))
                  }}>
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                </div>
                <Input placeholder="Digite a pergunta..." value={p.pergunta} onChange={e => {
                  const updated = [...form.roteiro_entrevista]
                  updated[idx].pergunta = e.target.value
                  updateForm('roteiro_entrevista', updated)
                }} />
                <Select value={p.tipo} onValueChange={v => {
                  const updated = [...form.roteiro_entrevista]
                  updated[idx].tipo = v
                  updateForm('roteiro_entrevista', updated)
                }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TEXTO_LIVRE">Texto Livre</SelectItem>
                    <SelectItem value="SIM_NAO">Sim/Não</SelectItem>
                    <SelectItem value="MULTIPLA_ESCOLHA">Múltipla Escolha</SelectItem>
                    <SelectItem value="ENVIO_ARQUIVO">Envio de Arquivo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        )

      case 11:
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Idiomas Requeridos</Label>
              <Button type="button" variant="outline" size="sm" className="gap-1" onClick={addIdioma}>
                <Plus className="w-3 h-3" /> Adicionar Idioma
              </Button>
            </div>
            {form.idiomas.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhum idioma adicionado.</p>
            )}
            {form.idiomas.map((item, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <Input placeholder="Ex: Inglês" value={item.idioma} className="flex-1" onChange={e => {
                  const updated = [...form.idiomas]
                  updated[idx].idioma = e.target.value
                  updateForm('idiomas', updated)
                }} />
                <Select value={item.nivel} onValueChange={v => {
                  const updated = [...form.idiomas]
                  updated[idx].nivel = v
                  updateForm('idiomas', updated)
                }}>
                  <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BASICO">Básico</SelectItem>
                    <SelectItem value="INTERMEDIARIO">Intermediário</SelectItem>
                    <SelectItem value="AVANCADO">Avançado</SelectItem>
                    <SelectItem value="FLUENTE">Fluente</SelectItem>
                    <SelectItem value="NATIVO">Nativo</SelectItem>
                  </SelectContent>
                </Select>
                <Button type="button" variant="ghost" size="sm" onClick={() => {
                  updateForm('idiomas', form.idiomas.filter((_, i) => i !== idx))
                }}>
                  <Trash2 className="w-4 h-4 text-red-500" />
                </Button>
              </div>
            ))}
          </div>
        )

      case 12:
        return (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Avaliação comportamental - DISC e outras metodologias.</p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
              {availableSoftSkills.map((skill) => (
                <div key={skill} className="flex items-center space-x-2">
                  <Checkbox
                    id={`skill-${skill}`}
                    checked={(form.soft_skills || []).includes(skill)}
                    onCheckedChange={(checked) => {
                      if (checked) updateForm('soft_skills', [...(form.soft_skills || []), skill])
                      else updateForm('soft_skills', (form.soft_skills || []).filter(s => s !== skill))
                    }}
                  />
                  <label htmlFor={`skill-${skill}`} className="text-sm cursor-pointer">{skill}</label>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 max-w-xs mt-3">
              <Input
                value={newSoftSkill}
                onChange={e => setNewSoftSkill(e.target.value)}
                placeholder="Nova competência..."
                className="h-9"
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddSoftSkill()
                  }
                }}
              />
              <Button
                type="button"
                size="sm"
                onClick={handleAddSoftSkill}
                className="bg-[#483434] hover:bg-[#3A2828] text-white shrink-0"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )

      case 13:
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Data de Publicação</Label>
                <Input type="date" value={form.data_publicacao} onChange={e => updateForm('data_publicacao', e.target.value)} />
              </div>
              <div>
                <Label>Data de Fechamento</Label>
                <Input type="date" value={form.data_fechamento} onChange={e => updateForm('data_fechamento', e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Status da Vaga</Label>
              <Select value={form.status || 'EM_ANDAMENTO'} onValueChange={v => updateForm('status', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="EM_ANDAMENTO">Em Andamento</SelectItem>
                  <SelectItem value="PAUSADA">Pausada</SelectItem>
                  <SelectItem value="CONCLUIDA">Concluída</SelectItem>
                  <SelectItem value="CANCELADA">Cancelada</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">Define o status atual da vaga no processo de recrutamento</p>
            </div>
            <div>
              <Label>Justificativa de Abertura</Label>
              <Textarea value={form.justificativa_abertura} onChange={e => updateForm('justificativa_abertura', e.target.value)} rows={3} placeholder="Motivo da abertura da vaga..." />
            </div>
            <div>
              <Label className="flex items-center gap-1">
                Justificativa de Fechamento da Vaga
                {['CONCLUIDA', 'CANCELADA', 'PAUSADA'].includes(form.status) && <span className="text-red-500">*</span>}
              </Label>
              <Textarea 
                value={form.justificativa_fechamento} 
                onChange={e => updateForm('justificativa_fechamento', e.target.value)} 
                rows={3} 
                placeholder="Descreva o motivo do encerramento ou pausa da vaga (se houver)..." 
                className={(['CONCLUIDA', 'CANCELADA', 'PAUSADA'].includes(form.status) && !form.justificativa_fechamento?.trim()) ? 'border-amber-400 focus:ring-amber-400' : ''}
              />
              {['CONCLUIDA', 'CANCELADA', 'PAUSADA'].includes(form.status) && (
                <p className="text-xs text-amber-600 mt-1">Obrigatório para o status atual da vaga.</p>
              )}
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="confidencial"
                checked={form.empresa_confidencial}
                onCheckedChange={v => updateForm('empresa_confidencial', v)}
              />
              <label htmlFor="confidencial" className="text-sm cursor-pointer">Empresa Confidencial (não exibir nome da empresa na publicação)</label>
            </div>
          </div>
        )

      case 14:
        return (
          <div className="space-y-4">
            <div>
              <Label>URL do Logotipo</Label>
              <Input value={form.logo_vaga_url} onChange={e => updateForm('logo_vaga_url', e.target.value)} placeholder="https://..." />
            </div>
            {form.logo_vaga_url && (
              <div className="border rounded-lg p-4">
                <p className="text-sm text-muted-foreground mb-2">Preview:</p>
                <img src={form.logo_vaga_url} alt="Logo da vaga" className="max-w-[200px] max-h-[100px] object-contain" onError={e => e.target.style.display = 'none'} />
              </div>
            )}
          </div>
        )

      default:
        return null
    }
  }

  const empresasFiltradas = empresas.filter((empresa) => {
    const termo = buscaResponsavel.trim().toLowerCase()
    if (!termo) return true
    const nome = (empresa.nome || '').toLowerCase()
    const cnpj = (empresa.cnpj || '').toLowerCase()
    return nome.includes(termo) || cnpj.includes(termo)
  })

  const unidadesFiltradas = unidades.filter((u) => {
    const termo = buscaResponsavel.trim().toLowerCase()
    if (!termo) return true
    return (u.nome || '').toLowerCase().includes(termo)
  })

  const itensResponsavel = canalResponsavel === 'EMPRESA' ? empresasFiltradas : unidadesFiltradas

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link to="/ats/vagas">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Voltar
          </Button>
        </Link>
        <h1 className="text-3xl font-bold">{isEditing ? 'Editar Vaga' : 'Criar Nova Vaga'}</h1>
      </div>

      {/* Stepper Moderno e Compacto */}
      {(() => {
        const currentStepIndex = visibleSteps.findIndex(s => s.id === currentStep)
        const progressPercent = Math.round(((currentStepIndex + 1) / visibleSteps.length) * 100)
        const currentStepObj = STEPS.find(s => s.id === currentStep)

        return (
          <Card className="border shadow-xs bg-white">
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#483434] text-white">
                    Passo {currentStepIndex + 1} de {visibleSteps.length}
                  </span>
                  <h2 className="text-sm font-bold text-foreground">
                    {currentStepObj?.title}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Progresso</span>
                  <Badge variant="outline" className="text-xs font-semibold">
                    {progressPercent}%
                  </Badge>
                </div>
              </div>

              <Progress value={progressPercent} className="h-2 bg-slate-100" />

              {/* Lista rolável de etapas para acesso rápido */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 [scrollbar-width:thin]">
                {visibleSteps.map((step, idx) => {
                  const Icon = step.icon
                  const isActive = currentStep === step.id
                  const isCompleted = step.id < currentStep

                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setCurrentStep(step.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-all ${
                        isActive
                          ? 'bg-[#483434] text-white shadow-xs'
                          : isCompleted
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                      title={step.title}
                    >
                      {isCompleted ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Icon className="w-3.5 h-3.5 opacity-80" />
                      )}
                      <span>{idx + 1}. {step.title}</span>
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        )
      })()}

      {/* Form Content */}
      <Card className="border-0 shadow-md">
        <CardHeader className="bg-gradient-to-r from-[#483434]/10 to-[#483434]/10 border-b border-[#483434]/10">
          <div className="flex items-center gap-3">
            {STEPS.find(s => s.id === currentStep)?.icon && React.createElement(STEPS.find(s => s.id === currentStep).icon, {
              className: 'w-6 h-6 text-[#483434]'
            })}
            <div>
              <CardTitle className="text-[#483434]">
                {currentStep}. {STEPS.find(s => s.id === currentStep)?.title}
              </CardTitle>
              <p className="text-sm text-gray-500 mt-1">
                Passo {visibleSteps.findIndex(s => s.id === currentStep) + 1} de {visibleSteps.length}
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          {renderStep()}
        </CardContent>
      </Card>

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between gap-4 p-6 bg-white rounded-lg shadow-md border border-gray-100">
        <Button 
          variant="outline" 
          onClick={prevStep} 
          disabled={currentStep === 1 || saving}
          className="gap-2 border-gray-300 hover:bg-gray-50"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </Button>
        
        <div className="flex-1 flex items-center justify-center text-sm text-gray-500 font-medium">
          Etapa {visibleSteps.findIndex(s => s.id === currentStep) + 1} de {visibleSteps.length}
        </div>

        <div className="flex gap-3">
          <Button 
            variant="outline" 
            onClick={() => handleSave(false)} 
            disabled={saving}
            className="gap-2 border-[#483434] text-[#483434] hover:bg-[#483434]/5"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : 'Salvar'}
          </Button>
          
          {visibleSteps.findIndex(s => s.id === currentStep) < visibleSteps.length - 1 ? (
            <Button 
              onClick={() => handleSave(true)} 
              disabled={saving}
              className="gap-2 bg-[#483434] hover:bg-[#483434]"
            >
              {saving ? 'Salvando...' : 'Próximo'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button 
              onClick={() => handleSave(false)} 
              disabled={saving}
              className="gap-2 bg-green-600 hover:bg-green-700"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Finalizando...' : 'Finalizar Vaga'}
            </Button>
          )}
        </div>
      </div>

      <Dialog open={responsavelModalOpen} onOpenChange={setResponsavelModalOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Selecionar Responsável da Vaga</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button
                type="button"
                variant={canalResponsavel === 'EMPRESA' ? 'default' : 'outline'}
                className="justify-start gap-2"
                onClick={() => {
                  setCanalResponsavel('EMPRESA')
                  setBuscaResponsavel('')
                }}
              >
                <Building2 className="w-4 h-4" />
                Canal Empresa
              </Button>
              <Button
                type="button"
                variant={canalResponsavel === 'UNIDADE' ? 'default' : 'outline'}
                className="justify-start gap-2"
                onClick={() => {
                  setCanalResponsavel('UNIDADE')
                  setBuscaResponsavel('')
                }}
              >
                <MapPin className="w-4 h-4" />
                Canal Unidade
              </Button>
            </div>

            <div>
              <Label>Busca dinâmica</Label>
              <Input
                value={buscaResponsavel}
                onChange={(e) => setBuscaResponsavel(e.target.value)}
                placeholder={canalResponsavel === 'EMPRESA' ? 'Buscar empresa por nome ou CNPJ...' : 'Buscar unidade por nome...'}
              />
            </div>

            <div className="border rounded-md max-h-80 overflow-y-auto">
              {itensResponsavel.length === 0 ? (
                <p className="text-sm text-muted-foreground p-4">Nenhum resultado encontrado.</p>
              ) : (
                itensResponsavel.map((item) => {
                  const itemId = String(item.id)
                  const isSelected =
                    selecionadoResponsavelModal?.id === itemId &&
                    selecionadoResponsavelModal?.tipo === canalResponsavel

                  const tipoLabel = item.tipo || (item.empresa_pai_id || item.is_filial ? 'FILIAL' : (item.tipo ? item.tipo : 'MATRIZ'))
                  return (
                    <button
                      key={`${canalResponsavel}-${itemId}`}
                      type="button"
                      className={`w-full text-left p-3 border-b last:border-b-0 transition-colors ${
                        isSelected ? 'bg-[#483434]/10' : 'hover:bg-muted/40'
                      }`}
                      onClick={() => setSelecionadoResponsavelModal({ tipo: canalResponsavel, id: itemId })}
                    >
                      <p className="font-medium text-sm">{item.nome}{item.tipo || item.empresa_pai_id ? ` (${tipoLabel})` : ''}</p>
                      <p className="text-xs text-muted-foreground">ID: {item.id}</p>
                    </button>
                  )
                })
              )}
            </div>

            <div className="flex justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSelecionadoResponsavelModal(null)
                  updateForm('responsavel_tipo', 'EMPRESA')
                  updateForm('responsavel_id', '')
                  updateForm('unidade_id', '')
                  setResponsavelModalOpen(false)
                }}
              >
                Limpar seleção
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setResponsavelModalOpen(false)}>
                  Cancelar
                </Button>
                <Button type="button" onClick={confirmarResponsavelSelecionado}>
                  Confirmar seleção
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
