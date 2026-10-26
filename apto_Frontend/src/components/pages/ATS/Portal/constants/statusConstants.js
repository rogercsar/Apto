export const STATUS_LABELS = {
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
  ENCERRADA: 'Vaga Encerrada',
}

export const STATUS_COLORS = {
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
  CONTRATADO: 'bg-[#1D1347]/10 text-[#1D1347]',
  CANCELADO: 'bg-gray-100 text-gray-800',
  EM_ANALISE: 'bg-yellow-100 text-yellow-800',
  ADMISSAO: 'bg-green-100 text-green-800',
  ENCERRADA: 'bg-slate-200 text-slate-600',
}

export function filterCandidaturas(candidaturas, filtro) {
  const isVagaClosed = (c) => {
    const vs = String(c?.vaga_status || c?.vaga?.status || '').trim().toUpperCase()
    return ['ENCERRADA', 'FECHADA', 'FINALIZADA', 'CANCELADA', 'CONCLUIDA'].includes(vs)
  }

  switch (filtro) {
    case 'ativas':
      return candidaturas.filter(c => !isVagaClosed(c) && !['REPROVADO', 'CANCELADO'].includes(c.status))
    case 'em-progresso':
      // Se a vaga fechou, não está mais em progresso.
      return candidaturas.filter(c => !isVagaClosed(c) && !['APROVADO', 'PROPOSTA', 'CONTRATADO', 'REPROVADO', 'CANCELADO'].includes(c.status))
    case 'concluidas':
      // Candidaturas que chegaram ao fim (aprovadas, reprovadas ou vaga encerrada)
      return candidaturas.filter(c => 
        ['APROVADO', 'PROPOSTA', 'CONTRATADO', 'REPROVADO', 'CANCELADO'].includes(c.status) || 
        isVagaClosed(c)
      )
    default:
      return candidaturas
  }
}
