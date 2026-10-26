/**
 * Utilitários para formatação e manipulação de datas sem perda por fuso horário (timezone shift).
 * Evita o bug onde 'YYYY-MM-DD' é interpretado como UTC 00:00:00 e ao ser convertido
 * para o fuso local do Brasil (UTC-3 ou UTC-4) subtrai horas e volta 1 dia para trás.
 */

/**
 * Converte qualquer string de data ('YYYY-MM-DD', 'YYYY-MM-DDTHH:mm:ss', etc.)
 * para o formato brasileiro 'DD/MM/AAAA' SEM conversão de fuso horário.
 * 
 * @param {string|Date} dateValue
 * @param {string} fallback
 * @returns {string}
 */
export function formatarDataBR(dateValue, fallback = '-') {
  if (!dateValue) return fallback;

  // Se já for uma string contendo barra DD/MM/AAAA
  if (typeof dateValue === 'string' && dateValue.includes('/') && !dateValue.includes('T')) {
    const parts = dateValue.split('/');
    if (parts.length === 3 && parts[2].length === 4) {
      return dateValue;
    }
  }

  // Se for string no formato ISO ou com hífen YYYY-MM-DD...
  if (typeof dateValue === 'string') {
    const clean = dateValue.split('T')[0].split(' ')[0].trim();
    const parts = clean.split('-');
    if (parts.length === 3) {
      const [ano, mes, dia] = parts;
      if (ano && mes && dia && ano.length === 4) {
        return `${dia.padStart(2, '0')}/${mes.padStart(2, '0')}/${ano}`;
      }
    }
  }

  // Se for objeto Date
  if (dateValue instanceof Date && !isNaN(dateValue.getTime())) {
    const dia = String(dateValue.getDate()).padStart(2, '0');
    const mes = String(dateValue.getMonth() + 1).padStart(2, '0');
    const ano = dateValue.getFullYear();
    return `${dia}/${mes}/${ano}`;
  }

  return fallback;
}

/**
 * Normaliza qualquer valor para o formato aceito por <input type="date">: 'YYYY-MM-DD'.
 * 
 * @param {string|Date} value
 * @returns {string}
 */
export function toDateInputValue(value) {
  if (!value) return '';

  if (typeof value === 'string') {
    const trimmed = value.trim();
    // Se estiver em formato DD/MM/AAAA
    if (trimmed.includes('/') && !trimmed.includes('-')) {
      const parts = trimmed.split('/');
      if (parts.length === 3) {
        const [dia, mes, ano] = parts;
        return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
      }
    }
    // Se for ISO ou contiver T ou espaço
    const datePart = trimmed.split('T')[0].split(' ')[0];
    const parts = datePart.split('-');
    if (parts.length === 3 && parts[0].length === 4) {
      return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
    }
  }

  if (value instanceof Date && !isNaN(value.getTime())) {
    const ano = value.getFullYear();
    const mes = String(value.getMonth() + 1).padStart(2, '0');
    const dia = String(value.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }

  return '';
}

/**
 * Calcula a idade de forma exata a partir da data de nascimento, sem efeitos colaterais de timezone.
 * Aceita tanto 'YYYY-MM-DD' quanto 'DD/MM/AAAA'.
 * 
 * @param {string|Date} birthDate
 * @returns {number}
 */
export function calculateAge(birthDate) {
  if (!birthDate) return 0;

  let ano, mes, dia;

  if (typeof birthDate === 'string') {
    const clean = birthDate.split('T')[0].split(' ')[0].trim();
    if (clean.includes('/')) {
      const parts = clean.split('/').map(Number);
      if (parts.length === 3) {
        dia = parts[0];
        mes = parts[1];
        ano = parts[2];
      }
    } else if (clean.includes('-')) {
      const parts = clean.split('-').map(Number);
      if (parts.length === 3) {
        ano = parts[0];
        mes = parts[1];
        dia = parts[2];
      }
    }
  } else if (birthDate instanceof Date && !isNaN(birthDate.getTime())) {
    ano = birthDate.getFullYear();
    mes = birthDate.getMonth() + 1;
    dia = birthDate.getDate();
  }

  if (!ano || !mes || !dia) return 0;

  const today = new Date();
  let age = today.getFullYear() - ano;
  const m = (today.getMonth() + 1) - mes;
  if (m < 0 || (m === 0 && today.getDate() < dia)) {
    age--;
  }

  return Math.max(0, age);
}

/**
 * Converte data para 'YYYY-MM-DD' para envio seguro em payloads de API.
 * 
 * @param {string} dateStr
 * @returns {string}
 */
export function parseDateToISO(dateStr) {
  return toDateInputValue(dateStr);
}
