import React, { useEffect, useState, useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import {
  ArrowLeft,
  RefreshCw,
  Users,
  GripVertical,
  MoreVertical,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  AlertTriangle,
  Loader2,
  MessageSquareText,
  Mail,
  Scale,
  BarChart3,
  Trash2,
  Sparkles,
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
  Search,
  Filter,
  X,
  SlidersHorizontal,
  CheckCircle2,
  Clock,
  ThumbsUp,
  ThumbsDown,
  MapPin
} from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import api from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { jsPDF } from 'jspdf'
import { Textarea } from '@/components/ui/textarea'
import ImportarCandidatosModal from "./ImportarCandidatosModal"
import CopilotoVagaModal from "./CopilotoVagaModal"
import { calculateAge as calcAgeSafe } from '@/utils/dateUtils'

/**
 * Gera o PDF do Parecer do Candidato
 * @param {Object} candidate - Dados completos do candidato
 * @param {Object} vacancy - Dados completos da vaga
 * @param {String} logoData - Base64 ou URL da logo da empresa
 */
const generateParecerPDF = (candidate, vacancy, logoData = null, empresaSelecionada = null) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  let currentY = 20;

  // --- LOGO DA EMPRESA ---
  if (logoData && typeof logoData === 'object' && logoData.data) {
    try {
      const format = logoData.data.includes('image/jpeg') || logoData.data.includes('image/jpg') ? 'JPEG' : 'PNG';

      const maxLogoWidth = 110;
      const maxLogoHeight = 55;
      let lw = logoData.width || maxLogoWidth;
      let lh = logoData.height || maxLogoHeight;
      const ratio = Math.min(maxLogoWidth / lw, maxLogoHeight / lh);
      const finalWidth = lw * ratio;
      const finalHeight = lh * ratio;

      doc.addImage(logoData.data, format, (pageWidth / 2) - (finalWidth / 2), 10, finalWidth, finalHeight);
      currentY = 10 + finalHeight + 15;
    } catch (e) {
      console.warn("Erro ao adicionar logo ao PDF:", e);
    }
  } else if (logoData && typeof logoData === 'string') {
    try {
      // Tenta detectar o formato ou usa PNG como padrão
      const format = logoData.includes('image/jpeg') || logoData.includes('image/jpg') ? 'JPEG' : 'PNG';

      const logoWidth = 60; // Aumentado para melhor visibilidade
      const logoHeight = 60;
      doc.addImage(logoData, format, (pageWidth / 2) - (logoWidth / 2), 10, logoWidth, logoHeight);
      currentY = 10 + logoHeight + 15; // Aumentado o espaçamento após a logo
    } catch (e) {
      console.warn("Erro ao adicionar logo ao PDF:", e);
    }
  }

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

  // Helper para adicionar wrapped text linha por linha com auto-paginação
  const addWrappedText = (text, fontSize = 10, fontStyle = "normal", indent = margin) => {
    doc.setFont("helvetica", fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(0, 0, 0);
    const lines = doc.splitTextToSize(String(text || ""), pageWidth - margin - indent);
    lines.forEach(line => {
      if (currentY > 275) {
        doc.addPage();
        currentY = 20;
        doc.setFont("helvetica", fontStyle);
        doc.setFontSize(fontSize);
        doc.setTextColor(0, 0, 0);
      }
      doc.text(line, indent, currentY);
      currentY += 5;
    });
  };

  // Helper para adicionar títulos de seção
  const addSectionTitle = (title) => {
    if (currentY > 260) { doc.addPage(); currentY = 20; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(92, 115, 98); // Cor principal #1D1347
    doc.text(title.toUpperCase(), margin, currentY);
    currentY += 2;
    doc.setDrawColor(92, 115, 98);
    doc.setLineWidth(0.5);
    doc.line(margin, currentY, pageWidth - margin, currentY);
    currentY += 8;
    doc.setTextColor(0, 0, 0);
  };

  // Helper para pares chave-valor
  const addField = (label, value) => {
    if (currentY > 275) { doc.addPage(); currentY = 20; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    const labelWidth = doc.getTextWidth(label + ": ");
    doc.text(label + ": ", margin, currentY);
    doc.setFont("helvetica", "normal");
    doc.text(String(value || "-"), margin + labelWidth, currentY);
    currentY += 6;
  };

  const addLinkField = (label, url) => {
    if (!url) return;
    if (currentY > 275) { doc.addPage(); currentY = 20; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    const labelWidth = doc.getTextWidth(label + ": ");
    doc.text(label + ": ", margin, currentY);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(41, 128, 185); // Blue color for link
    const visibleText = url.length > 50 ? url.substring(0, 50) + "..." : url;
    doc.text(visibleText, margin + labelWidth, currentY, { link: { url } });
    doc.setTextColor(0, 0, 0); // reset color
    currentY += 6;
  };

  // --- CABEÇALHO ---
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("PARECER TÉCNICO DE SELEÇÃO", pageWidth / 2, currentY, { align: "center" });
  currentY += 15;

  const nomeCliente = vacancy?.empresa_nome ||
    vacancy?.empresa?.nome_fantasia ||
    vacancy?.empresa_filial_nome ||
    empresaSelecionada?.nome_fantasia ||
    empresaSelecionada?.razao_social ||
    empresaSelecionada?.nome ||
    "-";
  addField("Cliente", nomeCliente);
  addField("Cidade/UF", `${vacancy?.cidade || "-"}/${vacancy?.estado || "-"}`);
  addField("Cargo", vacancy?.titulo || "-");
  addField("Data", new Date().toLocaleDateString("pt-BR"));
  currentY += 5;

  // --- DADOS PESSOAIS ---
  addSectionTitle("Dados Pessoais");
  addField("Nome", candidate.nome);

  const calculateAge = (birthDate) => {
    if (!birthDate) return "-";
    const age = calcAgeSafe(birthDate);
    return `${age} anos (${formatarAno(birthDate)})`;
  };

  addField("Idade", calculateAge(candidate.data_nascimento));
  addField("CPF", candidate.cpf);
  addField("Estado Civil", candidate.estado_civil || "-");
  addField("Pretensão Salarial", candidate.pretensao_salarial ? `R$ ${candidate.pretensao_salarial.toLocaleString("pt-BR")}` : "-");
  addField("Contato", `${candidate.telefone} | ${candidate.email}`);
  addField("Disponibilidade", candidate.disponibilidade_inicio || "-");

  // CNH
  addField("CNH", candidate.cnh || "-");

  // Links Externos
  if (candidate.linkedin) addLinkField("LinkedIn", candidate.linkedin);
  if (candidate.portfolio) addLinkField("Portfólio", candidate.portfolio);
  if (candidate.github) addLinkField("GitHub", candidate.github);

  currentY += 5;

  // --- FORMAÇÃO ACADÊMICA ---
  addSectionTitle("Formação Acadêmica");
  const escolaridade = Array.isArray(candidate.escolaridade) ? candidate.escolaridade : [];
  if (escolaridade.length > 0) {
    escolaridade.forEach(esc => {
      if (currentY > 275) { doc.addPage(); currentY = 20; }
      
      let nivelVal = esc.nivel || "";
      const mappingNiveis = {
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
      if (mappingNiveis[nivelVal]) {
        nivelVal = mappingNiveis[nivelVal];
      }

      const isCursando = esc.cursando === true;
      const statusText = isCursando ? "Não concluído" : "Concluído";

      const text = `• ${nivelVal} em ${esc.curso || ""} – ${esc.instituicao || ""} (${statusText})`;
      addWrappedText(text, 10, "normal");
    });
  } else {
    if (currentY > 275) { doc.addPage(); currentY = 20; }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text("-", margin, currentY);
    currentY += 6;
  }
  currentY += 5;

  // --- SÍNTESE DA ENTREVISTA ---
  addSectionTitle("Síntese da Entrevista");
  const sintese = candidate.sintese_entrevista || candidate.observacoes || "Espaço reservado para síntese da entrevista...";
  addWrappedText(sintese, 10, "normal");
  currentY += 5;

  // --- EXPERIÊNCIAS PROFISSIONAIS ---
  addSectionTitle("Experiências Profissionais");
  const experiencias = Array.isArray(candidate.experiencias) ? candidate.experiencias : [];
  if (experiencias.length > 0) {
    // Ordenar experiências: emprego atual primeiro, depois ordenados decrescentemente por data_fim / data_inicio
    const sortedExperiencias = [...experiencias].sort((a, b) => {
      if (a.atual && !b.atual) return -1;
      if (!a.atual && b.atual) return 1;

      const endA = a.data_fim || "";
      const endB = b.data_fim || "";
      if (endA !== endB) {
        return endB.localeCompare(endA);
      }

      const startA = a.data_inicio || "";
      const startB = b.data_inicio || "";
      return startB.localeCompare(startA);
    });

    sortedExperiencias.slice(0, 4).forEach(exp => {
      if (currentY > 250) { doc.addPage(); currentY = 20; }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.text(exp.empresa || "", margin, currentY);
      currentY += 5;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.text(`Cargo: ${exp.cargo || ""}`, margin, currentY);
      currentY += 5;
      doc.text(`Período: ${formatarAno(exp.data_inicio)} - ${exp.atual ? "Atualmente" : formatarAno(exp.data_fim)}`, margin, currentY);
      currentY += 5;
      if (exp.descricao) {
        addWrappedText(`Atividades: ${exp.descricao}`, 10, "normal");
      }
      currentY += 5;
    });
  } else {
    if (currentY > 275) { doc.addPage(); currentY = 20; }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text("-", margin, currentY);
    currentY += 6;
  }

  // --- CARACTERÍSTICAS COMPORTAMENTAL (PAT/DISC) ---
  if (currentY > 220) { doc.addPage(); currentY = 20; }
  addSectionTitle("Características Comportamentais");

  let pat = candidate.teste_comportamental;
  if (typeof pat === 'string') {
    try {
      pat = JSON.parse(pat);
    } catch (e) {
      pat = null;
    }
  }
  const isPatFilled = pat?.parte1?.length > 0 && pat?.parte2?.length > 0;
  const disc = candidate.disc_profile;

  if (isPatFilled || disc) {
    let resultadoPerfil = disc || "Analisado via DISC";
    let mainTrait = 'D';

    if (isPatFilled) {
      const ADJETIVO_PARA_FATOR = { "Pacato": "S", "Simpático": "I", "Temeroso": "C", "Convincente": "I", "Resoluto": "D", "Franco / Direto": "D", "Satisfeito": "S", "Amável": "S", "Egocêntrico": "D", "Respeitoso": "C", "Equilibrado": "S", "Obediente": "C", "Consciencioso": "C", "Sério": "C", "Empolgante": "I", "Cheio de Iniciativa": "D", "Alegre": "I", "Ousado": "D", "Diplomático": "C", "Prestativo": "S", "Estimado": "I", "Flexível": "I", "Cuidadoso": "C", "Justo": "C", "Paciente": "S", "Leal": "S", "Versátil": "I", "Vigoroso": "D", "Bondoso": "S", "Obstinado": "D", "Solidário": "S", "Popular": "I", "Indiferente": "D", "Audaz": "D", "Auto-confiante": "D", "Aventureiro": "D", "Discreto": "C", "Persistente": "S", "Sociável": "I", "Calmo": "S", "Eloquente": "I", "Generoso": "S", "Tranquilo": "S", "Convencional": "C", "Educado": "C", "Sentimental": "S", "Consistente": "S", "Corajoso": "D", "Carinhoso / Gentil": "S", "Impetuoso": "D", "Preocupado": "C", "Perseverante": "S", "Compreensivo": "S", "Competitivo": "D", "Tímido": "C", "Exigente": "D", "Influente": "I", "Cativante": "I", "Moderado / Humilde": "S", "Dinâmico": "D", "Persuasivo": "I", "Correto": "C", "Zeloso / Atencioso": "C", "Agradável": "S", "Bem humorado": "I", "Decidido": "D", "Na moda": "I", "Afável": "S", "Passivo": "S", "Responsivo": "I", "Tolerante": "S", "Organizado / Limpo": "C", "Confiante nos outros": "I", "Benquisto": "I", "Confuso": "C", "Descontraído": "I", "Polido": "C", "Egoísta": "D", "Dócil": "S", "Cínico": "D", "Culto": "C", "Despretensioso": "S", "Atraente": "I", "Despreocupado": "I", "Meticuloso": "C", "Dominante": "D", "Fora de série": "D", "Bom companheiro": "S", "Sofisticado": "C", "Caridoso": "S", "Animado": "I", "Espirituoso": "I", "Austero": "C", "Metódico": "C", "Autêntico": "D", "Assertivo": "D", "Altruísta": "S", "Comunicativo": "I", "Criativo": "I", "Seguro": "D" };
      const DISC_LABELS = { D: 'Dominância', I: 'Influência', S: 'Estabilidade', C: 'Conformidade' };
      const pts = { D: 0, I: 0, S: 0, C: 0 };
      pat.parte2.forEach(adj => {
        const f = ADJETIVO_PARA_FATOR[adj];
        if (f) pts[f]++;
      });
      const factors = ['D', 'I', 'S', 'C'].map(f => ({ key: f, pts: pts[f], label: DISC_LABELS[f] }));
      factors.sort((a, b) => b.pts - a.pts);
      mainTrait = factors[0].key;
      resultadoPerfil = `${factors[0].label} - ${factors[1].label}`;
    } else if (disc) {
      mainTrait = disc.charAt(0);
    }

    if (currentY > 275) { doc.addPage(); currentY = 20; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text(`Resultado Perfil: ${resultadoPerfil}`, margin, currentY);
    currentY += 10;

    // Lógica básica de mapeamento DISC
    const DISC_DATA = {
      'D': {
        p: ["• Orientação a resultados e foco em metas.", "• Decisão rápida e assertividade.", "• Independência e proatividade."],
        a: ["• Tendência à impaciência.", "• Comunicação excessivamente direta.", "• Pode ser percebido como autoritário."]
      },
      'I': {
        p: ["• Habilidade de comunicação e persuasão.", "• Entusiasmo e facilidade em networking.", "• Otimismo e criatividade."],
        a: ["• Dificuldade com detalhes técnicos.", "• Necessidade de aprovação social.", "• Pode perder o foco com facilidade."]
      },
      'S': {
        p: ["• Paciência e escuta ativa.", "• Lealdade e bom trabalho em equipe.", "• Estabilidade e persistência."],
        a: ["• Resistência a mudanças bruscas.", "• Dificuldade em lidar com conflitos.", "• Demora na tomada de decisão."]
      },
      'C': {
        p: ["• Precisão e atenção aos detalhes.", "• Organização e disciplina.", "• Pensamento analítico e lógico."],
        a: ["• Tendência ao perfeccionismo.", "• Crítica excessiva.", "• Pode parecer distante ou frio."]
      }
    };

    const traitData = DISC_DATA[mainTrait] || DISC_DATA['D'];

    if (currentY > 275) { doc.addPage(); currentY = 20; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text("Características predominantes:", margin, currentY);
    currentY += 6;
    traitData.p.forEach(p => {
      addWrappedText(p, 10, "normal", margin + 5);
    });
    currentY += 5;

    if (currentY > 275) { doc.addPage(); currentY = 20; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text("Pontos de atenção:", margin, currentY);
    currentY += 6;
    traitData.a.forEach(p => {
      addWrappedText(p, 10, "normal", margin + 5);
    });
  } else {
    if (currentY > 275) { doc.addPage(); currentY = 20; }
    doc.setFont("helvetica", "italic");
    doc.setFontSize(10);
    doc.setTextColor(150, 150, 150);
    doc.text("Teste comportamental não realizado pelo candidato.", margin, currentY);
    doc.setTextColor(0, 0, 0);
  }
  currentY += 10;

  // --- ADERÊNCIA AO PERFIL DA VAGA ---
  addSectionTitle("Aderência ao Perfil da Vaga");
  const aderenciaText = candidate.aderencia_perfil;
  if (aderenciaText) {
    addWrappedText(aderenciaText, 10, "normal");
    currentY += 5;
  } else {
    if (currentY > 275) { doc.addPage(); currentY = 20; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text("Pontos de aderência:", margin, currentY);
    currentY += 6;
    const aderencia = [
      "• Experiência compatível com os requisitos da vaga.",
      "• Perfil comportamental alinhado aos desafios do cargo.",
      "• Disponibilidade e motivação para o desafio."
    ];
    aderencia.forEach(p => {
      addWrappedText(p, 10, "normal", margin + 5);
    });
    currentY += 5;
  }

  // --- INFORMAÇÕES COMPLEMENTARES ---
  if (candidate.informacoes_complementares) {
    addSectionTitle("Informações Complementares");
    addWrappedText(candidate.informacoes_complementares, 10, "normal");
    currentY += 5;
  }

  // --- CONCLUSÃO ---
  if (currentY > 240) { doc.addPage(); currentY = 20; }
  addSectionTitle("Conclusão");
  const conclusaoTexto = candidate.conclusao || "Candidato apresenta boa aderência ao cargo, reunindo maturidade profissional e visão comercial consistente. Indicado para a próxima etapa do processo seletivo.";
  addWrappedText(conclusaoTexto, 10, "normal");
  currentY += 15;

  // --- ASSINATURAS ---
  if (currentY > 230) { doc.addPage(); currentY = 20; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text("Consultoras Responsáveis", margin, currentY);
  currentY += 15;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text("__________________________________", margin, currentY);
  doc.text("__________________________________", margin + 90, currentY);
  currentY += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text("Consultora/Recrutadora", margin + 5, currentY);
  doc.text("Consultora/Recrutadora", margin + 95, currentY);

  // Rodapé
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - margin - 20, doc.internal.pageSize.getHeight() - 10);
  }

  doc.save(`Parecer_${candidate.nome.replace(/\s+/g, '_')}.pdf`);
};

const STATUS_LABELS = {
  INSCRITO: 'Inscrito',
  TRIAGEM: 'Triagem',
  ENTREVISTA_RH: 'Entrevista RH',
  ENTREVISTA_GESTOR: 'Entrevista Gestor',
  TESTE_TECNICO: 'Teste Técnico',
  DINAMICA_GRUPO: 'Dinâmica',
  ENTREVISTA_FINAL: 'Ent. Final',
  PROPOSTA: 'Proposta',
  APROVADO: 'Aprovado',
  CLASSIFICADO: 'Classificado',
  REPROVADO: 'Reprovado',
  CONTRATADO: 'Contratado',
  ACEITOU_PROPOSTA: 'Aceitou Proposta',
  RECUSOU_PROPOSTA: 'Recusou Proposta',
}

const ADJETIVO_PARA_FATOR = {
  "Pacato": "S", "Simpático": "I", "Temeroso": "S", "Convincente": "I", "Resoluto": "D",
  "Franco / Direto": "D", "Satisfeito": "S", "Amável": "S", "Egocêntrico": "D", "Respeitoso": "C",
  "Equilibrado": "S", "Obediente": "C", "Consciencioso": "C", "Sério": "C", "Empolgante": "I",
  "Cheio de Iniciativa": "D", "Alegre": "I", "Ousado": "D", "Diplomático": "C", "Prestativo": "S",
  "Estimado": "I", "Flexível": "I", "Cuidadoso": "C", "Justo": "C", "Paciente": "S",
  "Leal": "S", "Versátil": "I", "Vigoroso": "D", "Bondoso": "S", "Obstinado": "D",
  "Solidário": "S", "Popular": "I", "Indiferente": "D", "Audaz": "D", "Auto-confiante": "D",
  "Aventureiro": "D", "Discreto": "C", "Persistente": "S", "Sociável": "I", "Calmo": "S",
  "Eloquente": "I", "Generoso": "S", "Tranquilo": "S", "Convencional": "C", "Educado": "C",
  "Sentimental": "S", "Consistente": "S", "Corajoso": "D", "Carinhoso / Gentil": "S", "Impetuoso": "D",
  "Preocupado": "C", "Perseverante": "S", "Compreensivo": "S", "Competitivo": "D", "Tímido": "C",
  "Exigente": "D", "Influente": "I", "Cativante": "I", "Moderado / Humilde": "S", "Dinâmico": "D",
  "Persuasivo": "I", "Correto": "C", "Zeloso / Atencioso": "C", "Agradável": "S", "Bem humorado": "I",
  "Decidido": "D", "Na moda": "I", "Afável": "S", "Passivo": "S", "Responsivo": "I",
  "Tolerante": "S", "Organizado / Limpo": "C", "Confiante nos outros": "I", "Benquisto": "I", "Confuso": "C",
  "Descontraído": "I", "Polido": "C", "Egoísta": "D", "Dócil": "S", "Cínico": "D",
  "Culto": "C", "Despretensioso": "S", "Atraente": "I", "Despreocupado": "I", "Meticuloso": "C",
  "Dominante": "D", "Fora de série": "D", "Bom companheiro": "S", "Sofisticado": "C", "Caridoso": "S",
  "Animado": "I", "Espirituoso": "I", "Austero": "C", "Metódico": "C", "Autêntico": "D",
  "Assertivo": "D", "Altruísta": "S", "Comunicativo": "I", "Criativo": "I", "Seguro": "D"
}



const DEFAULT_ITEMS_PER_PAGE = 5
const PAGE_SIZE_OPTIONS = [5, 10, 15]
const getColunaKey = (coluna) => String(coluna?.id ?? 'sem-etapa')
const CARD_ESTIMATED_HEIGHT = 150
const CARD_EMPTY_HEIGHT = 80
const COLUMN_STATIC_HEIGHT = 138
const COLUMN_MIN_HEIGHT = 520

const ESTADOS_BRASIL = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
]

export default function VagaKanban() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { empresaSelecionada } = useEmpresa()
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [filtroResultado, setFiltroResultado] = useState('TODOS')
  const [filtroMatch, setFiltroMatch] = useState('TODOS')
  const [filtroSubEtapa, setFiltroSubEtapa] = useState('TODOS')
  const [filtroEstado, setFiltroEstado] = useState('TODOS')
  const [filtroCidade, setFiltroCidade] = useState('')

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [movingCardId, setMovingCardId] = useState(null)
  const [kanban, setKanban] = useState(null)
  const [columnPages, setColumnPages] = useState({})
  const [columnPageSizes, setColumnPageSizes] = useState({})
  const [activeSubDrop, setActiveSubDrop] = useState(null)

  const [selectedIds, setSelectedIds] = useState([])
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false)
  const [templates, setTemplates] = useState([])
  const [instances, setInstances] = useState([])
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [selectedInstanceName, setSelectedInstanceName] = useState('')
  const [sendingNotifications, setSendingNotifications] = useState(false)
  const [loadingComboData, setLoadingComboData] = useState(false)
  const [canalEnvio, setCanalEnvio] = useState('whatsapp') // 'whatsapp' ou 'email'

  // Estados para Modal de Informações Complementares
  const [isInfoComplementaresModalOpen, setIsInfoComplementaresModalOpen] = useState(false)
  const [infoComplementaresCard, setInfoComplementaresCard] = useState(null)
  const [anotacoesEntrevista, setAnotacoesEntrevista] = useState('')
  const [sinteseEntrevista, setSinteseEntrevista] = useState('')
  const [aderenciaPerfil, setAderenciaPerfil] = useState('')
  const [infoComplementares, setInfoComplementares] = useState('')
  const [conclusao, setConclusao] = useState('')
  const [loadingIA, setLoadingIA] = useState(false)

  // === ESTADOS E LOGICA DO BOTÃO FLUTUANTE (FAB) DO COPILOTO IA ===
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [fabPosition, setFabPosition] = useState({ x: window.innerWidth - 80, y: window.innerHeight - 80 })
  const [isFabDragging, setIsFabDragging] = useState(false)
  const dragStart = useRef({ x: 0, y: 0 })
  const clickStart = useRef({ x: 0, y: 0 })

  // Recalcular posição do FAB caso a janela seja redimensionada
  useEffect(() => {
    const handleResize = () => {
      setFabPosition(prev => ({
        x: Math.min(window.innerWidth - 80, prev.x),
        y: Math.min(window.innerHeight - 80, prev.y)
      }))
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Controle de Arrastar do Botão Flutuante (FAB)
  const onFabMouseDown = (e) => {
    if (e.button !== 0) return
    dragStart.current = { x: e.clientX - fabPosition.x, y: e.clientY - fabPosition.y }
    clickStart.current = { x: e.clientX, y: e.clientY }
    setIsFabDragging(true)
  }

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isFabDragging) return
      const newX = Math.max(10, Math.min(window.innerWidth - 70, e.clientX - dragStart.current.x))
      const newY = Math.max(10, Math.min(window.innerHeight - 70, e.clientY - dragStart.current.y))
      setFabPosition({ x: newX, y: newY })
    }

    const handleMouseUp = (e) => {
      if (!isFabDragging) return
      setIsFabDragging(false)
      const diffX = Math.abs(e.clientX - clickStart.current.x)
      const diffY = Math.abs(e.clientY - clickStart.current.y)
      if (diffX < 5 && diffY < 5) {
        setIsChatOpen(true)
      }
    }

    if (isFabDragging) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isFabDragging])

  const handleOpenInfoComplementares = (card) => {
    setInfoComplementaresCard(card)
    setAnotacoesEntrevista(card?.anotacoes_entrevista || '')
    setSinteseEntrevista(card?.sintese_entrevista || '')
    setAderenciaPerfil(card?.aderencia_perfil || '')
    setInfoComplementares(card?.informacoes_complementares || '')
    setConclusao(card?.conclusao || '')
    setIsInfoComplementaresModalOpen(true)
  }

  const handleSaveInfoComplementares = async () => {
    if (!infoComplementaresCard) return
    try {
      const candidaturaId = getCardMoveId(infoComplementaresCard)
      const res = await api.atualizarInformacoesComplementares(candidaturaId, {
        anotacoes_entrevista: anotacoesEntrevista,
        sintese_entrevista: sinteseEntrevista,
        aderencia_perfil: aderenciaPerfil,
        informacoes_complementares: infoComplementares,
        conclusao: conclusao
      })

      // Atualiza o estado local do Kanban imediatamente para refletir na tela sem depender do delay do fetch
      if (res?.candidatura) {
        setKanban(prev => {
          if (!prev || !prev.colunas) return prev
          return {
            ...prev,
            colunas: prev.colunas.map(col => ({
              ...col,
              cards: col.cards.map(c => 
                String(getCardMoveId(c)) === String(candidaturaId)
                  ? { ...c, ...res.candidatura }
                  : c
              )
            }))
          }
        })
      }

      toast({ title: 'Sucesso', description: 'Informações complementares salvas.' })
      setIsInfoComplementaresModalOpen(false)
      loadKanban(true)
    } catch (err) {
      toast({
        title: 'Erro',
        description: err?.message || 'Falha ao salvar informações.',
        variant: 'destructive',
      })
    }
  }

  const handleGerarParecerIAModal = async () => {
    if (!infoComplementaresCard) return
    const candidaturaId = getCardMoveId(infoComplementaresCard)
    const nomeCandidato = infoComplementaresCard.nome || infoComplementaresCard.candidato_nome || 'Candidato'
    
    setLoadingIA(true)
    try {
      // 1. Salva o estado atual das anotações e informações antes de rodar a IA para garantir que use os dados mais recentes
      await api.atualizarInformacoesComplementares(candidaturaId, {
        anotacoes_entrevista: anotacoesEntrevista,
        sintese_entrevista: sinteseEntrevista,
        aderencia_perfil: aderenciaPerfil,
        informacoes_complementares: infoComplementares,
        conclusao: conclusao
      })
      
      // 2. Chama a geração por IA
      const res = await api.gerarParecerIA(candidaturaId)
      
      // 3. Atualiza os estados locais do modal com o retorno da IA
      if (res?.candidatura) {
        setSinteseEntrevista(res.candidatura.sintese_entrevista || '')
        setAderenciaPerfil(res.candidatura.aderencia_perfil || '')
        setConclusao(res.candidatura.conclusao || '')

        // Atualiza o estado local do Kanban imediatamente para refletir na tela sem depender do delay do fetch
        setKanban(prev => {
          if (!prev || !prev.colunas) return prev
          return {
            ...prev,
            colunas: prev.colunas.map(col => ({
              ...col,
              cards: col.cards.map(c => 
                String(getCardMoveId(c)) === String(candidaturaId)
                  ? { ...c, ...res.candidatura }
                  : c
              )
            }))
          }
        })
      }
      
      toast({
        title: 'Parecer gerado com sucesso!',
        description: `Informações de ${nomeCandidato} analisadas e preenchidas via IA.`,
      })
      loadKanban(true)
    } catch (err) {
      toast({
        title: 'Erro ao gerar parecer com IA',
        description: err?.message || 'Falha ao processar dados com IA.',
        variant: 'destructive',
      })
    } finally {
      setLoadingIA(false)
    }
  }

  // Fetch templates and instances on modal open
  useEffect(() => {
    if (isNotificationModalOpen) {
      loadTemplatesAndInstances()
    }
  }, [isNotificationModalOpen])

  const loadTemplatesAndInstances = async () => {
    try {
      setLoadingComboData(true)
      // Reset prior selection to avoid stale state and incorrect button enablement
      setSelectedTemplateId('')
      setSelectedInstanceName('')
      setTemplates([])
      setInstances([])

      // Load templates and WhatsApp instances in parallel
      const templatesPromise = api.getModelosMensagens()
      const instancesPromise = empresaSelecionada?.id 
        ? api.getWhatsAppInstancias(empresaSelecionada.id)
        : Promise.resolve([])

      const [templatesRes, instancesRes] = await Promise.all([
        templatesPromise,
        instancesPromise
      ])

      console.log("📨 [VagaKanban] Modelos retornados:", templatesRes)
      console.log("📨 [VagaKanban] Instâncias retornadas:", instancesRes)

      // 1. Process message templates
      const activeTemplates = (templatesRes?.modelos || []).filter(t => t.status === 'ATIVO')
      setTemplates(activeTemplates)
      if (activeTemplates.length > 0) {
        setSelectedTemplateId(activeTemplates[0].id)
      }

      // 2. Process WhatsApp instances
      const connectedInstances = (instancesRes || []).filter(inst => {
        const st = (inst.status || '').toLowerCase().trim()
        return st === 'open' || st === 'connected' || st === 'conectado'
      })
      setInstances(connectedInstances)
      if (connectedInstances.length > 0) {
        setSelectedInstanceName(connectedInstances[0].instance_name)
      }
    } catch (err) {
      console.error("Erro ao carregar templates/instâncias:", err)
      toast({
        title: "Erro ao carregar dados",
        description: "Não foi possível carregar os modelos de mensagem ou instâncias de WhatsApp.",
        variant: "destructive"
      })
    } finally {
      setLoadingComboData(false)
    }
  }

  const handleSendNotifications = async () => {
    if (!selectedTemplateId) {
      toast({
        title: "Erro",
        description: "Selecione um modelo de mensagem.",
        variant: "destructive"
      })
      return
    }
    if (canalEnvio === 'whatsapp' && !selectedInstanceName) {
      toast({
        title: "Erro",
        description: "Selecione uma instância do WhatsApp conectada.",
        variant: "destructive"
      })
      return
    }

    try {
      setSendingNotifications(true)

      let res;
      if (canalEnvio === 'whatsapp') {
        res = await api.notificarBulk({
          candidatos_ids: selectedIds,
          vaga_id: Number(id),
          modelo_id: Number(selectedTemplateId),
          instance_name: selectedInstanceName
        })
        toast({
          title: "Disparo agendado!",
          description: `${res.sucessos} candidato(s) foram enfileirado(s) para disparo no WhatsApp com sucesso.`
        })
      } else {
        res = await api.notificarEmailBulk({
          candidatos_ids: selectedIds,
          vaga_id: Number(id),
          modelo_id: Number(selectedTemplateId)
        })
        toast({
          title: "Disparo via E-mail concluído!",
          description: `${res.sucessos} e-mail(s) foram enviados com sucesso.`
        })
      }

      setSelectedIds([])
      setIsNotificationModalOpen(false)
    } catch (err) {
      console.error("Erro no disparo em massa:", err)
      toast({
        title: "Erro no disparo",
        description: err?.message || "Ocorreu um erro ao enviar as notificações.",
        variant: "destructive"
      })
    } finally {
      setSendingNotifications(false)
    }
  }


  const getCardMoveId = (card) => card?.candidato_vaga_id || card?.id

  const renderCard = (card, index, coluna) => {
    const cardMoveId = getCardMoveId(card)
    const scoreMatch = Number.isFinite(Number(card.score_match)) ? Number(card.score_match) : 0
    const isSelected = selectedIds.includes(cardMoveId)

    const toggleSelectCard = (e) => {
      e.stopPropagation()
      if (isSelected) {
        setSelectedIds(prev => prev.filter(id => id !== cardMoveId))
      } else {
        setSelectedIds(prev => [...prev, cardMoveId])
      }
    }

    // Calcular as porcentagens DISC do perfil Natural (parte2) do teste comportamental
    let discPercentages = null
    if (card.teste_comportamental) {
      try {
        const tc = typeof card.teste_comportamental === 'string'
          ? JSON.parse(card.teste_comportamental)
          : card.teste_comportamental
        if (tc && Array.isArray(tc.parte2) && tc.parte2.length > 0) {
          const counts = { D: 0, I: 0, S: 0, C: 0 }
          tc.parte2.forEach(adj => {
            const f = ADJETIVO_PARA_FATOR[adj]
            if (f) counts[f]++
          })
          const total = tc.parte2.length
          if (total > 0) {
            discPercentages = {
              D: Math.round((counts.D / total) * 100),
              I: Math.round((counts.I / total) * 100),
              S: Math.round((counts.S / total) * 100),
              C: Math.round((counts.C / total) * 100),
            }
          }
        }
      } catch (e) {
        console.warn("Erro ao calcular DISC para card:", e)
      }
    }

    return (
      <div
        key={`card-${coluna.id}-${cardMoveId}-${index}`}
        draggable={Boolean(cardMoveId)}
        onDragStart={(event) => onDragStart(event, card, coluna)}
        className={`p-3 rounded-md border shadow-sm cursor-grab active:cursor-grabbing transition-all ${isSelected ? 'border-primary/60 bg-primary/5 shadow-md' : 'border-border bg-background'
          } ${String(movingCardId) === String(cardMoveId) ? 'opacity-50' : ''
          }`}
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center min-w-0 flex-1">
            <div
              onClick={toggleSelectCard}
              className={`w-4 h-4 rounded border flex items-center justify-center mr-2 cursor-pointer flex-shrink-0 transition-colors ${isSelected
                ? 'bg-primary border-primary text-primary-foreground'
                : 'border-muted-foreground/30 bg-background hover:border-primary/50'
                }`}
            >
              {isSelected && (
                <svg className="w-2.5 h-2.5 stroke-current fill-none animate-in zoom-in-50 duration-150" viewBox="0 0 24 24" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </div>
            <p className="font-medium text-sm leading-snug truncate">{card.nome || card.candidato_nome || 'Candidato'}</p>
          </div>
          <div className="flex items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground">
                  <MoreVertical className="w-3.5 h-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => handleAlterarResultado(card, coluna, 'APROVADO')}>
                  Aprovado
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleAlterarResultado(card, coluna, 'CLASSIFICADO')}>
                  Classificado
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleAlterarResultado(card, coluna, 'REPROVADO')}>
                  Reprovado
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => handleAlterarResultado(card, coluna, 'ACEITOU_PROPOSTA')}
                  className="text-emerald-600 focus:text-emerald-600 focus:bg-emerald-50"
                >
                  Aceitou Proposta
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => handleAlterarResultado(card, coluna, 'RECUSOU_PROPOSTA')}
                  className="text-rose-600 focus:text-rose-600 focus:bg-rose-50"
                >
                  Recusou Proposta
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleOpenInfoComplementares(card)}>
                  <MessageSquareText className="w-4 h-4 mr-2" />
                  Informações Complementares
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleDownloadParecer(card)}>
                  <FileText className="w-4 h-4 mr-2" />
                  Download Parecer
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleGerarParecerIA(card)}>
                  <Sparkles className="w-4 h-4 mr-2 text-indigo-500" />
                  Parecer IA
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate(`/ats/candidatos/${card.candidato_id || card.id}?tab=anotacoes`)}>
                  <Scale className="w-4 h-4 mr-2" />
                  Documentos Jurídicos
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate(`/ats/candidatos/${card.candidato_id || card.id}/disc`)}>
                  <BarChart3 className="w-4 h-4 mr-2" />
                  Visualizar DISC
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => handleDeletarCandidatura(card)}
                  className="text-rose-600 focus:text-rose-600 focus:bg-rose-50"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Remover da Vaga
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <GripVertical className="w-4 h-4 text-muted-foreground flex-shrink-0 cursor-grab active:cursor-grabbing" />
          </div>
        </div>

        <div className="mb-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-muted-foreground">Match</span>
            <span className="text-xs font-semibold text-primary">
              {Math.round(scoreMatch > 1 ? scoreMatch : scoreMatch * 100)}%
            </span>
          </div>
          <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-green-500 transition-all duration-300"
              style={{ width: `${Math.min(100, scoreMatch > 1 ? scoreMatch : scoreMatch * 100)}%` }}
            />
          </div>
        </div>

        {discPercentages && (
          <div className="mt-2 flex items-center justify-between bg-muted/40 p-1.5 rounded text-[10px] font-bold text-muted-foreground tracking-tight select-none">
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: '#EF4444' }} />
              <span>D: {discPercentages.D}%</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: '#F59E0B' }} />
              <span>I: {discPercentages.I}%</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: '#10B981' }} />
              <span>S: {discPercentages.S}%</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: '#3B82F6' }} />
              <span>C: {discPercentages.C}%</span>
            </div>
          </div>
        )}

        <p className="text-xs text-muted-foreground mt-2 truncate">
          {card.email || card.candidato_email}
        </p>

        <div className="mt-2 flex flex-wrap gap-1">
          <Badge variant="outline" className="text-[10px]">
            {STATUS_LABELS[card.status_candidatura] || card.status_candidatura || 'Inscrito'}
          </Badge>
          {(card.cidade || card.estado) && (
            <Badge variant="outline" className="text-[10px] gap-1 font-normal bg-muted/40 text-muted-foreground border-border">
              <MapPin className="w-2.5 h-2.5 shrink-0 text-primary" />
              <span className="truncate">{[card.cidade, card.estado].filter(Boolean).join(' - ')}</span>
            </Badge>
          )}
          {(card.telefone || card.candidato_telefone) && (
            <Badge variant="secondary" className="text-[10px]">
              {card.telefone || card.candidato_telefone}
            </Badge>
          )}
          {card.resultado_etapa && card.resultado_etapa !== 'EM_ANALISE' && (
            <Badge className={`text-[10px] ${card.resultado_etapa === 'ACEITOU_PROPOSTA' ? 'bg-emerald-500 text-white' :
              card.resultado_etapa === 'RECUSOU_PROPOSTA' ? 'bg-rose-500 text-white' :
                card.resultado_etapa === 'CLASSIFICADO' ? 'bg-amber-500 text-white' :
                  'bg-blue-500 text-white'
              }`}>
              {STATUS_LABELS[card.resultado_etapa] || card.resultado_etapa}
            </Badge>
          )}
          {card.sub_etapa_nome && (
            <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20">
              {card.sub_etapa_nome}
            </Badge>
          )}
        </div>
      </div>
    )
  }

  useEffect(() => {
    loadKanban()
  }, [id, empresaSelecionada?.id])

  const loadKanban = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true)
      else setLoading(true)

      // Passar empresa_id como query param
      const queryParams = {}
      if (empresaSelecionada?.id) {
        queryParams.empresa_id = empresaSelecionada.id
      }
      const data = await api.getKanbanVaga(id, queryParams)
      setKanban(data)
    } catch (err) {
      setKanban(null)
      toast({
        title: 'Erro ao carregar Kanban',
        description: err?.message || 'Não foi possível carregar o fluxo da vaga.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const onDragStart = (event, card, colunaOrigem) => {
    const payload = {
      candidaturaId: getCardMoveId(card),
      colunaOrigemId: colunaOrigem?.id,
      colunaOrigemTitulo: colunaOrigem?.titulo,
    }
    event.dataTransfer.setData('application/json', JSON.stringify(payload))
    event.dataTransfer.effectAllowed = 'move'
  }


  const onDragOver = (event) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }

  const onDragLeave = () => {
    setActiveSubDrop(null)
  }

  const moverLocalmente = (colunaOrigemId, colunaDestinoId, candidaturaId, subEtapa = null) => {
    if (!kanban?.colunas?.length) return null

    const snapshot = JSON.parse(JSON.stringify(kanban))
    const colunas = [...kanban.colunas]

    const origemIdx = colunas.findIndex((c) => String(c.id) === String(colunaOrigemId))
    const destinoIdx = colunas.findIndex((c) => String(c.id) === String(colunaDestinoId))
    if (origemIdx < 0 || destinoIdx < 0) return snapshot

    const cardsOrigem = [...(colunas[origemIdx].cards || [])]
    const cardIdx = cardsOrigem.findIndex((c) => String(getCardMoveId(c)) === String(candidaturaId))
    if (cardIdx < 0) return snapshot

    const [card] = cardsOrigem.splice(cardIdx, 1)

    // Se for a mesma coluna, usamos a lista já modificada (cardsOrigem)
    const cardsDestino = (origemIdx === destinoIdx) ? cardsOrigem : [...(colunas[destinoIdx].cards || [])]

    cardsDestino.unshift({
      ...card,
      etapa_atual_id: colunas[destinoIdx].id,
      etapa_atual: colunas[destinoIdx].titulo,
      sub_etapa_id: subEtapa?.id || null,
      sub_etapa_nome: subEtapa?.titulo || subEtapa?.nome || null,
    })

    colunas[origemIdx] = {
      ...colunas[origemIdx],
      cards: cardsOrigem,
      total: cardsOrigem.length,
    }

    if (origemIdx !== destinoIdx) {
      colunas[destinoIdx] = {
        ...colunas[destinoIdx],
        cards: cardsDestino,
        total: cardsDestino.length,
      }
    }

    setKanban((prev) => ({ ...prev, colunas }))
    return snapshot
  }

  const onDropCard = async (event, colunaDestino, subEtapa = null) => {
    event.preventDefault()
    event.stopPropagation()
    setActiveSubDrop(null)

    if (!colunaDestino?.id) return

    let payload
    try {
      payload = JSON.parse(event.dataTransfer.getData('application/json') || '{}')
    } catch {
      return
    }

    const { candidaturaId, colunaOrigemId } = payload
    // Se for para a mesma etapa e mesma subetapa, ignora
    // Mas se for para a mesma etapa e subetapa DIFERENTE, permite
    if (!candidaturaId) return

    // Buscar o card atual para ver a subetapa atual
    const cardAtual = kanban.colunas.flatMap(c => c.cards).find(c => String(getCardMoveId(c)) === String(candidaturaId));
    const subEtapaAtualId = cardAtual?.sub_etapa_id;

    if (String(colunaOrigemId) === String(colunaDestino.id) && String(subEtapaAtualId || '') === String(subEtapa?.id || '')) {
      return
    }

    const snapshot = moverLocalmente(colunaOrigemId, colunaDestino.id, candidaturaId, subEtapa)
    setMovingCardId(candidaturaId)

    try {
      await api.moverCandidaturaEtapa(candidaturaId, {
        vaga_id: Number(id),
        etapa_destino_id: colunaDestino.id,
        etapa_destino: colunaDestino.titulo,
        etapa_id: colunaDestino.id,
        etapa_titulo: colunaDestino.titulo,
        sub_etapa_id: subEtapa?.id || null,
        sub_etapa_nome: subEtapa?.titulo || subEtapa?.nome || null,
      })

      const msg = subEtapa ? `Movido para ${colunaDestino.titulo} > ${subEtapa.titulo || subEtapa.nome}` : `Movido para ${colunaDestino.titulo}.`
      toast({ title: 'Candidato movido', description: msg })
    } catch (err) {
      if (snapshot) setKanban(snapshot)
      toast({
        title: 'Erro ao mover candidato',
        description: err?.message || 'Falha ao atualizar a etapa da candidatura.',
        variant: 'destructive',
      })
    } finally {
      setMovingCardId(null)
    }
  }

  const handleDownloadParecer = async (card) => {
    try {
      toast({ title: 'Gerando Parecer', description: 'Buscando dados completos do candidato...' });

      const candidatoId = card.candidato_id || card.id;
      if (!candidatoId) throw new Error("ID do candidato não encontrado.");

      const fullCandidate = await api.getCandidato(candidatoId, { empresa_id: empresaSelecionada?.id });
      let fullVaga = kanban.vaga;
      try {
        fullVaga = await api.getVaga(Number(id), { empresa_id: empresaSelecionada?.id });
      } catch (e) {
        console.warn("Falha ao buscar vaga completa, usando dados do kanban", e);
      }

      const candidateForPdf = {
        ...fullCandidate,
        sintese_entrevista: card.sintese_entrevista,
        aderencia_perfil: card.aderencia_perfil,
        informacoes_complementares: card.informacoes_complementares,
        conclusao: card.conclusao,
      };

      // Carregar logo se existir
      let logoBase64 = null;
      const logoUrl = empresaSelecionada?.logo_url || '/_ 1@300x.png'; // Fallback para a logo do sistema

      if (logoUrl) {
        try {
          logoBase64 = await new Promise((resolve) => {
            const img = new Image();
            // Resolve problema de cross-origin se a URL for externa
            if (logoUrl.startsWith('http')) {
              img.crossOrigin = 'Anonymous';
            }

            img.onload = () => {
              const cropY = img.height > 120 ? 50 : 0;
              const croppedHeight = img.height > 120 ? (img.height - 100) : img.height;

              // Limita largura em 600px para manter alta qualidade e reduzir peso do PDF
              const targetWidth = Math.min(img.width, 600);
              const scale = targetWidth / img.width;
              const targetHeight = Math.round(croppedHeight * scale);

              const canvas = document.createElement('canvas');
              canvas.width = targetWidth;
              canvas.height = targetHeight;
              const ctx = canvas.getContext('2d');

              // Garante fundo transparente limpando o canvas
              ctx.clearRect(0, 0, targetWidth, targetHeight);

              // Recorta as margens de 50px do topo/base e desenha no canvas
              ctx.drawImage(img, 0, cropY, img.width, croppedHeight, 0, 0, targetWidth, targetHeight);

              try {
                // Usa PNG para preservar transparência (evita fundo preto)
                resolve({ data: canvas.toDataURL('image/png'), width: targetWidth, height: targetHeight });
              } catch (e) {
                resolve({ data: canvas.toDataURL('image/png'), width: targetWidth, height: targetHeight });
              }
            };
            img.onerror = () => {
              console.warn("Falha ao carregar imagem da logo:", logoUrl);
              resolve(null);
            };

            // Se for relativa, garante que use a origem correta
            img.src = logoUrl.startsWith('http') ? logoUrl : `${window.location.origin}${logoUrl}`;
          });
        } catch (e) {
          console.error("Erro no processamento da logo:", e);
        }
      }

      generateParecerPDF(candidateForPdf, fullVaga, logoBase64, empresaSelecionada);

      toast({ title: 'Sucesso', description: 'Parecer gerado com sucesso!' });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Erro ao gerar parecer',
        description: err?.message || 'Falha ao buscar dados para o PDF.',
        variant: 'destructive',
      });
    }
  };

  const handleAlterarResultado = async (card, coluna, resultado) => {
    const candidaturaId = getCardMoveId(card)
    try {
      setMovingCardId(candidaturaId)
      await api.moverCandidaturaEtapa(candidaturaId, {
        vaga_id: Number(id),
        etapa_destino_id: coluna.id,
        etapa_destino: coluna.titulo,
        etapa_id: coluna.id,
        etapa_titulo: coluna.titulo,
        resultado: resultado
      })

      toast({ title: 'Resultado atualizado', description: `Candidato sinalizado como: ${STATUS_LABELS[resultado] || resultado}.` })
      loadKanban(true)
    } catch (err) {
      toast({
        title: 'Erro ao atualizar resultado',
        description: err?.message || 'Falha ao atualizar o resultado da etapa.',
        variant: 'destructive',
      })
    } finally {
      setMovingCardId(null)
    }
  }

  const handleDeletarCandidatura = async (card) => {
    const nomeCandidato = card.nome || card.candidato_nome || 'Candidato'
    const candidaturaId = getCardMoveId(card)
    if (!window.confirm(`Tem certeza que deseja remover ${nomeCandidato} desta vaga? Esta ação não pode ser desfeita.`)) {
      return
    }

    try {
      setMovingCardId(candidaturaId)
      await api.deletarCandidatura(candidaturaId)
      toast({ title: 'Sucesso', description: 'Candidatura removida com sucesso.' })
      loadKanban(true)
    } catch (err) {
      toast({
        title: 'Erro ao remover candidatura',
        description: err?.message || 'Falha ao remover a candidatura.',
        variant: 'destructive',
      })
    } finally {
      setMovingCardId(null)
    }
  }

  const handleGerarParecerIA = async (card) => {
    const candidaturaId = getCardMoveId(card)
    const nomeCandidato = card.nome || card.candidato_nome || 'Candidato'
    
    toast({
      title: 'Processando com IA...',
      description: `Analisando dados de ${nomeCandidato}. Isso pode levar alguns segundos.`,
    })

    try {
      setMovingCardId(candidaturaId)
      await api.gerarParecerIA(candidaturaId)
      toast({
        title: 'Parecer gerado com sucesso!',
        description: `Informações de ${nomeCandidato} analisadas e preenchidas via IA.`,
      })
      loadKanban(true)
    } catch (err) {
      toast({
        title: 'Erro ao gerar parecer com IA',
        description: err?.message || 'Falha ao comunicar com o servidor de IA.',
        variant: 'destructive',
      })
    } finally {
      setMovingCardId(null)
    }
  }

  const allowDrop = (event) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-40" />
        </div>
        <div className="border rounded-lg bg-white overflow-hidden">
          <div className="overflow-x-auto overflow-y-auto">
            <div className="flex flex-nowrap gap-3 p-3 min-w-min">
              <Skeleton className="min-w-[270px] max-w-[270px] h-[520px] flex-shrink-0 rounded-lg" />
              <Skeleton className="min-w-[270px] max-w-[270px] h-[520px] flex-shrink-0 rounded-lg hidden md:block" />
              <Skeleton className="min-w-[270px] max-w-[270px] h-[520px] flex-shrink-0 rounded-lg hidden lg:block" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!kanban) {
    return (
      <div className="space-y-6">
        <Link to="/ats/vagas">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </Button>
        </Link>
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Não foi possível carregar o Kanban desta vaga.
          </CardContent>
        </Card>
      </div>
    )
  }

  const allCardsAllColumns = kanban?.colunas?.flatMap(col => col.cards || []) || []
  const countTotal = allCardsAllColumns.length
  const countSemClassificacao = allCardsAllColumns.filter(c => !c.resultado_etapa || c.resultado_etapa === 'EM_ANALISE').length
  const countAprovados = allCardsAllColumns.filter(c => c.resultado_etapa === 'APROVADO').length
  const countClassificados = allCardsAllColumns.filter(c => c.resultado_etapa === 'CLASSIFICADO').length
  const countReprovados = allCardsAllColumns.filter(c => c.resultado_etapa === 'REPROVADO').length

  const todasSubEtapas = kanban?.colunas?.flatMap(col => col.sub_etapas || []) || []
  const subEtapasUnicas = Array.from(new Map(todasSubEtapas.map(s => [String(s.id || s.nome || s.titulo), s])).values())

  const isFiltroAtivo = Boolean(searchTerm || filtroResultado !== 'TODOS' || filtroMatch !== 'TODOS' || filtroSubEtapa !== 'TODOS' || filtroEstado !== 'TODOS' || filtroCidade)

  const limparFiltros = () => {
    setSearchTerm('')
    setFiltroResultado('TODOS')
    setFiltroMatch('TODOS')
    setFiltroSubEtapa('TODOS')
    setFiltroEstado('TODOS')
    setFiltroCidade('')
  }

