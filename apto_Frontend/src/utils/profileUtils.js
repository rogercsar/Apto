export const parseTesteComportamental = (val) => {
  if (!val) return { parte1: [], parte2: [] };
  if (typeof val === 'object' && val !== null) {
    return {
      parte1: Array.isArray(val.parte1) ? val.parte1 : [],
      parte2: Array.isArray(val.parte2) ? val.parte2 : []
    };
  }
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (parsed && typeof parsed === 'object') {
        return {
          parte1: Array.isArray(parsed.parte1) ? parsed.parte1 : [],
          parte2: Array.isArray(parsed.parte2) ? parsed.parte2 : []
        };
      }
    } catch (e) {
      console.error("Error parsing teste_comportamental:", e);
    }
  }
  return { parte1: [], parte2: [] };
};

export const calculateProfileStrength = (data) => {
  if (!data) return 0;
  
  const fields = [
    'nome', 'cpf', 'data_nascimento', 'estado_civil', 'nacionalidade',
    'email', 'telefone', 'linkedin', 'cidade', 'estado',
    'nivel_escolaridade', 'anos_experiencia', 'pretensao_salarial', 'modalidade_trabalho',
    'cnh', 'disponibilidade_inicio'
  ];
  
  const filled = fields.filter(f => data[f] && data[f] !== '').length;
  const hasExperiencias = (data.experiencias?.length || 0) > 0;
  const hasEscolaridade = (data.escolaridade?.length || 0) > 0;
  
  const pat = parseTesteComportamental(data.teste_comportamental);
  const patFilled = (pat?.parte1?.length || 0) >= 10 && (pat?.parte2?.length || 0) >= 10;
  
  let score = (filled / fields.length) * 70;
  if (hasExperiencias) score += 10;
  if (hasEscolaridade) score += 10;
  if (patFilled) score += 10;
  
  return Math.round(score);
};
