import { jsPDF } from 'jspdf';
import { calculateAge as calcAgeSafe } from '@/utils/dateUtils';

/**
 * Gera o PDF do Parecer do Candidato
 * @param {Object} candidate - Dados completos do candidato
 * @param {Object} vacancy - Dados completos da vaga
 * @param {String|Object} logoData - Base64 ou URL da logo da empresa
 * @param {Object} empresaSelecionada - Dados da empresa selecionada
 */
export const generateParecerPDF = (candidate, vacancy, logoData = null, empresaSelecionada = null) => {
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
      const format = logoData.includes('image/jpeg') || logoData.includes('image/jpg') ? 'JPEG' : 'PNG';

      const logoWidth = 60;
      const logoHeight = 60;
      doc.addImage(logoData, format, (pageWidth / 2) - (logoWidth / 2), 10, logoWidth, logoHeight);
      currentY = 10 + logoHeight + 15;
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
    doc.setTextColor(92, 115, 98); // Cor principal #483434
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
    doc.setTextColor(0, 0, 0);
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