const normalizeText = (text) => {
  if (!text) return ''
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

  const matchFilter = (card) => {
    // 1. Filtro de Texto (Nome, E-mail, Telefone, CPF, Cidade, Estado, Endereço)
    if (searchTerm) {
      const term = normalizeText(searchTerm)
      const nome = normalizeText(card.nome || card.candidato_nome)
      const email = normalizeText(card.email || card.candidato_email)
      const telefone = normalizeText(card.telefone || card.candidato_telefone)
      const cpf = normalizeText(card.cpf)
      const cidade = normalizeText(card.cidade)
      const estado = normalizeText(card.estado)
      const endereco = normalizeText(card.endereco)
      if (
        !nome.includes(term) &&
        !email.includes(term) &&
        !telefone.includes(term) &&
        !cpf.includes(term) &&
        !cidade.includes(term) &&
        !estado.includes(term) &&
        !endereco.includes(term)
      ) {
        return false
      }
    }

    // 2. Filtro de Estado (UF) - Correspondência exata da sigla
    if (filtroEstado && filtroEstado !== 'TODOS') {
      const estadoCard = String(card.estado || '').toUpperCase().trim()
      if (estadoCard !== filtroEstado.toUpperCase().trim()) {
        return false
      }
    }

    // 3. Filtro de Cidade / Região (Insensível a acentos e maiúsculas/minúsculas)
    if (filtroCidade && filtroCidade.trim()) {
      const cidTerm = normalizeText(filtroCidade)
      const cidadeCard = normalizeText(card.cidade)
      const enderecoCard = normalizeText(card.endereco)
      if (!cidadeCard.includes(cidTerm) && !enderecoCard.includes(cidTerm)) {
        return false
      }
    }

    // 4. Filtro de Classificação / Resultado da Etapa
    if (filtroResultado !== 'TODOS') {
      const res = card.resultado_etapa
      if (filtroResultado === 'SEM_CLASSIFICACAO') {
        if (res && res !== 'EM_ANALISE') return false
      } else if (filtroResultado === 'APROVADO') {
        if (res !== 'APROVADO') return false
      } else if (filtroResultado === 'CLASSIFICADO') {
        if (res !== 'CLASSIFICADO') return false
      } else if (filtroResultado === 'REPROVADO') {
        if (res !== 'REPROVADO') return false
      } else if (filtroResultado === 'ACEITOU_PROPOSTA') {
        if (res !== 'ACEITOU_PROPOSTA') return false
      } else if (filtroResultado === 'RECUSOU_PROPOSTA') {
        if (res !== 'RECUSOU_PROPOSTA') return false
      }
    }

    // 5. Filtro por Match %
    if (filtroMatch !== 'TODOS') {
      const score = Number.isFinite(Number(card.score_match)) ? Number(card.score_match) : 0
      const scorePct = score > 1 ? score : score * 100
      if (filtroMatch === 'MATCH_80' && scorePct < 80) return false
      if (filtroMatch === 'MATCH_50' && scorePct < 50) return false
      if (filtroMatch === 'MATCH_BAIXO' && scorePct >= 50) return false
    }

    // 6. Filtro por Subetapa
    if (filtroSubEtapa !== 'TODOS') {
      if (String(card.sub_etapa_id || card.sub_etapa_nome || '') !== String(filtroSubEtapa)) {
        return false
      }
    }

    return true
  }

  const totalCandidatosFiltrados = kanban?.colunas?.reduce((acc, col) => {
    return acc + (col.cards || []).filter(matchFilter).length
  }, 0) || 0

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" className="gap-2" onClick={() => navigate(`/ats/vagas/${id}`)}>
            <ArrowLeft className="w-4 h-4" />
            Voltar para vaga
          </Button>
          <div className="flex flex-col">
            <span className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wider">
              {kanban.vaga?.titulo}
            </span>
            <h1 className="text-2xl font-bold">Kanban do Processo</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5 py-1 px-2.5">
            <Users className="w-3.5 h-3.5 text-primary" />
            <span className="font-semibold">{kanban.total_candidaturas || countTotal}</span> candidaturas
          </Badge>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setIsImportModalOpen(true)}>
            <FileSpreadsheet className="w-4 h-4" />
            Importar
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => loadKanban(true)} disabled={refreshing}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Barra de Filtros do Kanban */}
      <Card className="bg-card shadow-xs border-border/80">
        <CardContent className="p-3 sm:p-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Pílulas de Classificação Rápida */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mr-1">
                <Filter className="w-3.5 h-3.5 text-primary" /> Classificação:
              </span>
              
              {/* Todos */}
              <button
                type="button"
                onClick={() => setFiltroResultado('TODOS')}
                className={`group inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                  filtroResultado === 'TODOS'
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                    : 'bg-card text-foreground hover:bg-muted hover:text-primary border-border hover:border-primary/40'
                }`}
              >
                <span>Todos</span>
                <span className={`inline-flex items-center justify-center px-1.5 py-0 text-[10px] font-semibold h-4 rounded-full ${
                  filtroResultado === 'TODOS'
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'bg-muted text-muted-foreground group-hover:bg-primary/15 group-hover:text-primary'
                }`}>
                  {countTotal}
                </span>
              </button>

              {/* Sem Classificação */}
              <button
                type="button"
                onClick={() => setFiltroResultado('SEM_CLASSIFICACAO')}
                className={`group inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                  filtroResultado === 'SEM_CLASSIFICACAO'
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                    : 'bg-card text-foreground hover:bg-muted hover:text-primary border-border hover:border-primary/40'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <span>Sem Classificação</span>
                <span className={`inline-flex items-center justify-center px-1.5 py-0 text-[10px] font-semibold h-4 rounded-full ${
                  filtroResultado === 'SEM_CLASSIFICACAO'
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'bg-muted text-muted-foreground group-hover:bg-primary/15 group-hover:text-primary'
                }`}>
                  {countSemClassificacao}
                </span>
              </button>

              {/* Aprovados */}
              <button
                type="button"
                onClick={() => setFiltroResultado('APROVADO')}
                className={`group inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                  filtroResultado === 'APROVADO'
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                    : 'bg-card text-foreground hover:bg-muted hover:text-primary border-border hover:border-primary/40'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span>Aprovados</span>
                <span className={`inline-flex items-center justify-center px-1.5 py-0 text-[10px] font-semibold h-4 rounded-full ${
                  filtroResultado === 'APROVADO'
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'bg-muted text-muted-foreground group-hover:bg-primary/15 group-hover:text-primary'
                }`}>
                  {countAprovados}
                </span>
              </button>

              {/* Classificados */}
              <button
                type="button"
                onClick={() => setFiltroResultado('CLASSIFICADO')}
                className={`group inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                  filtroResultado === 'CLASSIFICADO'
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                    : 'bg-card text-foreground hover:bg-muted hover:text-primary border-border hover:border-primary/40'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                <span>Classificados</span>
                <span className={`inline-flex items-center justify-center px-1.5 py-0 text-[10px] font-semibold h-4 rounded-full ${
                  filtroResultado === 'CLASSIFICADO'
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'bg-muted text-muted-foreground group-hover:bg-primary/15 group-hover:text-primary'
                }`}>
                  {countClassificados}
                </span>
              </button>

              {/* Reprovados */}
              <button
                type="button"
                onClick={() => setFiltroResultado('REPROVADO')}
                className={`group inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                  filtroResultado === 'REPROVADO'
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                    : 'bg-card text-foreground hover:bg-muted hover:text-primary border-border hover:border-primary/40'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                <span>Reprovados</span>
                <span className={`inline-flex items-center justify-center px-1.5 py-0 text-[10px] font-semibold h-4 rounded-full ${
                  filtroResultado === 'REPROVADO'
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'bg-muted text-muted-foreground group-hover:bg-primary/15 group-hover:text-primary'
                }`}>
                  {countReprovados}
                </span>
              </button>
            </div>

            {/* Filtros de Busca e Dropdowns */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-48 sm:w-56">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Buscar nome, email, tel..."
                  className="pl-8 h-8 text-xs bg-background"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              {/* Select de Estado (UF) */}
              <div className="w-[110px]">
                <Select value={filtroEstado} onValueChange={setFiltroEstado}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Estado (UF)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODOS">Todos UF</SelectItem>
                    {ESTADOS_BRASIL.map(uf => (
                      <SelectItem key={uf} value={uf}>{uf}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Input de Cidade / Região */}
              <div className="relative w-36 sm:w-44">
                <MapPin className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Cidade / Região..."
                  className="pl-8 h-8 text-xs bg-background"
                  value={filtroCidade}
                  onChange={(e) => setFiltroCidade(e.target.value)}
                />
              </div>

              {/* Select de Match */}
              <div className="w-[125px]">
                <Select value={filtroMatch} onValueChange={setFiltroMatch}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Match %" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODOS">Qualquer Match</SelectItem>
                    <SelectItem value="MATCH_80">Match ≥ 80%</SelectItem>
                    <SelectItem value="MATCH_50">Match ≥ 50%</SelectItem>
                    <SelectItem value="MATCH_BAIXO">Match &lt; 50%</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Select de Subetapa (se houver) */}
              {subEtapasUnicas.length > 0 && (
                <div className="w-[140px]">
                  <Select value={filtroSubEtapa} onValueChange={setFiltroSubEtapa}>
                    <SelectTrigger className="h-8 text-xs bg-background">
                      <SelectValue placeholder="Subetapa" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TODOS">Todas Subetapas</SelectItem>
                      {subEtapasUnicas.map((sub, i) => (
                        <SelectItem key={i} value={String(sub.id || sub.nome || sub.titulo)}>
                          {sub.titulo || sub.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Botão de Limpar Filtros */}
              {isFiltroAtivo && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={limparFiltros}
                  className="h-8 text-xs text-muted-foreground hover:text-foreground gap-1 px-2.5"
                >
                  <X className="w-3.5 h-3.5" />
                  Limpar
                </Button>
              )}
            </div>
          </div>

          {/* Feedback de Filtros Ativos */}
          {isFiltroAtivo && (
            <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/40">
              <span>
                Exibindo <strong>{totalCandidatosFiltrados}</strong> de <strong>{countTotal}</strong> candidatos
              </span>
              {totalCandidatosFiltrados === 0 && (
                <span className="text-amber-600 font-medium">Nenhum candidato encontrado com os filtros selecionados.</span>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {!kanban.colunas?.length ? (
        <p className="text-sm text-muted-foreground">Nenhuma etapa encontrada para esta vaga.</p>
      ) : (
        <div className="border rounded-lg bg-white overflow-hidden flex-1 flex flex-col">
          <div className="overflow-x-auto overflow-y-auto flex-1">
            <div className="flex flex-nowrap gap-3 p-3">
              {kanban.colunas.map((coluna) => {
                const isDropEnabled = coluna.id !== null && coluna.id !== undefined
                const colunaKey = getColunaKey(coluna)
                const allCardsRaw = coluna.cards || []
                
                const allCards = allCardsRaw.filter(matchFilter)

                const itemsPerPage = columnPageSizes[colunaKey] || DEFAULT_ITEMS_PER_PAGE
                const totalPages = Math.max(1, Math.ceil(allCards.length / itemsPerPage))
                const currentPage = Math.min(columnPages[colunaKey] || 1, totalPages)
                const startIndex = (currentPage - 1) * itemsPerPage
                const visibleCards = allCards.slice(startIndex, startIndex + itemsPerPage)

                const isColumnAllChecked = allCards.length > 0 && allCards.every(c => selectedIds.includes(getCardMoveId(c)))
                const toggleSelectColumn = () => {
                  const cardIds = allCards.map(c => getCardMoveId(c))
                  if (isColumnAllChecked) {
                    setSelectedIds(prev => prev.filter(id => !cardIds.includes(id)))
                  } else {
                    setSelectedIds(prev => [...new Set([...prev, ...cardIds])])
                  }
                }

                return (
                  <div
                    key={colunaKey}
                    onDragOver={isDropEnabled ? onDragOver : undefined}
                    onDrop={isDropEnabled ? (e) => onDropCard(e, coluna, null) : undefined}
                    className={`min-w-[300px] max-w-[300px] flex-shrink-0 border rounded-lg bg-muted/20 flex flex-col shadow-sm transition-all ${isDropEnabled ? 'hover:border-primary/40' : 'opacity-70'
                      }`}
                    style={{ minHeight: COLUMN_MIN_HEIGHT }}
                  >
                    {/* Header da Coluna */}
                    <div className="p-4 border-b bg-background/80 rounded-t-lg flex-shrink-0 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center min-w-0 flex-1">
                          {allCards.length > 0 && (
                            <div
                              onClick={toggleSelectColumn}
                              className={`w-4 h-4 rounded border flex items-center justify-center mr-2 cursor-pointer flex-shrink-0 transition-colors ${isColumnAllChecked
                                ? 'bg-primary border-primary text-primary-foreground'
                                : 'border-muted-foreground/30 bg-background hover:border-primary/50'
                                }`}
                            >
                              {isColumnAllChecked && (
                                <svg className="w-2.5 h-2.5 stroke-current fill-none animate-in zoom-in-50 duration-150" viewBox="0 0 24 24" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              )}
                            </div>
                          )}
                          <p className="font-bold text-sm truncate text-primary">{coluna.titulo}</p>
                        </div>
                        <Badge variant={isFiltroAtivo && allCards.length !== allCardsRaw.length ? "default" : "secondary"} className="font-bold text-xs">
                          {allCards.length}
                          {isFiltroAtivo && allCards.length !== allCardsRaw.length ? ` / ${allCardsRaw.length}` : ''}
                        </Badge>
                      </div>

                      {coluna.sub_etapas?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {coluna.sub_etapas.map((sub, idx) => {
                            const subId = sub.id || sub.nome
                            const count = allCards.filter(c => String(c.sub_etapa_id) === String(subId)).length
                            return (
                              <Badge key={idx} variant="outline" className="text-[9px] px-1 h-4 bg-muted/30 border-transparent text-muted-foreground">
                                {sub.titulo || sub.nome}: {count}
                              </Badge>
                            )
                          })}
                        </div>
                      )}
                    </div>

                    {/* Área de Cards e Subetapas */}
                    <div className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar p-3">
                      {/* Subetapas como Grupos/Containers */}
                      {coluna.sub_etapas?.map((sub, sIdx) => {
                        const subId = sub.id || sub.nome
                        const allCardsNaSub = allCards.filter(c => String(c.sub_etapa_id) === String(subId))
                        const cardsNaSub = visibleCards.filter(c => String(c.sub_etapa_id) === String(subId))
                        const isActive = activeSubDrop === `${coluna.id}-${subId}`

                        return (
                          <div
                            key={`sub-group-${coluna.id}-${subId}`}
                            onDragOver={onDragOver}
                            onDragLeave={onDragLeave}
                            onDragEnter={() => setActiveSubDrop(`${coluna.id}-${subId}`)}
                            onDrop={(e) => onDropCard(e, coluna, sub)}
                            className={`rounded-lg border-2 border-dashed transition-all p-3 ${isActive
                              ? 'bg-primary/10 border-primary border-solid scale-[1.02] shadow-sm'
                              : 'bg-muted/10 border-muted-foreground/10 hover:border-muted-foreground/30'
                              }`}
                          >
                            <div className="flex items-center justify-between mb-3 px-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                                <div className={`w-2 h-2 rounded-full ${allCardsNaSub.length > 0 ? 'bg-primary' : 'bg-muted-foreground/30'}`} />
                                {sub.titulo || sub.nome}
                              </span>
                              <Badge variant="outline" className="text-[9px] h-4 px-1.5 opacity-70">
                                {allCardsNaSub.length}
                              </Badge>
                            </div>

                            <div className="space-y-3">
                              {cardsNaSub.length === 0 ? (
                                <div className="py-6 text-center text-[10px] text-muted-foreground/60 italic border border-dashed rounded bg-background/40">
                                  Arraste aqui
                                </div>
                              ) : (
                                cardsNaSub.map((card, idx) => renderCard(card, idx, coluna))
                              )}
                            </div>
                          </div>
                        )
                      })}

                      <div
                        onDragOver={onDragOver}
                        onDragLeave={onDragLeave}
                        onDragEnter={() => setActiveSubDrop(`${coluna.id}-none`)}
                        onDrop={(e) => onDropCard(e, coluna, null)}
                        className={`rounded-lg border-2 border-dashed transition-all p-3 ${activeSubDrop === `${coluna.id}-none`
                          ? 'bg-primary/5 border-primary/30 border-solid'
                          : 'border-transparent'
                          }`}
                      >
                        <div className="space-y-3">
                          {visibleCards.filter(c => !c.sub_etapa_id).map((card, idx) => renderCard(card, idx, coluna))}

                          {allCards.length === 0 && (
                            <div className="py-12 text-center">
                              <Users className="w-8 h-8 text-muted-foreground/20 mx-auto mb-2" />
                              <p className="text-xs text-muted-foreground/60">Nenhum candidato</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Rodapé com Paginação */}
                    <div className="p-3 border-t bg-background/80 rounded-b-lg flex-shrink-0 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-muted-foreground">Itens/página</span>
                        <select
                          value={itemsPerPage}
                          onChange={(event) => {
                            const nextSize = Number(event.target.value) || DEFAULT_ITEMS_PER_PAGE
                            setColumnPageSizes((prev) => ({ ...prev, [colunaKey]: nextSize }))
                            setColumnPages((prev) => ({ ...prev, [colunaKey]: 1 }))
                          }}
                          className="h-7 rounded border bg-background px-2 text-xs outline-none"
                        >
                          {PAGE_SIZE_OPTIONS.map((size) => (
                            <option key={size} value={size}>{size}</option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs flex-1"
                          onClick={() => setColumnPages((prev) => ({
                            ...prev,
                            [colunaKey]: Math.max(1, currentPage - 1),
                          }))}
                          disabled={currentPage <= 1}
                        >
                          Anterior
                        </Button>
                        <span className="text-[11px] font-medium text-muted-foreground">{currentPage}/{totalPages}</span>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs flex-1"
                          onClick={() => setColumnPages((prev) => ({
                            ...prev,
                            [colunaKey]: Math.min(totalPages, currentPage + 1),
                          }))}
                          disabled={currentPage >= totalPages}
                        >
                          Próximo
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Floating Selection Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-background/95 border border-primary/20 shadow-2xl rounded-full px-6 py-4 flex items-center gap-6 z-50 backdrop-blur-md animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="text-sm font-semibold text-foreground">
              <strong>{selectedIds.length}</strong> candidato(s) selecionado(s)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button size="xs" variant="ghost" onClick={() => setSelectedIds([])} className="h-8 text-muted-foreground hover:text-foreground">
              Limpar
            </Button>
            <Button size="sm" onClick={() => setIsNotificationModalOpen(true)} className="h-8 gap-1.5 shadow-sm bg-primary hover:bg-primary/90 text-primary-foreground font-medium">
              <MessageCircle className="w-4 h-4" />
              Notificar
            </Button>
          </div>
        </div>
      )}

      {/* Bulk Notification Dialog */}
      <Dialog open={isNotificationModalOpen} onOpenChange={setIsNotificationModalOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <MessageCircle className="w-5 h-5 text-emerald-500" />
              Notificação em Massa
            </DialogTitle>
            <DialogDescription>
              Disparar mensagem para {selectedIds.length} candidato(s) selecionado(s).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-4">
            {/* Canal de Envio */}
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Canal de Envio</label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={canalEnvio === 'whatsapp' ? 'default' : 'outline'}
                  onClick={() => setCanalEnvio('whatsapp')}
                  className={`flex-1 h-10 ${canalEnvio === 'whatsapp' ? 'bg-emerald-600 hover:bg-emerald-700' : ''}`}
                >
                  <MessageCircle className="w-4 h-4 mr-2" />
                  WhatsApp
                </Button>
                <Button
                  type="button"
                  variant={canalEnvio === 'email' ? 'default' : 'outline'}
                  onClick={() => setCanalEnvio('email')}
                  className="flex-1 h-10"
                >
                  <Mail className="w-4 h-4 mr-2" />
                  E-mail
                </Button>
              </div>
            </div>

            {/* Template Select */}
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Modelo de Mensagem</label>
              {loadingComboData ? (
                <div className="flex items-center gap-2 h-10 px-3 border rounded-md bg-muted/20 text-sm text-muted-foreground animate-pulse">
                  <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
                  Carregando modelos de mensagem...
                </div>
              ) : templates.length === 0 ? (
                <div className="rounded-lg border border-dashed p-4 text-center">
                  <p className="text-xs text-muted-foreground mb-2">Nenhum modelo de mensagem ativo cadastrado.</p>
                  <Button variant="outline" size="sm" onClick={() => navigate('/ats/modelos-mensagens/novo')} className="h-8">
                    Criar Modelo
                  </Button>
                </div>
              ) : (
                <select
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                >
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.nome}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Instance Select (somente WhatsApp) */}
            {canalEnvio === 'whatsapp' && (
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Instância WhatsApp Remetente</label>
                {loadingComboData ? (
                  <div className="flex items-center gap-2 h-10 px-3 border rounded-md bg-muted/20 text-sm text-muted-foreground animate-pulse">
                    <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
                    Carregando instâncias do WhatsApp...
                  </div>
                ) : instances.length === 0 ? (
                  <div className="rounded-lg border border-yellow-100 bg-yellow-50/50 p-4 text-center">
                    <div className="flex justify-center mb-1">
                      <AlertTriangle className="w-5 h-5 text-yellow-600" />
                    </div>
                    <p className="text-xs text-yellow-800 font-medium mb-2">Nenhuma instância do WhatsApp conectada.</p>
                    <Button variant="outline" size="sm" onClick={() => navigate('/ats/whatsapp')} className="h-8 border-yellow-200 hover:bg-yellow-50 text-yellow-800">
                      Conectar WhatsApp
                    </Button>
                  </div>
                ) : (
                  <select
                    value={selectedInstanceName}
                    onChange={(e) => setSelectedInstanceName(e.target.value)}
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                  >
                    {instances.map((inst) => (
                      <option key={inst.instance_name} value={inst.instance_name}>
                        {inst.instance_name} ({inst.numero_telefone || inst.numero || 'Sem número'})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {/* Info Warning */}
            <div className="rounded-lg bg-muted/40 p-4 text-xs text-muted-foreground leading-relaxed">
              <strong>Observação importante:</strong> {canalEnvio === 'whatsapp' ? 'Os envios serão enfileirados em segundo plano e disparados gradualmente com intervalos seguros para evitar o bloqueio ou spam do seu número no WhatsApp.' : 'Os e-mails serão disparados pelo servidor configurado (ex: Google Workspace). Dependendo da quantidade, isso pode levar alguns segundos.'}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setIsNotificationModalOpen(false)} disabled={sendingNotifications}>
              Cancelar
            </Button>
            <Button
              onClick={handleSendNotifications}
              disabled={sendingNotifications || loadingComboData || templates.length === 0 || (canalEnvio === 'whatsapp' && instances.length === 0)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
            >
              {sendingNotifications ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin shrink-0" />
                  Agendando envios...
                </>
              ) : (
                "Confirmar e Enfileirar"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isInfoComplementaresModalOpen} onOpenChange={setIsInfoComplementaresModalOpen}>
        <DialogContent className="w-[96vw] max-w-[95vw] lg:max-w-[90vw] h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquareText className="w-5 h-5 text-primary" />
              Informações Complementares - {infoComplementaresCard?.nome || infoComplementaresCard?.candidato_nome || 'Candidato'}
            </DialogTitle>
            <DialogDescription>
              Edite as anotações da entrevista e do parecer. Use a IA para redigir a síntese de forma profissional a partir das suas anotações brutas.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4 overflow-y-auto flex-1 px-1">
            {/* Coluna Esquerda: Inputs Manuais */}
            <div className="space-y-4">
              <div className="border-b pb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Entrada Manual do Recrutador</h4>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Anotações da Entrevista (Rascunho/Dados Brutos)</label>
                <Textarea
                  placeholder="Insira os comentários e observações brutas anotadas durante a entrevista com o candidato (ex: pontos fortes, comportamental, conhecimentos técnicos)..."
                  className="min-h-[160px] text-xs leading-relaxed"
                  value={anotacoesEntrevista}
                  onChange={(e) => setAnotacoesEntrevista(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Informações Complementares (Sindicância/Fatores Extras)</label>
                <Textarea
                  placeholder="Informações adicionais de sindicância judicial, referências de empregos passados, restrições ou observações que não fazem parte do histórico clínico/técnico principal..."
                  className="min-h-[100px] text-xs leading-relaxed"
                  value={infoComplementares}
                  onChange={(e) => setInfoComplementares(e.target.value)}
                />
              </div>
            </div>

            {/* Coluna Direita: Parecer Gerado por IA */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b pb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Parecer Técnico e Síntese (IA)</h4>
                <Button 
                  onClick={handleGerarParecerIAModal}
                  disabled={loadingIA}
                  size="sm"
                  className="h-7 text-[10px] font-bold bg-[#1D1347] hover:bg-[#25155A] text-white flex items-center gap-1.5 shadow-sm"
                >
                  {loadingIA ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Gerando com IA...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3" />
                      Gerar com IA
                    </>
                  )}
                </Button>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Síntese da Entrevista (Reescrita pela IA)</label>
                <Textarea
                  placeholder="Clique no botão 'Gerar com IA' para reescrever suas anotações brutas de forma polida e profissional..."
                  className="min-h-[160px] text-xs leading-relaxed bg-slate-50/50"
                  value={sinteseEntrevista}
                  onChange={(e) => setSinteseEntrevista(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Aderência ao Perfil da Vaga</label>
                <Textarea
                  placeholder="Pontos de aderência e pontos de atenção com base nos requisitos da vaga e qualificações do candidato..."
                  className="min-h-[100px] text-xs leading-relaxed bg-slate-50/50"
                  value={aderenciaPerfil}
                  onChange={(e) => setAderenciaPerfil(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Conclusão do Parecer (IA)</label>
                <Textarea
                  placeholder="Clique no botão 'Gerar com IA' para obter a conclusão crítica se o candidato é apto ou não para a vaga..."
                  className="min-h-[100px] text-xs leading-relaxed bg-slate-50/50"
                  value={conclusao}
                  onChange={(e) => setConclusao(e.target.value)}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="border-t pt-3">
            <Button variant="ghost" onClick={() => setIsInfoComplementaresModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSaveInfoComplementares} className="bg-[#1D1347] hover:bg-[#25155A] text-white font-semibold">
              Salvar Alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ImportarCandidatosModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        vagaId={id}
        onImportSuccess={() => loadKanban(true)}
      />

      {/* Botão Flutuante (FAB) do Copiloto IA */}
      <div
        style={{
          position: 'fixed',
          left: `${fabPosition.x}px`,
          top: `${fabPosition.y}px`,
          zIndex: 9999,
        }}
        onMouseDown={onFabMouseDown}
        className={`w-14 h-14 rounded-full bg-gradient-to-br from-[#1D1347] to-[#25155A] text-white flex items-center justify-center cursor-grab active:cursor-grabbing shadow-2xl transition-all duration-300 hover:scale-110 select-none ${
          isFabDragging ? 'scale-105 opacity-90' : ''
        }`}
        title="Copiloto Inteligente ATS - Especializado nesta Vaga"
      >
        <Brain className="w-7 h-7" />
        <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1D1347] opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-400"></span>
        </span>
      </div>

      {/* Modal Grande do Copiloto IA Scoped */}
      <CopilotoVagaModal 
        isOpen={isChatOpen} 
        onOpenChange={setIsChatOpen} 
        vagaId={id} 
        vagaTitulo={kanban?.vaga?.titulo} 
        empresaId={empresaSelecionada?.id} 
      />
    </div>
  )
}
