import React, { useState, useEffect, useRef } from 'react';
import { 
  UserCircle, 
  Mail, 
  Phone, 
  Calendar, 
  MapPin, 
  Info, 
  ChevronRight, 
  AlertCircle,
  CheckCircle2,
  X,
  ArrowLeft,
  ArrowRight,
  Save,
  Globe,
  Briefcase,
  Link as LinkIcon,
  Trash2,
  Plus,
  GraduationCap,
  Building2,
  Star,
  Upload,
  XCircle
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { useNavigate } from 'react-router-dom';
import api from '@/lib/api';
import GoogleTranslate from '@/components/GoogleTranslate';
import TesteComportamentalSecao from './Portal/Perfil/TesteComportamentalSecao';
import { parseTesteComportamental, calculateProfileStrength } from '@/utils/profileUtils';
import { toDateInputValue } from '@/utils/dateUtils';

const SECTION_ORDER = ['sobre', 'experiencia', 'formacao', 'competencias', 'teste_comportamental'];

export default function CurriculoWizard({ candidato, onUpdate }) {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [enderecoBloqueado, setEnderecoBloqueado] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [activeSection, setActiveSection] = useState('sobre');
  const [loadingPdf, setLoadingPdf] = useState(false);
  const fileInputRef = useRef(null);
  
  const [formData, setFormData] = useState({
    nome: candidato?.nome || '',
    email: candidato?.email || '',
    email_secundario: candidato?.email_secundario || '',
    cpf: candidato?.cpf || '',
    telefone: candidato?.telefone || '',
    data_nascimento: toDateInputValue(candidato?.data_nascimento),
    estado_civil: candidato?.estado_civil || '',
    nacionalidade: candidato?.nacionalidade || '',
    linkedin: candidato?.linkedin || '',
    github: candidato?.github || '',
    portfolio: candidato?.portfolio || '',
    nivel_escolaridade: candidato?.nivel_escolaridade || '',
    anos_experiencia: candidato?.anos_experiencia || '',
    pretensao_salarial: candidato?.pretensao_salarial || '',
    modalidade_trabalho: candidato?.modalidade_trabalho || '',
    tipo_contratacao: candidato?.tipo_contratacao || '',
    endereco: candidato?.endereco || '',
    numero: candidato?.numero || '',
    cidade: candidato?.cidade || '',
    estado: candidato?.estado || '',
    cep: candidato?.cep || '',
    possui_deficiencia: candidato?.possui_deficiencia || false,
    sexo: candidato?.sexo || '',
    raca_cor: candidato?.raca_cor || '',
    orientacao_sexual: candidato?.orientacao_sexual || '',
    identidade_genero: candidato?.identidade_genero || '',
    banco_talentos: candidato?.banco_talentos || false,
    cnh: candidato?.cnh || '',
    disponibilidade_inicio: candidato?.disponibilidade_inicio || '',
    teste_comportamental: parseTesteComportamental(candidato?.teste_comportamental),
  });

  const [experiencias, setExperiencias] = useState(
    Array.isArray(candidato?.experiencias) ? candidato.experiencias : []
  );
  const [escolaridade, setEscolaridade] = useState(
    Array.isArray(candidato?.escolaridade) ? candidato.escolaridade : []
  );
  const [competencias, setCompetencias] = useState(
    Array.isArray(candidato?.competencias) ? candidato.competencias : []
  );

  const [hasChanges, setHasChanges] = useState(false);
  const isPersonalDataFilled = Boolean(
    formData.nome?.trim() && 
    formData.cpf?.trim() && 
    formData.telefone?.trim() && 
    formData.data_nascimento
  );
  const isPatFilled = (formData.teste_comportamental?.parte1?.length || 0) >= 10 && (formData.teste_comportamental?.parte2?.length || 0) >= 10;
  const canSave = isPersonalDataFilled && isPatFilled;


  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  // Monitor changes in PAT to warn user before leaving
  useEffect(() => {
    if (activeSection === 'teste_comportamental' && isPatFilled) {
      // If we are in PAT and it's filled but not saved (button not clicked)
      setHasChanges(true);
    } else {
      setHasChanges(false);
    }
  }, [formData.teste_comportamental, activeSection, isPatFilled]);

  // Monitor changes in PAT to warn user before leaving
  useEffect(() => {
    // If we are in PAT section, we always consider it "dirty" to prevent accidental exit
    if (activeSection === 'teste_comportamental') {
      setHasChanges(true);
    } else {
      setHasChanges(false);
    }
  }, [activeSection]);

  // Handle browser close/refresh
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (hasChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasChanges]);

  // Manual interceptor for clicks on links/menus outside the component
  useEffect(() => {
    const handleExternalClick = (e) => {
      if (!hasChanges) return;

      // Find if the click was on a link or button that navigates away
      const target = e.target.closest('a, button');
      if (!target) return;

      // Check if the target is OUTSIDE the wizard or is a sidebar link
      const wizardContainer = document.querySelector('.wizard-container');
      const isInsideWizard = wizardContainer && wizardContainer.contains(target);
      
      // Also ignore the wizard navigation buttons themselves if they are inside
      if (!isInsideWizard) {
        const proceed = window.confirm("Você tem alterações não salvas no Teste Comportamental. Deseja realmente sair?");
        if (!proceed) {
          e.preventDefault();
          e.stopPropagation();
        } else {
          setHasChanges(false); // Reset if they choose to leave
        }
      }
    };

    document.addEventListener('click', handleExternalClick, true);
    return () => document.removeEventListener('click', handleExternalClick, true);
  }, [hasChanges]);

  useEffect(() => {
    if (candidato) {
      setFormData({
        nome: candidato.nome || '',
        email: candidato.email || '',
        email_secundario: candidato.email_secundario || '',
        cpf: candidato.cpf || '',
        telefone: candidato.telefone || '',
        data_nascimento: toDateInputValue(candidato.data_nascimento),
        estado_civil: candidato.estado_civil || '',
        nacionalidade: candidato.nacionalidade || '',
        linkedin: candidato.linkedin || '',
        github: candidato.github || '',
        portfolio: candidato.portfolio || '',
        nivel_escolaridade: candidato.nivel_escolaridade || '',
        anos_experiencia: candidato.anos_experiencia || '',
        pretensao_salarial: candidato.pretensao_salarial || '',
        modalidade_trabalho: candidato.modalidade_trabalho || '',
        tipo_contratacao: candidato.tipo_contratacao || '',
        endereco: candidato.endereco || '',
        numero: candidato.numero || '',
        cidade: candidato.cidade || '',
        estado: candidato.estado || '',
        cep: candidato.cep || '',
        possui_deficiencia: candidato.possui_deficiencia || false,
        sexo: candidato.sexo || '',
        raca_cor: candidato.raca_cor || '',
        orientacao_sexual: candidato.orientacao_sexual || '',
        identidade_genero: candidato.identidade_genero || '',
        banco_talentos: candidato.banco_talentos || false,
        cnh: candidato.cnh || '',
        disponibilidade_inicio: candidato.disponibilidade_inicio || '',
        teste_comportamental: parseTesteComportamental(candidato.teste_comportamental),
      });
      if (Array.isArray(candidato.experiencias)) setExperiencias(candidato.experiencias);
      if (Array.isArray(candidato.escolaridade)) setEscolaridade(candidato.escolaridade);
      if (Array.isArray(candidato.competencias)) setCompetencias(candidato.competencias);
    }
  }, [candidato]);

  const handleSalvar = async (silent = false) => {
    try {
      setSaving(true);
      const payload = {
        ...formData,
        data_nascimento: toDateInputValue(formData.data_nascimento),
        experiencias,
        escolaridade,
        competencias
      };
      const res = await api.updatePerfilCandidato(payload);
      if (!silent) {
        setFeedback({ tipo: 'sucesso', msg: 'Dados salvos com sucesso!' });
        setTimeout(() => setFeedback(null), 3000);
      }
      if (onUpdate) {
        await onUpdate();
      }
      return res?.candidato || true;
    } catch (err) {
      console.error('Erro ao salvar currículo:', err);
      if (!silent) {
        let errorMsg = 'Falha ao salvar alterações.';
        if (err?.data?.detalhes && typeof err.data.detalhes === 'object') {
          const detailStrings = Object.entries(err.data.detalhes).map(([campo, msgs]) => {
            const msgStr = Array.isArray(msgs) ? msgs.join(', ') : String(msgs);
            return `${campo}: ${msgStr}`;
          });
          errorMsg = `Erro de validação (${detailStrings.join(' | ')})`;
        } else if (err?.data?.erro) {
          errorMsg = err.data.erro;
        } else if (err?.message) {
          errorMsg = err.message;
        }
        setFeedback({ tipo: 'erro', msg: errorMsg });
      }
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handlePdfUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Clear input
    e.target.value = null;
    
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setFeedback({ tipo: 'erro', msg: 'Por favor, envie apenas arquivos PDF.' });
      return;
    }
    
    try {
      setLoadingPdf(true);
      setFeedback({ tipo: 'sucesso', msg: 'Analisando seu currículo... isso pode levar poucos segundos' });
      
      const response = await api.parseCurriculoPdf(file);
      const data = response.dados;
      
      if (data) {
        if (data.experiencias?.length > 0) {
          setExperiencias(prev => [...data.experiencias, ...prev]);
        }
        if (data.escolaridade?.length > 0) {
          setEscolaridade(prev => [...data.escolaridade, ...prev]);
        }
        if (data.competencias?.length > 0) {
          const idiomas = data.competencias.filter(c => c.tipo === 'idioma');
          if (idiomas.length > 0) {
            setCompetencias(prev => [...idiomas, ...prev]);
          }
        }
      }
      setActiveSection('sobre'); // Volta/fica na pagina inicial
      setFeedback({ tipo: 'sucesso', msg: 'Dados importados com sucesso! Revise os campos preenchidos e apague o sobressalente.' });
      
    } catch (err) {
      console.error(err);
      setFeedback({ tipo: 'erro', msg: err?.data?.erro || 'Erro ao importar currículo. O PDF pode estar corrompido ou ser uma imagem.' });
    } finally {
      setLoadingPdf(false);
    }
  };



  const handleAvancar = () => {
    const idx = SECTION_ORDER.indexOf(activeSection);
    if (idx < SECTION_ORDER.length - 1) {
      setActiveSection(SECTION_ORDER[idx + 1]);
      handleSalvar(true);
    }
  };

  const handleVoltar = () => {
    const idx = SECTION_ORDER.indexOf(activeSection);
    if (idx > 0) setActiveSection(SECTION_ORDER[idx - 1]);
    else navigate('/portal-candidato/perfil');
  };

  const handleCepChange = async (cep) => {
    const cleanCep = cep.replace(/\D/g, '');
    setFormData(p => ({...p, cep}));
    
    if (cleanCep.length === 8) {
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
        const data = await response.json();
        if (!data.erro) {
          setFormData(p => ({
            ...p,
            endereco: (data.logradouro || '').toUpperCase(),
            cidade: (data.localidade || '').toUpperCase(),
            estado: (data.uf || '').toUpperCase()
          }));
          setEnderecoBloqueado(true);
        } else {
          setEnderecoBloqueado(false);
        }
      } catch (err) {
        console.error('Erro ao buscar CEP:', err);
        setEnderecoBloqueado(false);
      }
    } else {
      setEnderecoBloqueado(false);
    }
  };

  const completionPercentage = calculateProfileStrength({
    ...formData,
    experiencias,
    escolaridade
  });

  const sections = [
    { id: 'sobre', label: 'Sobre você' },
    { id: 'experiencia', label: 'Experiências' },
    { id: 'formacao', label: 'Formação' },
    { id: 'competencias', label: 'Competências' },
    { id: 'teste_comportamental', label: 'Teste Comportamental' },
  ];



  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-36 md:pb-32 wizard-container">
      {/* Top Wizard Navigation */}
      <div className="bg-white border-b sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 md:py-0 md:h-16 flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-0">
          <div className="flex items-center gap-3 shrink-0">
            <Button variant="ghost" onClick={() => navigate('/portal-candidato/perfil')} className="rounded-full w-10 h-10 p-0 shrink-0">
              <ArrowLeft className="w-5 h-5 text-slate-500" />
            </Button>
            <h1 className="text-lg md:text-xl font-black text-slate-800">Preenchimento do currículo</h1>
          </div>
          <div className="flex items-center gap-4 overflow-x-auto pb-1 md:pb-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            <div className="flex gap-2 shrink-0">
              {sections.map((s, i) => {
                const currentIdx = SECTION_ORDER.indexOf(activeSection);
                const sectionIdx = i;
                const isCompleted = sectionIdx < currentIdx;
                const isCurrent = sectionIdx === currentIdx;
                return (
                  <div key={s.id} className="flex items-center gap-2">
                    <Badge 
                      onClick={() => setActiveSection(s.id)}
                      variant={isCurrent ? 'default' : 'outline'}
                      className={`cursor-pointer shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                        isCurrent ? 'bg-[#5C7362] text-white hover:bg-[#4A5D4F] ring-2 ring-[#5C7362]/30' : isCompleted ? 'bg-green-50 text-green-700 border-green-200 hover:border-green-400' : 'text-slate-400 border-slate-200 hover:border-[#5C7362] hover:text-[#5C7362]'
                      }`}
                    >
                      {isCompleted && <CheckCircle2 className="w-3 h-3 mr-1 inline" />}
                      {s.label}
                    </Badge>
                    {i < sections.length - 1 && (
                      <div className={`w-6 h-0.5 shrink-0 ${
                        isCompleted ? 'bg-green-400' : isCurrent ? 'bg-[#5C7362]' : 'bg-slate-200'
                      }`} />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="shrink-0 border-l pl-3 ml-1 hidden sm:block">
              <GoogleTranslate />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          
          {/* Sidebar */}
          <div className="space-y-6">
            <Card className="rounded-[2rem] border border-slate-200 shadow-xl shadow-slate-200/40 bg-white overflow-hidden">
              <CardContent className="p-8 space-y-6 text-center">
                {/* <div className="inline-block">
                  <div className="w-32 h-32 rounded-[2.5rem] bg-slate-100 flex items-center justify-center overflow-hidden border-4 border-white shadow-lg">
                    {candidato?.foto_url ? (
                      <img src={candidato.foto_url} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <UserCircle className="w-10 h-10 text-slate-300" />
                    )}
                  </div>
                </div> */}
                
                <div>
                  <h3 className="font-black text-slate-800">Bem-vindo!</h3>
                  <p className="text-sm text-slate-500 font-medium">Melhore seu currículo para atrair recrutadores.</p>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-black text-slate-600">
                    <span>PROGRESSO</span>
                    <span className="text-[#5C7362]">{completionPercentage}%</span>
                  </div>
                  <Progress value={completionPercentage} className="h-2.5 bg-slate-100 [&>div]:bg-[#5C7362] rounded-full" />
                </div>


              </CardContent>
            </Card>

            <Card className="rounded-[2rem] border border-white/20 shadow-xl shadow-slate-200/40 bg-[#5C7362] text-white overflow-hidden">
              <CardContent className="p-6 space-y-4">
                <Globe className="w-8 h-8 opacity-50" />
                <p className="text-sm font-bold leading-relaxed">
                  Candidatos com perfil completo têm 3x mais chances de serem chamados para entrevistas.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3 space-y-6">
            {/* Alert */}
            {/* <div className="bg-amber-50 border-2 border-amber-100 rounded-3xl p-6 flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6 text-amber-600" />
              </div>
              {/* <div className="space-y-1">
                <h4 className="font-black text-amber-900">Perfil Incompleto</h4>
                <p className="text-sm text-amber-800 font-medium leading-relaxed">
                  Você possui campos críticos não preenchidos. Para participar de processos seletivos, recomendamos completar ao menos 70% do currículo.
                </p>
              </div> }
            </div> */}

            {feedback && (
              <div className={`p-3 rounded-2xl flex items-center gap-3 border shadow-sm animate-in fade-in slide-in-from-top-4 duration-300 text-sm ${feedback.tipo === 'sucesso' ? 'bg-green-50 text-green-800 border-green-100' : 'bg-red-50 text-red-800 border-red-100'}`}>
                {feedback.tipo === 'sucesso' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shadow-sm shrink-0" />}
                <p className="font-bold flex-1">{feedback.msg}</p>
                <Button variant="ghost" size="sm" className="ml-auto p-0 h-auto" onClick={() => setFeedback(null)}><X className="w-4 h-4" /></Button>
              </div>
            )}

            {/* Form Cards */}
            {activeSection === 'sobre' && (<>
            {/* Banner Auto-preenchimento - Compact */}
            <div className="bg-[#5C7362] text-white rounded-2xl p-4 mb-6 flex items-center justify-between gap-4 shadow-md">
              <div className="flex items-center gap-3 flex-1">
                <Upload className="w-5 h-5 text-[#BF9C88] shrink-0" />
                <div className="text-sm font-bold leading-snug">
                  <p>Auto-preencher com PDF</p>
                  <p className="text-[#BF9C88] text-xs font-medium">Extraímos dados automaticamente</p>
                </div>
              </div>
              <input type="file" ref={fileInputRef} accept=".pdf" className="hidden" onChange={handlePdfUpload} />
              <Button 
                onClick={() => fileInputRef.current?.click()} 
                disabled={loadingPdf}
                variant="secondary" 
                className="bg-white text-[#5C7362] hover:bg-slate-50 h-10 rounded-xl px-4 font-bold shrink-0 text-sm"
              >
                {loadingPdf ? 'Processando...' : 'PDF'}
              </Button>
            </div>

            <Card className="rounded-2xl border border-slate-200 shadow-lg shadow-slate-200/30 bg-white">
              <CardHeader className="p-6 border-b border-slate-50">
                <CardTitle className="text-lg font-black flex items-center gap-3 text-slate-800">
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center">
                    <UserCircle className="w-5 h-5 text-indigo-500" />
                  </div>
                  Essencial
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Nome *</label>
                    <Input name="nome" value={formData.nome} onChange={handleChange} className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">CPF *</label>
                    <Input name="cpf" value={formData.cpf} onChange={handleChange} className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">E-mail *</label>
                    <Input name="email" value={formData.email} onChange={handleChange} disabled className="h-12 rounded-xl bg-slate-50 border-slate-200 font-bold opacity-70" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Celular *</label>
                    <Input name="telefone" value={formData.telefone} onChange={handleChange} className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Nascimento *</label>
                    <Input type="date" name="data_nascimento" value={formData.data_nascimento} onChange={handleChange} className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Estado Civil</label>
                    <Select value={formData.estado_civil} onValueChange={(v) => setFormData(p => ({...p, estado_civil: v}))}>
                      <SelectTrigger className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="solteiro">Solteiro</SelectItem>
                        <SelectItem value="casado">Casado</SelectItem>
                        <SelectItem value="divorciado">Divorciado</SelectItem>
                        <SelectItem value="viuvo">Viúvo</SelectItem>
                        <SelectItem value="uniao_estavel">União Estável</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border border-slate-200 shadow-lg shadow-slate-200/30 bg-white">
              <CardHeader className="p-6 border-b border-slate-50">
                <CardTitle className="text-lg font-black flex items-center gap-3 text-slate-800">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center">
                    <Briefcase className="w-5 h-5 text-amber-500" />
                  </div>
                  Profissional
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Escolaridade</label>
                    <Select value={formData.nivel_escolaridade} onValueChange={(v) => setFormData(p => ({...p, nivel_escolaridade: v}))}>
                      <SelectTrigger className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Ensino Fundamental">Ensino Fundamental</SelectItem>
                        <SelectItem value="Ensino Médio">Ensino Médio</SelectItem>
                        <SelectItem value="Técnico">Técnico</SelectItem>
                        <SelectItem value="Tecnólogo">Tecnólogo</SelectItem>
                        <SelectItem value="Graduação">Graduação</SelectItem>
                        <SelectItem value="Pós-Graduação">Pós-Graduação</SelectItem>
                        <SelectItem value="Mestrado">Mestrado</SelectItem>
                        <SelectItem value="Doutorado">Doutorado</SelectItem>
                        <SelectItem value="Curso Livre">Curso Livre</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Experiência (meses)</label>
                    <Input type="number" min="0" name="anos_experiencia" value={formData.anos_experiencia} onChange={handleChange} placeholder="Ex: 24" className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Modalidade</label>
                    <Select value={formData.modalidade_trabalho} onValueChange={(v) => setFormData(p => ({...p, modalidade_trabalho: v}))}>
                      <SelectTrigger className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="presencial">Presencial</SelectItem>
                        <SelectItem value="remoto">Remoto</SelectItem>
                        <SelectItem value="hibrido">Híbrido</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Contratação</label>
                    <Select value={formData.tipo_contratacao} onValueChange={(v) => setFormData(p => ({...p, tipo_contratacao: v}))}>
                      <SelectTrigger className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="clt">CLT</SelectItem>
                        <SelectItem value="pj">PJ</SelectItem>
                        <SelectItem value="temporario">Temporário</SelectItem>
                        <SelectItem value="autonomo">Autônomo</SelectItem>
                        <SelectItem value="estagio">Estágio</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Pretensão Salarial</label>
                    <Input type="number" min="0" step="0.01" name="pretensao_salarial" value={formData.pretensao_salarial} onChange={handleChange} placeholder="Ex: 5000" className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Nacionalidade</label>
                    <Select value={formData.nacionalidade} onValueChange={(v) => setFormData(p => ({...p, nacionalidade: v}))}>
                      <SelectTrigger className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="brasileira">Brasileira</SelectItem>
                        <SelectItem value="estrangeira">Estrangeira</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">CNH</label>
                    <Select value={formData.cnh} onValueChange={(v) => setFormData(p => ({...p, cnh: v}))}>
                      <SelectTrigger className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NÃO POSSUI">NÃO POSSUI</SelectItem>
                        <SelectItem value="A">A</SelectItem>
                        <SelectItem value="B">B</SelectItem>
                        <SelectItem value="AB">AB</SelectItem>
                        <SelectItem value="C">C</SelectItem>
                        <SelectItem value="D">D</SelectItem>
                        <SelectItem value="E">E</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Disponibilidade</label>
                    <Input name="disponibilidade_inicio" value={formData.disponibilidade_inicio} onChange={handleChange} placeholder="Ex: Imediata, 15 dias, etc" className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border border-slate-200 shadow-lg shadow-slate-200/30 bg-white">
              <CardHeader className="p-6 border-b border-slate-50">
                <CardTitle className="text-lg font-black flex items-center gap-3 text-slate-800">
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center">
                    <MapPin className="w-5 h-5 text-indigo-500" />
                  </div>
                  Localização
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">CEP</label>
                    <Input 
                      name="cep" 
                      value={formData.cep} 
                      onChange={e => handleCepChange(e.target.value)} 
                      placeholder="01310-100" 
                      maxLength={9}
                      className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold" 
                    />
                    <p className="text-xs text-slate-400">Preencha para buscar endereço automaticamente</p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">UF</label>
                    <Input name="estado" value={formData.estado} onChange={handleChange} placeholder="SP" maxLength={2} readOnly={enderecoBloqueado} className={`h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold uppercase ${enderecoBloqueado ? 'opacity-60 cursor-not-allowed' : ''}`} />
                  </div>
                  <div className="md:col-span-1 space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Rua</label>
                    <Input name="endereco" value={formData.endereco} onChange={handleChange} placeholder="Avenida Paulista" readOnly={enderecoBloqueado} className={`h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold ${enderecoBloqueado ? 'opacity-60 cursor-not-allowed' : ''}`} />
                  </div>
                  <div className="md:col-span-1 space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Número</label>
                    <Input name="numero" value={formData.numero} onChange={handleChange} placeholder="123" className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold" />
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Cidade</label>
                    <Input name="cidade" value={formData.cidade} onChange={handleChange} placeholder="São Paulo" readOnly={enderecoBloqueado} className={`h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold ${enderecoBloqueado ? 'opacity-60 cursor-not-allowed' : ''}`} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border border-slate-200 shadow-lg shadow-slate-200/30 bg-white">
              <CardHeader className="p-6 border-b border-slate-50">
                <CardTitle className="text-lg font-black flex items-center gap-3 text-slate-800">
                  <div className="w-8 h-8 rounded-xl bg-sky-50 flex items-center justify-center">
                    <LinkIcon className="w-5 h-5 text-sky-500" />
                  </div>
                  Links
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">LinkedIn</label>
                    <Input type="text" name="linkedin" value={formData.linkedin} onChange={handleChange} placeholder="linkedin.com/in/..." className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">GitHub</label>
                    <Input type="text" name="github" value={formData.github} onChange={handleChange} placeholder="github.com/..." className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm" />
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Portfólio / Redes Sociais</label>
                    <Input type="text" name="portfolio" value={formData.portfolio} onChange={handleChange} placeholder="instagram.com/..., seu-portfolio.com, etc." className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border border-slate-200 shadow-lg shadow-slate-200/30 bg-white">
              <CardHeader className="p-6 border-b border-slate-50">
                <CardTitle className="text-lg font-black flex items-center gap-3 text-slate-800">
                  <div className="w-8 h-8 rounded-xl bg-rose-50 flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5 text-rose-500" />
                  </div>
                  Diversidade
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <p className="text-xs text-slate-500 font-medium bg-slate-50 p-3 rounded-xl border border-slate-100">
                  Apenas para fins estatísticos e ações afirmativas.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Sexo</label>
                    <Select value={formData.sexo} onValueChange={(v) => setFormData(p => ({...p, sexo: v}))}>
                      <SelectTrigger className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="M">Masculino</SelectItem>
                        <SelectItem value="F">Feminino</SelectItem>
                        <SelectItem value="O">Prefiro não informar</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Raça/Cor</label>
                    <Select value={formData.raca_cor} onValueChange={(v) => setFormData(p => ({...p, raca_cor: v}))}>
                      <SelectTrigger className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="BRANCA">Branca</SelectItem>
                        <SelectItem value="PRETA">Preta</SelectItem>
                        <SelectItem value="PARDA">Parda</SelectItem>
                        <SelectItem value="AMARELA">Amarela</SelectItem>
                        <SelectItem value="INDIGENA">Indígena</SelectItem>
                        <SelectItem value="OUTRA">Outra/Não declarado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Orientação Sexual</label>
                    <Select value={formData.orientacao_sexual} onValueChange={(v) => setFormData(p => ({...p, orientacao_sexual: v}))}>
                      <SelectTrigger className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="HETERO">Heterossexual</SelectItem>
                        <SelectItem value="HOMO">Homossexual</SelectItem>
                        <SelectItem value="BI">Bissexual</SelectItem>
                        <SelectItem value="OUTRO">Outro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Gênero</label>
                    <Select value={formData.identidade_genero} onValueChange={(v) => setFormData(p => ({...p, identidade_genero: v}))}>
                      <SelectTrigger className="h-12 rounded-xl bg-slate-50/50 border-slate-200 font-bold text-sm">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CIS">Cisgênero</SelectItem>
                        <SelectItem value="TRANS">Transgênero</SelectItem>
                        <SelectItem value="NAO_BINARIO">Não-binário</SelectItem>
                        <SelectItem value="OUTRO">Outro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>
            </>)}

            {/* Section: Experiências */}
            {activeSection === 'experiencia' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg md:text-xl font-black text-slate-800">Experiências</h2>
                    <p className="text-xs text-slate-500 font-medium mt-1">Suas experiências de trabalho</p>
                  </div>
                  <Button onClick={() => setExperiencias(prev => [...prev, {empresa:'',cargo:'',data_inicio:'',data_fim:'',atual:false,descricao:''}])}
                    className="bg-[#5C7362] hover:bg-[#4A5D4F] text-white rounded-xl px-5 h-10 w-full sm:w-auto flex items-center justify-center gap-2 font-bold shrink-0 text-sm">
                    <Plus className="w-4 h-4" /> Adicionar
                  </Button>
                </div>
                {experiencias.length === 0 && (
                  <div className="text-center py-12 bg-white rounded-2xl border-2 border-dashed border-slate-200">
                    <Briefcase className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="text-slate-500 font-bold text-sm">Nenhuma experiência adicionada</p>
                  </div>
                )}
                {experiencias.map((exp, idx) => (
                  <Card key={idx} className="rounded-2xl border border-slate-200 shadow-lg shadow-slate-200/30 bg-white">
                    <CardHeader className="p-6 border-b border-slate-50 flex flex-row items-center justify-between">
                      <CardTitle className="text-base font-black flex items-center gap-2 text-slate-800">
                        <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
                          <Building2 className="w-5 h-5 text-amber-500" />
                        </div>
                        <span className="truncate">{exp.empresa || `Exp ${idx + 1}`}</span>
                      </CardTitle>
                      <Button variant="ghost" size="sm"
                        onClick={() => setExperiencias(prev => prev.filter((_, i) => i !== idx))}
                        className="text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg p-1 h-auto w-auto">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </CardHeader>
                    <CardContent className="p-6 space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Empresa *</label>
                          <Input value={exp.empresa}
                            onChange={e => setExperiencias(prev => prev.map((x,i) => i===idx ? {...x, empresa: e.target.value} : x))}
                            onBlur={() => handleSalvar(true)}
                            placeholder="Nome da empresa" className="h-11 rounded-lg bg-slate-50/50 border-slate-200 font-bold" />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Cargo *</label>
                          <Input value={exp.cargo}
                            onChange={e => setExperiencias(prev => prev.map((x,i) => i===idx ? {...x, cargo: e.target.value} : x))}
                            onBlur={() => handleSalvar(true)}
                            placeholder="Seu cargo" className="h-11 rounded-lg bg-slate-50/50 border-slate-200 font-bold" />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">De</label>
                          <Input type="date" value={exp.data_inicio}
                            onChange={e => setExperiencias(prev => prev.map((x,i) => i===idx ? {...x, data_inicio: e.target.value} : x))}
                            onBlur={() => handleSalvar(true)}
                            className="h-11 rounded-lg bg-slate-50/50 border-slate-200 font-bold" />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Até</label>
                          <Input type="date" value={exp.data_fim}
                            onChange={e => setExperiencias(prev => prev.map((x,i) => i===idx ? {...x, data_fim: e.target.value} : x))}
                            onBlur={() => handleSalvar(true)}
                            disabled={exp.atual}
                            className={`h-11 rounded-lg bg-slate-50/50 border-slate-200 font-bold ${exp.atual ? 'opacity-50' : ''}`} />
                        </div>
                      </div>
                      <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <input type="checkbox" id={`atual-${idx}`} checked={!!exp.atual}
                          onChange={e => {
                              setExperiencias(prev => prev.map((x,i) => i===idx ? {...x, atual: e.target.checked, data_fim: e.target.checked ? '' : x.data_fim} : x));
                              setTimeout(() => handleSalvar(true), 0);
                          }}
                          className="w-4 h-4 rounded accent-[#5C7362]" />
                        <label htmlFor={`atual-${idx}`} className="text-xs font-bold text-slate-700 cursor-pointer">Trabalho aqui atualmente</label>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Descrição</label>
                        <textarea value={exp.descricao}
                          onChange={e => setExperiencias(prev => prev.map((x,i) => i===idx ? {...x, descricao: e.target.value} : x))}
                          onBlur={() => handleSalvar(true)}
                          placeholder="Responsabilidades e conquistas..."
                          rows={3} className="w-full px-3 py-2 rounded-lg bg-slate-50/50 border border-slate-200 font-medium text-sm resize-none focus:outline-none focus:ring-1 focus:ring-[#5C7362]/30" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {/* Section: Formação */}
            {activeSection === 'formacao' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg md:text-xl font-black text-slate-800">Formação</h2>
                    <p className="text-xs text-slate-500 font-medium mt-1">Sua formação escolar e cursos</p>
                  </div>
                  <Button onClick={() => {
                      setEscolaridade(prev => [...prev, {instituicao:'',curso:'',nivel:'',data_inicio:'',data_fim:''}]);
                    }}
                    className="bg-[#5C7362] hover:bg-[#4A5D4F] text-white rounded-xl px-5 h-10 w-full sm:w-auto flex items-center justify-center gap-2 font-bold shrink-0 text-sm">
                    <Plus className="w-4 h-4" /> Adicionar
                  </Button>
                </div>
                {escolaridade.length === 0 && (
                  <div className="text-center py-12 bg-white rounded-2xl border-2 border-dashed border-slate-200">
                    <GraduationCap className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="text-slate-500 font-bold text-sm">Nenhuma formação adicionada</p>
                  </div>
                )}
                {escolaridade.map((edu, idx) => (
                  <Card key={idx} className="rounded-2xl border border-slate-200 shadow-lg shadow-slate-200/30 bg-white">
                    <CardHeader className="p-6 border-b border-slate-50 flex flex-row items-center justify-between">
                      <CardTitle className="text-base font-black flex items-center gap-2 text-slate-800">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
                          <GraduationCap className="w-5 h-5 text-indigo-500" />
                        </div>
                        <span className="truncate">{edu.instituicao || `Form ${idx + 1}`}</span>
                      </CardTitle>
                      <Button variant="ghost" size="sm"
                        onClick={() => setEscolaridade(prev => prev.filter((_, i) => i !== idx))}
                        className="text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg p-1 h-auto w-auto">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </CardHeader>
                    <CardContent className="p-6 space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Nível *</label>
                          <Select value={edu.nivel} onValueChange={v => setEscolaridade(prev => prev.map((x,i) => i===idx ? {...x, nivel: v} : x))}>
                            <SelectTrigger className="h-11 rounded-lg bg-slate-50/50 border-slate-200 font-bold text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="fundamental">Ensino Fundamental</SelectItem>
                              <SelectItem value="medio">Ensino Médio</SelectItem>
                              <SelectItem value="tecnico">Técnico</SelectItem>
                              <SelectItem value="tecnologo">Tecnólogo</SelectItem>
                              <SelectItem value="graduacao">Graduação</SelectItem>
                              <SelectItem value="pos_graduacao">Pós-Graduação</SelectItem>
                              <SelectItem value="mestrado">Mestrado</SelectItem>
                              <SelectItem value="doutorado">Doutorado</SelectItem>
                              <SelectItem value="curso_livre">Curso Livre</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Instituição *</label>
                          <Input value={edu.instituicao}
                            onChange={e => setEscolaridade(prev => prev.map((x,i) => i===idx ? {...x, instituicao: e.target.value} : x))}
                            onBlur={() => handleSalvar(true)}
                            placeholder="Nome da instituição" className="h-11 rounded-lg bg-slate-50/50 border-slate-200 font-bold" />
                        </div>
                        {(() => {
                          const n = String(edu.nivel || '').toLowerCase();
                          const isMedioOuFundamental = n === 'fundamental' || n === 'medio' || n === 'ensino_fundamental' || n === 'ensino_medio' || n === 'ensino médio' || n === 'ensino fundamental';
                          if (isMedioOuFundamental) {
                            return (
                              <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Ano que completou</label>
                                <Input 
                                  type="number" 
                                  min="1950" 
                                  max="2030" 
                                  placeholder="Ex: 2020" 
                                  value={edu.ano_conclusao || (edu.data_fim ? edu.data_fim.split('-')[0] : '')}
                                  onChange={e => {
                                    const val = e.target.value;
                                    setEscolaridade(prev => prev.map((x,i) => i===idx ? {...x, ano_conclusao: val, data_fim: val ? `${val}-12-31` : ''} : x));
                                  }}
                                  onBlur={() => handleSalvar(true)}
                                  className="h-11 rounded-lg bg-slate-50/50 border-slate-200 font-bold" 
                                />
                              </div>
                            );
                          }
                          return (
                            <>
                              <div className="md:col-span-2 space-y-2">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Curso</label>
                                <Input value={edu.curso}
                                  onChange={e => setEscolaridade(prev => prev.map((x,i) => i===idx ? {...x, curso: e.target.value} : x))}
                                  onBlur={() => handleSalvar(true)}
                                  placeholder="Nome do curso" className="h-11 rounded-lg bg-slate-50/50 border-slate-200 font-bold" />
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">De</label>
                                <Input type="date" value={edu.data_inicio}
                                  onChange={e => setEscolaridade(prev => prev.map((x,i) => i===idx ? {...x, data_inicio: e.target.value} : x))}
                                  onBlur={() => handleSalvar(true)}
                                  className="h-11 rounded-lg bg-slate-50/50 border-slate-200 font-bold" />
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Até</label>
                                <Input type="date" value={edu.data_fim}
                                  onChange={e => setEscolaridade(prev => prev.map((x,i) => i===idx ? {...x, data_fim: e.target.value} : x))}
                                  onBlur={() => handleSalvar(true)}
                                  placeholder="Se em andamento, deixe vazio"
                                  className="h-11 rounded-lg bg-slate-50/50 border-slate-200 font-bold" />
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {/* Section: Competências */}
            {activeSection === 'competencias' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg md:text-xl font-black text-slate-800">Competências</h2>
                    <p className="text-xs text-slate-500 font-medium mt-1">Suas habilidades técnicas e comportamentais</p>
                  </div>
                  <Button onClick={() => setCompetencias(prev => [...prev, {nome:'',nivel:'intermediario',tipo:'tecnica'}])}
                    className="bg-[#5C7362] hover:bg-[#4A5D4F] text-white rounded-xl px-5 h-10 w-full sm:w-auto flex items-center justify-center gap-2 font-bold shrink-0 text-sm">
                    <Plus className="w-4 h-4" /> Adicionar
                  </Button>
                </div>
                {competencias.length === 0 && (
                  <div className="text-center py-12 bg-white rounded-2xl border-2 border-dashed border-slate-200">
                    <Star className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="text-slate-500 font-bold text-sm">Nenhuma competência adicionada</p>
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {competencias.map((comp, idx) => (
                    <Card key={idx} className="rounded-xl border border-slate-200 shadow-md shadow-slate-200/30 bg-white">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 space-y-2">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Habilidade *</label>
                            <Input value={comp.nome}
                              onChange={e => setCompetencias(prev => prev.map((x,i) => i===idx ? {...x, nome: e.target.value} : x))}
                              onBlur={() => handleSalvar(true)}
                              placeholder="Ex: React, Liderança..." className="h-10 rounded-lg bg-slate-50/50 border-slate-200 font-bold text-sm" />
                          </div>
                          <Button variant="ghost" size="sm"
                            onClick={() => setCompetencias(prev => prev.filter((_, i) => i !== idx))}
                            className="text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg p-1 h-auto w-auto mt-5">
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Nível</label>
                            <Select value={comp.nivel} onValueChange={v => {
                              setCompetencias(prev => prev.map((x,i) => i===idx ? {...x, nivel: v} : x));
                              setTimeout(() => handleSalvar(true), 0);
                            }}>
                              <SelectTrigger className="h-10 rounded-lg bg-slate-50/50 border-slate-200 font-bold text-xs"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="basico">Básico</SelectItem>
                                <SelectItem value="intermediario">Intermediário</SelectItem>
                                <SelectItem value="avancado">Avançado</SelectItem>
                                <SelectItem value="expert">Expert</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Tipo</label>
                            <Select value={comp.tipo} onValueChange={v => {
                              setCompetencias(prev => prev.map((x,i) => i===idx ? {...x, tipo: v} : x));
                              setTimeout(() => handleSalvar(true), 0);
                            }}>
                              <SelectTrigger className="h-10 rounded-lg bg-slate-50/50 border-slate-200 font-bold text-xs"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="tecnica">Técnica</SelectItem>
                                <SelectItem value="comportamental">Comportamental</SelectItem>
                                <SelectItem value="idioma">Idioma</SelectItem>
                                <SelectItem value="ferramenta">Ferramenta</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {activeSection === 'teste_comportamental' && (
              <TesteComportamentalSecao 
                data={formData.teste_comportamental} 
                onChange={(val) => setFormData(p => ({...p, teste_comportamental: val}))}
                onInteraction={() => setHasChanges(true)}
              />
            )}
          </div>
        </div>
      </div>

      {/* Floating Footer */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t z-50 py-3 md:py-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lg">
        <div className="max-w-7xl mx-auto px-4">
          {/* Progress indicator */}
          <div className="mb-3 flex justify-between px-1 text-xs text-slate-500 font-bold">
            <span>{SECTION_ORDER.indexOf(activeSection) + 1} de {SECTION_ORDER.length}</span>
            <span className="text-[#5C7362]">{completionPercentage}% completo</span>
          </div>
          {/* Buttons */}
          <div className="flex items-center justify-between gap-2 md:gap-3">
            <Button
                onClick={handleVoltar}
                variant="outline"
                className="font-bold border border-slate-300 text-slate-600 hover:bg-slate-50 rounded-xl px-3 md:px-4 h-11 md:h-12 text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline ml-1">Voltar</span>
            </Button>
            {activeSection !== 'teste_comportamental' && (
              <Button 
                  onClick={handleAvancar} 
                  disabled={saving}
                  className="font-bold bg-[#5C7362] hover:bg-[#5C7362]/90 text-white rounded-xl px-4 md:px-6 h-11 md:h-12 text-sm flex-1 md:flex-none group"
              >
                <span className="ml-2">Avançar</span>
                <ArrowRight className="w-4 h-4 ml-1 shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </Button>
            )}
            {activeSection === 'teste_comportamental' && (
              <Button
                  onClick={async () => {
                    setHasChanges(false); // Reset before saving to avoid blocker
                    const success = await handleSalvar();
                    if (success) {
                      const vagaSelecionada = sessionStorage.getItem('vaga_selecionada');
                      if (vagaSelecionada) {
                        try {
                          const vaga = JSON.parse(vagaSelecionada);
                          sessionStorage.removeItem('vaga_selecionada');
                          navigate(`/vagas/${vaga.id}?apply=true`);
                          return;
                        } catch (e) {
                          console.error("Erro ao fazer parse da vaga selecionada:", e);
                        }
                      }
                      navigate('/portal-candidato/perfil');
                    }
                  }}
                  disabled={saving || !isPatFilled}
                  className={`font-bold rounded-xl px-4 md:px-6 h-11 md:h-12 text-sm flex-1 md:flex-none ${
                    !isPatFilled ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-[#5C7362] hover:bg-[#5C7362]/90 text-white'
                  }`}
              >
                <Save className="w-4 h-4" />
                <span className="ml-2">Finalizar e Salvar</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
