import { useState, useEffect } from 'react';
import api from '@/lib/api';

/**
 * Hook customizado para buscar dados públicos de vagas.
 */
export const usePublicVagas = () => {
  const [jobs, setJobs] = useState([]);
  const [recruiterProfile, setRecruiterProfile] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchVagas = async () => {
      try {
        setLoading(true);
        const data = await api.getVagasPublicas();
        
        const safeParse = (val) => {
          if (!val) return [];
          if (Array.isArray(val)) return val;
          if (typeof val !== 'string') return [];
          
          let cleanVal = val.trim();
          // Remove potential double quotes at start/end if it's a stringified JSON string
          if (cleanVal.startsWith('"') && cleanVal.endsWith('"')) {
            try {
              const unquoted = JSON.parse(cleanVal);
              if (typeof unquoted === 'string') cleanVal = unquoted.trim();
              else if (Array.isArray(unquoted)) return unquoted;
            } catch (e) {}
          }

          try {
            const parsed = JSON.parse(cleanVal);
            return Array.isArray(parsed) ? parsed : [parsed];
          } catch (e) {
            // Check if it looks like a manual list e.g. ["a", "b"]
            if (cleanVal.startsWith('[') && cleanVal.endsWith(']')) {
               try {
                 // Replace single quotes with double quotes for valid JSON
                 const fixed = cleanVal.replace(/'/g, '"');
                 const parsed = JSON.parse(fixed);
                 return Array.isArray(parsed) ? parsed : [parsed];
               } catch (innerE) {}
            }
            return cleanVal.split('\n').filter(i => i.trim() !== '');
          }
        };

        const generateSlug = (item) => {
          if (item.slug) return item.slug;
          const cleanText = (str) =>
            (str || '')
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase()
              .replace(/[^\w\s-]/g, '')
              .trim()
              .replace(/[-\s]+/g, '-');
          const t = cleanText(item.titulo || item.title || 'vaga');
          const c = cleanText(item.cidade || '');
          const e = cleanText(item.estado || '');
          return [t, c, e, item.id].filter(Boolean).join('-');
        };

        // Mapear dados da API para o formato esperado pelo frontend se necessário
        const mappedJobs = data.vagas.map(v => ({
          id: v.id,
          slug: generateSlug(v),
          title: v.titulo,
          description: v.descricao,
          responsibilities: v.responsabilidades,
          requirements: v.requisitos,
          languages: safeParse(v.idiomas),
          softSkills: safeParse(v.soft_skills),
          tags: v.tags,
          benefits: safeParse(v.beneficios),
          salaryMin: v.salario_minimo,
          salaryMax: v.salario_maximo,
          area: v.area_atuacao,
          location: `${v.cidade || ''} - ${v.estado || ''}`.replace(/ - $/, '') || 'Não informada',
          cidade: v.cidade || '',
          estado: v.estado || '',
          mode: v.regime_trabalho,
          type: v.tipo_contrato,
          status: v.status || 'open',
          createdAt: v.data_publicacao,
          education: v.nivel_escolaridade,
          experience: v.anos_experiencia,
          jornada: v.jornada_trabalho,
          etapas: v.etapas_processo || [],
          company: v.empresa_confidencial ? 'Empresa Confidencial' : (v.razao_social || v.razao_social || v.empresa_filial_nome || v.empresa_nome || 'Empresa'),
          razao_social: v.empresa_confidencial ? '' : (v.empresa_razao_social || v.razao_social || ''),
          logo: v.empresa_confidencial ? '' : (v.logo_vaga_url || v.empresa_logo_url || ''),
          confidential: v.empresa_confidencial,
          codigo: v.codigo,
        }));

        setJobs(mappedJobs);
        setRecruiterProfile({
          company: data.empresa?.razao_social ,//|| data.empresa?.nome_fantasia || data.empresa?.nome || 'Empresa',
          cultureDescription: data.empresa?.descricao || data.empresa?.carreiras_descricao || '',
          avatar: data.empresa?.logo_url || data.empresa?.logo || '',
        });
      } catch (error) {
        console.error('Erro ao buscar vagas públicas:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchVagas();
  }, []);

  return { jobs, recruiterProfile, loading };
};
