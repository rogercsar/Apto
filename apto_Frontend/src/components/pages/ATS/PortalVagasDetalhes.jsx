import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { usePublicVagas } from '@/hooks/usePublicVagas';
import api from '@/lib/api';
import {
    ArrowLeft, ArrowRight, Building2, MapPin, Globe, Linkedin, Instagram, Plus,
    Briefcase, Clock, Calendar, CheckCircle2, ChevronRight, Loader2, Info, Star, Users, Eye,
    DollarSign, Share2, Heart, Award, ShieldCheck, Zap, Layers, GraduationCap, Globe2, Check, UserCircle
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import logoSkillset from '@/assets/_ 8@300x.png';
import { getAnyAccessToken, getCandidatoAccessToken } from '@/lib/tokenStorage';
import GoogleTranslate from '@/components/GoogleTranslate';

// Consistent Navbar
const Navbar = ({ job }) => {
    const navigate = useNavigate();
    const [isLogged, setIsLogged] = useState(false);

    useEffect(() => {
        const token = getAnyAccessToken();
        if (token) {
            setIsLogged(true);
        }
    }, []);

    const handleLoginRedirect = () => {
        if (job) {
            sessionStorage.setItem('vaga_selecionada', JSON.stringify(job));
        }
        navigate('/portal-candidato/login');
    };

    const handleRegistroRedirect = () => {
        if (job) {
            sessionStorage.setItem('vaga_selecionada', JSON.stringify(job));
        }
        navigate('/portal-candidato/registro');
    };

    return (
        <nav className="bg-[#483434] border-b border-[#483434] sticky top-0 z-50 h-16 md:h-20 flex items-center">
            <div className="max-w-7xl w-full mx-auto px-4 flex justify-between items-center">
                <div className="flex items-center gap-8">
                    <Link to="/" className="flex items-center gap-2">
                        <div className="h-10 md:h-11 w-[165px] md:w-[190px] overflow-hidden flex items-center">
                            <img
                                src="/logo-white.png"
                                alt="Apto"
                                className="w-full h-full object-contain object-left"
                            />
                        </div>
                    </Link>

                    <ul className="hidden md:flex items-center gap-6 font-semibold text-white/85">
                        <li><Link to="/vagas" className="text-white border-b border-white/40 pb-0.5 hover:text-[#FFF3E4] transition">Todas as Vagas</Link></li>
                        <li><Link to="/para-empresas" className="hover:text-[#FFF3E4] transition">Para Empresas</Link></li>
                        <li><a href="#" className="hover:text-[#FFF3E4] transition">Blog</a></li>
                    </ul>
                </div>

                <div className="flex items-center gap-3">
                    <GoogleTranslate />
                    {isLogged ? (
                        <Button
                            onClick={() => navigate('/portal-candidato')}
                            className="bg-white text-[#483434] hover:bg-white/90 font-bold px-6 rounded-xl animate-in fade-in zoom-in duration-300 flex items-center gap-2"
                        >
                            <UserCircle className="w-5 h-5" />
                            Acessar Perfil
                        </Button>
                    ) : (
                        <>
                            <Button variant="ghost" onClick={handleLoginRedirect} className="font-bold text-white hover:bg-white/10 hover:text-white">Entrar</Button>
                            <Button onClick={handleRegistroRedirect} className="bg-[#EED6C4] hover:bg-[#dfc5b2] text-[#483434] font-bold px-6 rounded-xl shadow-sm">Cadastre-se</Button>
                        </>
                    )}
                </div>
            </div>
        </nav>
    );
};

const PortalVagasDetalhes = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { jobs, recruiterProfile, loading } = usePublicVagas();
    const location = useLocation();

    const [job, setJob] = useState(null);
    const [isAuth, setIsAuth] = useState(false);
    const [isApplying, setIsApplying] = useState(false);
    const [applyError, setApplyError] = useState(null);
    const [applyErrorData, setApplyErrorData] = useState(null);
    const [isFetchingJob, setIsFetchingJob] = useState(false);
    const [hasApplied, setHasApplied] = useState(false);

    const getCandidatoToken = () => getCandidatoAccessToken();

    const redirectToLogin = () => {
        if (job) {
            sessionStorage.setItem('vaga_selecionada', JSON.stringify(job));
        }
        navigate('/portal-candidato/login');
    };

    useEffect(() => {
        const fetchJobDetail = async () => {
            try {
                setIsFetchingJob(true);
                const data = await api.getVagaPublica(id);

                const v = data.vaga;
                const safeParse = (val) => {
                    if (!val) return [];
                    if (Array.isArray(val)) return val;
                    try { return JSON.parse(val); } catch (e) { return []; }
                };

                setJob({
                    id: v.id,
                    empresa_id: v.empresa_id,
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
                    mode: v.regime_trabalho,
                    type: v.tipo_contrato,
                    education: v.nivel_escolaridade,
                    experience: v.anos_experiencia,
                    jornada: v.jornada_trabalho,
                    etapas: v.etapas_processo || [],
                    createdAt: v.data_publicacao,
                    status: v.status || 'open',
                    codigo: v.codigo,
                    company: v.empresa_confidencial ? 'Empresa Confidencial' : (v.empresa_filial_nome || v.empresa_nome || 'Empresa'),
                    razao_social: v.empresa_confidencial ? '' : (v.empresa_razao_social || v.empresa_filial_razao_social || v.razao_social || v.empresa_filial_nome || v.empresa_nome || ''),
                    logo: v.empresa_confidencial ? '' : (v.logo_vaga_url || v.empresa_logo_url || ''),
                    companyDescription: v.empresa_descricao || v.empresa_descricao_curta || v.empresa_descricao_long || '',
                    confidential: !!v.empresa_confidencial,
                });
            } catch (err) {
                console.error('Erro ao buscar detalhe da vaga:', err);
            } finally {
                setIsFetchingJob(false);
            }
        };

        if (id) {
            fetchJobDetail();
        }

        const token = getCandidatoToken();
        if (token) {
            setIsAuth(true);
        }
    }, [id]);

    const isClosed = ['ENCERRADA', 'FECHADA', 'FINALIZADA', 'CANCELADA', 'CONCLUIDA', 'PAUSADA'].includes(String(job?.status || '').toUpperCase());

    // SEO: Dynamic title, meta description, Open Graph, canonical URL
    useEffect(() => {
        if (!job) {
            document.title = 'Vaga de Emprego | Apto';
            return;
        }

        const cleanTitle = (job.title || 'Vaga de Emprego').replace(/\[.*?\]/g, '').trim();
        const localidade = job.location || 'Cuiabá - MT';
        document.title = `${cleanTitle} em ${localidade} | Apto`;

        const setMeta = (name, content) => {
            let el = document.querySelector(`meta[name="${name}"]`);
            if (!el) { el = document.createElement('meta'); el.name = name; document.head.appendChild(el); }
            el.content = content;
        };
        const setMetaOG = (property, content) => {
            let el = document.querySelector(`meta[property="${property}"]`);
            if (!el) { el = document.createElement('meta'); el.setAttribute('property', property); document.head.appendChild(el); }
            el.content = content;
        };

        const descricaoLimpa = (job.description || '').replace(/<[^>]*>?/gm, '').replace(/\n/g, ' ').slice(0, 160).trim();
        const metaDesc = `Vaga para ${cleanTitle} em ${localidade}. ${job.company ? `Empresa: ${job.company}. ` : ''}${descricaoLimpa}`;
        
        setMeta('description', metaDesc);
        // Se a vaga estiver fechada, não indexa a vaga mas permite seguir links de vagas abertas
        setMeta('robots', isClosed ? 'noindex, follow' : 'index, follow');
        setMeta('geo.region', 'BR-MT');
        setMeta('geo.placename', localidade.split(' - ')[0] || 'Cuiabá');

        setMetaOG('og:title', `${cleanTitle} em ${localidade} | Apto`);
        setMetaOG('og:description', metaDesc);
        setMetaOG('og:type', 'article');
        setMetaOG('og:url', window.location.href);
        setMetaOG('og:site_name', 'Apto');
        if (job.logo) setMetaOG('og:image', job.logo);

        // Canonical com Slug
        let canonical = document.querySelector('link[rel="canonical"]');
        if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical); }
        canonical.href = `${window.location.origin}/vagas/${job.slug || id}`;

        return () => {
            document.title = 'Apto';
        };
    }, [job, id, isClosed]);

    // SEO: JSON-LD JobPosting structured data (Google for Jobs) & BreadcrumbList
    useEffect(() => {
        document.querySelectorAll('script[data-seo-vaga]').forEach(el => el.remove());
        if (!job) return;

        const origin = window.location.origin;
        const cleanTitle = (job.title || 'Vaga de Emprego').replace(/\[.*?\]/g, '').trim();

        // Breadcrumb Schema
        const breadcrumbSchema = {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                {
                    '@type': 'ListItem',
                    position: 1,
                    name: 'Apto',
                    item: window.location.origin
                },
                {
                    '@type': 'ListItem',
                    position: 2,
                    name: 'Vagas de Emprego',
                    item: `${origin}/vagas`
                },
                {
                    '@type': 'ListItem',
                    position: 3,
                    name: cleanTitle,
                    item: `${origin}/vagas/${job.slug || id}`
                }
            ]
        };

        const injectLD = (schema, key) => {
            const script = document.createElement('script');
            script.type = 'application/ld+json';
            script.setAttribute('data-seo-vaga', key);
            script.textContent = JSON.stringify(schema);
            document.head.appendChild(script);
        };

        injectLD(breadcrumbSchema, 'breadcrumb');

        // Se a vaga estiver fechada, NÃO injeta o schema JobPosting ativo no Google for Jobs
        if (isClosed) return;

        const formatSalaryLD = (val) => val ? Number(val) : undefined;
        const postDate = job.createdAt ? new Date(job.createdAt) : new Date();
        const postDateISO = postDate.toISOString().split('T')[0];

        // Google for Jobs exige validThrough para evitar vagas fantasmas
        const validThroughDate = new Date(postDate.getTime() + 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

        // Descrição estruturada em HTML para o Google for Jobs exibir rich content
        const buildHtmlDescription = () => {
            let html = `<p>${(job.description || '').replace(/\n/g, '<br/>')}</p>`;
            if (job.responsibilities) {
                html += `<h3>Responsabilidades e Atribuições:</h3><p>${job.responsibilities.replace(/\n/g, '<br/>')}</p>`;
            }
            if (job.requirements) {
                html += `<h3>Requisitos e Qualificações:</h3><p>${job.requirements.replace(/\n/g, '<br/>')}</p>`;
            }
            if (job.benefits) {
                const benText = Array.isArray(job.benefits) ? job.benefits.join(', ') : job.benefits;
                html += `<h3>Benefícios:</h3><p>${benText.replace(/\n/g, '<br/>')}</p>`;
            }
            return html;
        };

        const city = (job.location || 'Cuiabá - MT').split(' - ')[0]?.trim() || 'Cuiabá';
        const state = (job.location || 'Cuiabá - MT').split(' - ')[1]?.trim() || 'MT';
        const isRemote = job.mode && (job.mode.toLowerCase().includes('remot') || job.mode.toLowerCase().includes('home'));

        const jobPostingSchema = {
            '@context': 'https://schema.org',
            '@type': 'JobPosting',
            title: cleanTitle,
            description: buildHtmlDescription(),
            identifier: {
                '@type': 'PropertyValue',
                name: job.company || 'Apto',
                value: job.codigo || String(job.id)
            },
            datePosted: postDateISO,
            validThrough: validThroughDate,
            employmentType: (() => {
                const t = (job.type || '').toUpperCase();
                if (t.includes('CLT')) return 'FULL_TIME';
                if (t.includes('PJ') || t.includes('PESSOA JUR')) return 'CONTRACTOR';
                if (t.includes('ESTAG') || t.includes('ESTAGIO')) return 'INTERN';
                if (t.includes('TEMP')) return 'TEMPORARY';
                if (t.includes('PART') || t.includes('MEIO')) return 'PART_TIME';
                return 'FULL_TIME';
            })(),
            hiringOrganization: {
                '@type': 'Organization',
                name: job.confidential ? 'Empresa Confidencial' : (job.company || 'Apto'),
                sameAs: window.location.origin,
                ...(job.logo ? { logo: job.logo } : {})
            },
            jobLocation: {
                '@type': 'Place',
                address: {
                    '@type': 'PostalAddress',
                    addressLocality: city,
                    addressRegion: state,
                    addressCountry: 'BR'
                }
            },
            ...(isRemote ? {
                jobLocationType: 'TELECOMMUTE',
                applicantLocationRequirements: {
                    '@type': 'Country',
                    name: 'BR'
                }
            } : {}),
            ...(job.salaryMin || job.salaryMax ? {
                baseSalary: {
                    '@type': 'MonetaryAmount',
                    currency: 'BRL',
                    value: {
                        '@type': 'QuantitativeValue',
                        ...(formatSalaryLD(job.salaryMin) ? { minValue: formatSalaryLD(job.salaryMin) } : {}),
                        ...(formatSalaryLD(job.salaryMax) ? { maxValue: formatSalaryLD(job.salaryMax) } : {}),
                        unitText: 'MONTH'
                    }
                }
            } : {}),
            ...(job.education ? { educationRequirements: { '@type': 'EducationalOccupationalCredential', credentialCategory: job.education } } : {}),
            ...(job.experience ? { experienceRequirements: `${job.experience} meses de experiência` } : {}),
            ...(job.area ? { occupationalCategory: job.area } : {}),
            applicationContact: {
                '@type': 'ContactPoint',
                url: `${origin}/vagas/${id}`
            },
            directApply: true
        };

        injectLD(jobPostingSchema, 'jobposting');

        return () => {
            document.querySelectorAll('script[data-seo-vaga]').forEach(el => el.remove());
        };
    }, [job, id, isClosed]);

    useEffect(() => {
        if (isAuth && job && !hasApplied) {
            // Auto-apply if redirected back with apply=true
            const params = new URLSearchParams(location.search);
            if (params.get('apply') === 'true') {
                setHasApplied(true);
                // Clear the param from URL to avoid repeated triggers
                navigate(location.pathname, { replace: true });
                handleCandidatar();
            }
        }
    }, [location.search, job, isAuth, hasApplied]);

    const handleCandidatar = async () => {
        if (!job) return;

        const token = getCandidatoToken();
        if (!token) {
            redirectToLogin();
            return;
        }

        try {
            setIsApplying(true);
            setApplyError(null);
            setApplyErrorData(null);
            await api.candidatarVagaAutenticado(job.id, job.empresa_id || 1);
            // Redireciona para a tela de detalhes da candidatura com sucesso
            navigate(`/portal-candidato/candidaturas/${job.id}`);
        } catch (err) {
            console.error('Erro ao candidatar:', err);

            const status = err?.status;
            const mensagem = String(err?.message || '').toLowerCase();
            if (status === 401 || status === 403 || mensagem.includes('autenticação de candidato requerida') || mensagem.includes('acesso negado')) {
                setIsAuth(false);
                redirectToLogin();
                return;
            }

            if (status === 409 || mensagem.includes('você já se inscreveu') || mensagem.includes('já se candidatou')) {
                navigate(`/portal-candidato/candidaturas/${job.id}`);
                return;
            }

            if (status === 400 && (mensagem.includes('perfil incompleto') || err?.data?.status === 'dados_incompletos')) {
                // Salva a vaga e redireciona direto para completar o perfil no wizard
                sessionStorage.setItem('vaga_selecionada', JSON.stringify(job));
                navigate('/portal-candidato/curriculo');
                return;
            }

            setApplyError(err?.message || 'Erro ao realizar candidatura.');
            setApplyErrorData(err?.data || null);
        } finally {
            setIsApplying(false);
        }
    };

    const formatSalary = (min, max) => {
        if (!min && !max) return 'A combinar';
        const numMin = Number(min);
        const numMax = Number(max);

        const fmt = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

        if (numMin && numMax) return `${fmt(numMin)} - ${fmt(numMax)}`;
        if (numMin) return `A partir de ${fmt(numMin)}`;
        if (numMax) return `Até ${fmt(numMax)}`;
        return 'A combinar';
    };

    // Find job logic moved up

    if (loading || isFetchingJob) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
                <div className="flex flex-col items-center gap-6 animate-pulse">
                    <div className="w-16 h-16 bg-[#483434]/10 rounded-3xl flex items-center justify-center">
                        <Loader2 className="w-8 h-8 text-[#483434] animate-spin" />
                    </div>
                    <div className="text-center space-y-2">
                        <p className="text-[#483434] font-black uppercase tracking-[0.3em] text-[10px]">Apto Analytics</p>
                        <p className="text-slate-400 font-bold text-sm">Carregando detalhes exclusivos da vaga...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (!job) {
        const outrasVagas = (jobs || []).slice(0, 4);

        return (
            <div className="min-h-screen flex flex-col bg-slate-50 font-sans">
                <Navbar job={null} />
                <div className="max-w-5xl mx-auto px-4 py-16 flex-1 w-full">
                    <div className="text-center max-w-xl mx-auto p-8 md:p-12 bg-white rounded-3xl shadow-xl border border-slate-100 mb-12">
                        <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
                            <Info size={32} />
                        </div>
                        <h1 className="text-2xl md:text-3xl font-black text-slate-800 mb-3">Esta vaga foi preenchida ou expirou</h1>
                        <p className="text-slate-500 mb-6 font-medium text-base">
                            O processo seletivo para esta vaga foi finalizado. Não se preocupe, confira outras oportunidades abertas na <strong>Apto</strong> abaixo!
                        </p>
                        <Button
                            onClick={() => navigate('/vagas')}
                            className="bg-[#483434] hover:bg-[#3A2828] text-white font-bold h-12 px-8 rounded-xl shadow-md transition-all"
                        >
                            Ver todas as vagas abertas
                        </Button>
                    </div>

                    {outrasVagas.length > 0 && (
                        <div>
                            <h2 className="text-xl font-black text-slate-800 mb-6 flex items-center gap-2">
                                <Briefcase className="text-[#483434]" size={22} />
                                Oportunidades disponíveis para você
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {outrasVagas.map((v) => (
                                    <Link
                                        key={v.id}
                                        to={`/vagas/${v.id}`}
                                        className="bg-white p-6 rounded-2xl border border-slate-200 hover:border-[#483434]/40 hover:shadow-lg transition-all group flex flex-col justify-between"
                                    >
                                        <div>
                                            <span className="text-xs font-bold text-[#483434] uppercase tracking-wider">{v.area || 'Geral'}</span>
                                            <h3 className="font-bold text-lg text-slate-800 mt-1 group-hover:text-[#483434] transition-colors">{v.title}</h3>
                                            <p className="text-slate-500 text-sm mt-1">{v.company || 'Apto'} • {v.location || 'Cuiabá - MT'}</p>
                                        </div>
                                        <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-100 text-sm font-bold text-[#483434]">
                                            <span>Conferir vaga</span>
                                            <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    const JobInfoCard = ({ icon: Icon, title, content, prose = false }) => (
        <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all overflow-hidden">
            <div className="p-8">
                <h3 className="text-lg font-black text-slate-800 mb-6 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#483434]/10 flex items-center justify-center text-[#483434]">
                        <Icon size={20} />
                    </div>
                    {title}
                </h3>
                {prose ? (
                    <div className="prose prose-slate max-w-none text-slate-600 leading-relaxed whitespace-pre-line text-base font-medium">
                        {content}
                    </div>
                ) : (
                    <p className="text-slate-600 leading-relaxed whitespace-pre-line text-base font-medium">{content}</p>
                )}
            </div>
        </Card>
    );

    const vagasSemelhantes = (jobs || []).filter(j => String(j.id) !== String(job.id)).slice(0, 4);

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col font-sans" itemScope itemType="https://schema.org/JobPosting">
            <Navbar job={job} />

            {/* Banner se a vaga estiver encerrada */}
            {isClosed && (
                <div className="bg-amber-500 text-white py-3 px-4 text-center font-bold text-sm shadow-md">
                    ⚠️ Atenção: Esta vaga foi preenchida ou encerrada. Veja abaixo os detalhes arquivados e confira outras vagas ativas no final da página.
                </div>
            )}

            {/* Premium Header / Hero Area */}
            <div className="bg-gradient-to-br from-[#483434] via-[#3A2828] to-[#483434] text-white relative overflow-hidden pt-12 pb-20 md:pt-20 md:pb-32">
                <div className="absolute top-0 right-0 w-96 h-96 bg-[#483434]/20 rounded-full blur-3xl -mr-32 -mt-32 pointer-events-none opacity-50"></div>

                <div className="max-w-7xl mx-auto px-4 relative z-10">
                    <div className="flex flex-col md:flex-row items-center md:items-end justify-between gap-8">
                        <div className="flex flex-col md:flex-row items-center md:items-start gap-6 md:gap-10 text-center md:text-left">
                            <div className="space-y-4">
                                <div className="flex flex-wrap justify-center md:justify-start gap-2">
                                    <Badge className="bg-[#483434]/20 text-[#86efac] border-none font-black px-3 py-1 uppercase tracking-wider text-[10px] backdrop-blur-md">{job.area}</Badge>
                                    {job.mode && <Badge variant="outline" className="border-white/20 text-white/70 font-bold px-3 py-1 uppercase tracking-wider text-[10px]">{job.mode}</Badge>}
                                </div>

                                <h1 className="text-3xl md:text-6xl font-black text-white leading-tight tracking-tight">
                                    {job.title}
                                </h1>
                                {job.codigo && (
                                    <p className="text-lg md:text-xl font-black text-[#EED6C4] uppercase tracking-wider">
                                        Código: {job.codigo}
                                    </p>
                                )}

                                <div className="flex flex-wrap justify-center md:justify-start items-center gap-x-6 gap-y-3 text-white/80 font-medium text-sm">
                                    <span className="flex items-center gap-2">
                                        <Building2 size={16} className="text-[#EED6C4]" />
                                        {job.razao_social || job.company || recruiterProfile?.company || 'Empresa Confidencial'}
                                    </span>
                                    <span className="flex items-center gap-2">
                                        <MapPin size={16} className="text-[#EED6C4]" />
                                        {job.location}
                                    </span>
                                    <span className="flex items-center gap-2">
                                        <Calendar size={16} className="text-[#EED6C4]" />
                                        {job.createdAt ? new Date(job.createdAt).toLocaleDateString('pt-BR') : '-'}
                                    </span>
                                    <span className="flex items-center gap-2 font-bold text-[#86efac]">
                                        <DollarSign size={16} className="text-[#86efac]" />
                                        {formatSalary(job.salaryMin, job.salaryMax)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col items-center md:items-end gap-3 shrink-0 w-full md:w-auto">
                            <div className="flex shrink-0 gap-3">
                                {['ENCERRADA', 'FECHADA', 'FINALIZADA', 'CANCELADA', 'CONCLUIDA'].includes(String(job.status || '').toUpperCase()) ? (
                                    <Button
                                        disabled={true}
                                        className="h-14 px-8 bg-slate-200/50 text-slate-400 font-black rounded-2xl border-2 border-slate-300 shadow-none cursor-not-allowed flex items-center gap-3 text-lg"
                                    >
                                        Vaga Encerrada
                                    </Button>
                                ) : (
                                    <Button
                                        onClick={async () => {
                                            if (!getCandidatoToken()) {
                                                setIsAuth(false);
                                                redirectToLogin();
                                                return;
                                            }
                                            setIsAuth(true);
                                            handleCandidatar();
                                        }}
                                        disabled={isApplying}
                                        className="h-14 px-8 bg-[#483434] hover:bg-[#3A2828] text-white font-black rounded-2xl shadow-xl shadow-[#483434]/20 hover:shadow-[#483434]/40 hover:-translate-y-1 transition-all flex items-center gap-3 text-lg"
                                    >
                                        {isApplying ? <Loader2 className="animate-spin" size={24} /> : (
                                            <>
                                                {isAuth ? 'Enviar Candidatura' : 'Entrar p/ Candidatar'}
                                                <ArrowRight size={20} />
                                            </>
                                        )}
                                    </Button>
                                )}
                            </div>
                            {applyError && (
                                <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-xs font-bold flex flex-col gap-3 animate-shake w-full max-w-sm lg:hidden text-left">
                                    <div className="flex items-center gap-3">
                                        <Info size={16} className="shrink-0 text-rose-600" />
                                        <span className="flex-1">{applyError}</span>
                                    </div>
                                    {(applyError.includes('Perfil incompleto') || (applyErrorData?.status === 'dados_incompletos')) && (
                                        <Button
                                            onClick={() => {
                                                if (job) {
                                                    sessionStorage.setItem('vaga_selecionada', JSON.stringify(job));
                                                }
                                                navigate('/portal-candidato/curriculo');
                                            }}
                                            className="w-full bg-[#483434] hover:bg-[#3A2828] text-white text-xs font-bold h-9 rounded-xl flex items-center justify-center gap-2 mt-1"
                                        >
                                            Completar Perfil Agora
                                            <ArrowRight size={14} />
                                        </Button>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <main className="max-w-7xl mx-auto px-4 w-full -mt-16 relative z-20 pb-20" role="main" aria-label="Detalhes da vaga de emprego">
                <div className="grid lg:grid-cols-12 gap-10">
                    {/* Main Content */}
                    <article className="lg:col-span-8 space-y-10">

                        {/* Summary Stats Grid */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            {[
                                { icon: Briefcase, label: "Modelo", value: job.mode, color: "text-[#483434] bg-[#483434]/5" },
                                { icon: Plus, label: "Regime", value: job.type, color: "text-emerald-700 bg-emerald-50" },
                                { icon: ShieldCheck, label: "Setor", value: job.area, color: "text-sky-600 bg-sky-50" },
                                { icon: GraduationCap, label: "Escolaridade", value: job.education || 'Não informada', color: "text-purple-600 bg-purple-50" },
                                { icon: Clock, label: "Experiência", value: job.experience ? `${job.experience} meses` : 'Não informada', color: "text-amber-600 bg-amber-50" },
                                { icon: DollarSign, label: "Salário", value: formatSalary(job.salaryMin, job.salaryMax), color: "text-[#483434] bg-[#483434]/5" }
                            ].map((stat, i) => (
                                <Card key={i} className="border border-slate-200 shadow-sm flex items-center gap-4 p-5 hover:shadow-md transition-shadow bg-white">
                                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${stat.color}`}>
                                        <stat.icon size={22} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest">{stat.label}</p>
                                        <p className="text-sm font-bold text-slate-700 capitalize leading-tight">{stat.value}</p>
                                    </div>
                                </Card>
                            ))}
                        </div>

                        <div className="space-y-8">
                            <JobInfoCard icon={Info} title="Sobre a Oportunidade" content={job.description} prose />

                            {job.responsibilities && (
                                <JobInfoCard icon={Briefcase} title="Responsabilidades" content={job.responsibilities} prose />
                            )}

                            {job.requirements && (
                                <JobInfoCard icon={Award} title="O que buscamos?" content={job.requirements} prose />
                            )}

                            {job.benefits && (
                                <JobInfoCard
                                    icon={Star}
                                    title="Nossos Benefícios"
                                    content={Array.isArray(job.benefits) ? job.benefits.join('\n• ') : job.benefits}
                                    prose
                                />
                            )}

                            {/* Tags/Skills Grid */}
                            <Card className="border-slate-100 shadow-sm p-8 bg-white overflow-hidden">
                                <div className="space-y-10">
                                    {job.tags?.length > 0 && (
                                        <div>
                                            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-3">
                                                Competências Técnicas
                                                <div className="h-[1px] flex-1 bg-slate-100" />
                                            </h3>
                                            <div className="flex flex-wrap gap-2">
                                                {job.tags.map(t => <Badge key={t.id || t.nome || t} variant="secondary" className="bg-slate-100/80 hover:bg-slate-200 text-slate-600 border-none font-bold px-4 py-2 rounded-xl">{t.nome || t}</Badge>)}
                                            </div>
                                        </div>
                                    )}

                                    {job.softSkills?.length > 0 && (
                                        <div>
                                            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-3">
                                                Habilidades Comportamentais
                                                <div className="h-[1px] flex-1 bg-slate-200" />
                                            </h3>
                                            <div className="flex flex-wrap gap-3">
                                                {job.softSkills.map((s, i) => (
                                                    <div key={i} className="flex items-center gap-2 bg-[#483434]/5 text-[#483434] px-5 py-2.5 rounded-2xl text-sm font-bold border border-[#483434]/10 transition-colors hover:bg-[#483434]/10">
                                                        <CheckCircle2 size={16} /> {s}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {job.languages?.length > 0 && (
                                        <div>
                                            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-3">
                                                Idiomas Exigidos
                                                <div className="h-[1px] flex-1 bg-slate-200" />
                                            </h3>
                                            <div className="flex flex-wrap gap-3">
                                                {job.languages.map((l, i) => (
                                                    <div key={i} className="flex items-center gap-3 bg-sky-50 text-sky-700 px-5 py-2.5 rounded-2xl text-sm font-bold border border-sky-100 transition-colors hover:bg-sky-100">
                                                        <Globe2 size={16} />
                                                        <span>{l.idioma || l}</span>
                                                        <Badge variant="outline" className="bg-white/50 border-sky-200 text-sky-600 text-[10px] font-black uppercase">{l.nivel || 'Obrigatório'}</Badge>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </Card>

                            {/* Selection Process Timeline */}
                            {job.etapas?.length > 0 && (
                                <Card className="border-slate-200 shadow-sm p-8 bg-white overflow-hidden">
                                    <h3 className="text-xl font-black text-slate-800 mb-8 flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                                            <Zap size={20} />
                                        </div>
                                        Etapas do Processo de Seleção
                                    </h3>

                                    <div className="relative pl-8 space-y-8 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-100">
                                        {job.etapas.map((etapa, idx) => (
                                            <div key={etapa.id || idx} className="relative">
                                                <div className="absolute -left-[29px] top-1 w-6 h-6 rounded-full bg-white border-2 border-[#483434] flex items-center justify-center text-[#483434] z-10 shadow-sm">
                                                    <Check size={12} strokeWidth={4} />
                                                </div>
                                                <div className="space-y-1">
                                                    <h4 className="text-base font-black text-slate-800 uppercase tracking-tight">{idx + 1}. {etapa.titulo}</h4>
                                                    {etapa.descricao && <p className="text-sm text-slate-500 font-medium leading-relaxed">{etapa.descricao}</p>}
                                                    <div className="flex gap-4 mt-2">
                                                        <Badge variant="secondary" className="bg-slate-50 text-slate-400 text-[9px] font-black uppercase tracking-widest px-2 py-0.5 border-none">
                                                            {etapa.tipo_etapa?.replace('_', ' ') || 'Etapa'}
                                                        </Badge>
                                                        {etapa.duracao_estimada && (
                                                            <span className="flex items-center gap-1 text-[10px] text-slate-400 font-bold uppercase">
                                                                <Clock size={12} /> {etapa.duracao_estimada} min
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </Card>
                            )}
                        </div>
                    </article>

                    {/* Sidebar */}
                    <aside className="lg:col-span-4 space-y-6" aria-label="Informações da empresa">
                        <div className="bg-white rounded-[2rem] shadow-xl border-2 border-slate-200 p-8 sticky top-24 overflow-hidden group">

                            <div className="flex flex-col items-center text-center mb-8">
                                <div className="w-24 h-24 rounded-3xl bg-white border border-slate-100 flex items-center justify-center mb-6 shadow-sm overflow-hidden text-slate-200">
                                    {(job?.logo || recruiterProfile?.avatar) && (job?.logo || recruiterProfile.avatar) !== 'https://exemplo.com/logo.png' ? (
                                        <img src={job?.logo || recruiterProfile.avatar} alt={job?.company || recruiterProfile?.company} className="w-full h-full object-cover" />
                                    ) : (
                                        <Building2 size={40} />
                                    )}
                                </div>
                                <h3 className="text-xl font-black text-slate-800">{job?.company || recruiterProfile?.company || 'Empresa Confidencial'}</h3>
                                {recruiterProfile?.industry && <p className="text-[#483434] font-black text-[10px] tracking-widest uppercase mt-2 opacity-80">{recruiterProfile.industry}</p>}
                            </div>

                            {applyError && (
                                <div className="mb-6 p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-xs font-bold flex flex-col gap-3 animate-shake">
                                    <div className="flex items-center gap-3">
                                        <Info size={16} className="shrink-0 text-rose-600" />
                                        <span className="flex-1">{applyError}</span>
                                    </div>
                                    {(applyError.includes('Perfil incompleto') || (applyErrorData?.status === 'dados_incompletos')) && (
                                        <Button
                                            onClick={() => {
                                                if (job) {
                                                    sessionStorage.setItem('vaga_selecionada', JSON.stringify(job));
                                                }
                                                navigate('/portal-candidato/curriculo');
                                            }}
                                            className="w-full bg-[#483434] hover:bg-[#3A2828] text-white text-xs font-bold h-9 rounded-xl flex items-center justify-center gap-2 mt-1"
                                        >
                                            Completar Perfil Agora
                                            <ArrowRight size={14} />
                                        </Button>
                                    )}
                                </div>
                            )}

                            <div className="pt-8 border-t border-slate-200 space-y-6">
                                <div className="flex items-center justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                    <span>Sobre a empresa</span>
                                    <div className="w-8 h-[1px] bg-slate-200" />
                                </div>
                                <p className="text-sm text-slate-500 font-medium leading-relaxed">
                                    {job?.companyDescription || recruiterProfile?.cultureDescription || job?.company || 'Uma empresa comprometida com a inovação e o crescimento de seus colaboradores.'}
                                </p>

                                <div className="flex items-center justify-center gap-3 pt-4">
                                    {recruiterProfile?.careerPage?.socialLinks?.linkedin && (
                                        <a href={recruiterProfile.careerPage.socialLinks.linkedin} target="_blank" rel="noopener noreferrer" className="w-11 h-11 flex items-center justify-center bg-white text-slate-400 rounded-2xl hover:bg-sky-50 hover:text-sky-600 transition-all border border-slate-100 hover:border-sky-100">
                                            <Linkedin size={20} />
                                        </a>
                                    )}
                                    <div className="w-11 h-11 flex items-center justify-center bg-white text-slate-400 rounded-2xl hover:bg-slate-100 hover:text-[#483434] transition-all border border-slate-100 hover:border-slate-200 cursor-pointer">
                                        <Share2 size={20} />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </aside>
                </div>

                {/* Vagas Semelhantes / Outras Oportunidades */}
                {vagasSemelhantes.length > 0 && (
                    <section className="mt-20 pt-12 border-t border-slate-200" aria-label="Outras vagas de emprego">
                        <div className="flex items-center justify-between mb-8">
                            <div>
                                <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
                                    <Briefcase className="text-[#483434]" />
                                    Outras vagas de emprego em destaque
                                </h2>
                                <p className="text-slate-500 text-sm mt-1">Explore mais oportunidades em Cuiabá, MT e outras regiões do Brasil.</p>
                            </div>
                            <Link to="/vagas" className="hidden sm:flex items-center gap-1 font-bold text-sm text-[#483434] hover:underline">
                                Ver todas as vagas <ChevronRight size={16} />
                            </Link>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {vagasSemelhantes.map((v) => (
                                <Link
                                    key={v.id}
                                    to={`/vagas/${v.id}`}
                                    className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-[#483434]/40 hover:shadow-lg transition-all group flex flex-col justify-between"
                                >
                                    <div>
                                        <span className="text-[11px] font-bold text-[#483434] uppercase tracking-wider">{v.area || 'Oportunidade'}</span>
                                        <h3 className="font-bold text-base text-slate-800 mt-1 line-clamp-2 group-hover:text-[#483434] transition-colors">{v.title}</h3>
                                        <p className="text-slate-500 text-xs mt-1">{v.location || 'Cuiabá - MT'}</p>
                                    </div>
                                    <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100 text-xs font-bold text-[#483434]">
                                        <span>Acessar vaga</span>
                                        <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}
            </main>

            {/* Footer */}
            <footer className="bg-[#483434] pt-20 pb-10 text-white/70 mt-20">
                <div className="max-w-7xl mx-auto px-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
                        <div className="space-y-6">
                            <div className="h-10 w-[170px] overflow-hidden flex items-center">
                                <a href="/" rel="noopener noreferrer" title="Apto" className="block w-full h-full">
                                    <img
                                        src="/logo-white.png"
                                        alt="Apto Tecnologia e Recrutamento"
                                        className="w-full h-full object-contain object-left"
                                    />
                                </a>
                            </div>
                            <p className="text-sm leading-relaxed">
                                Plataforma especializada em Recrutamento, Seleção e Gestão de Pessoas em todo o Brasil.
                            </p>
                            <p className="text-xs text-[#EED6C4] font-bold">
                                Apto • Recrutamento & Seleção
                            </p>
                        </div>

                        <div>
                            <h4 className="text-white font-bold mb-6">Candidatos</h4>
                            <ul className="space-y-4 text-sm">
                                <li><Link to="/vagas" className="hover:text-[#EED6C4] transition">Vagas Disponíveis</Link></li>
                                <li><Link to="/portal-candidato/login" className="hover:text-[#EED6C4] transition">Minhas Candidaturas</Link></li>
                                <li><Link to="/portal-candidato/registro" className="hover:text-[#EED6C4] transition">Cadastrar Currículo</Link></li>
                                <li><Link to="/" className="hover:text-[#EED6C4] transition">Sobre a Apto</Link></li>
                            </ul>
                        </div>

                        <div>
                            <h4 className="text-white font-bold mb-6">Para Empresas</h4>
                            <ul className="space-y-4 text-sm">
                                <li><Link to="/para-empresas" className="hover:text-[#FFF3E4] transition text-white">Serviços de R&S</Link></li>
                                <li><Link to="/para-empresas#contato" className="hover:text-[#EED6C4] transition">Divulgar Vagas</Link></li>
                                <li><Link to="/para-empresas#contato" className="hover:text-[#EED6C4] transition">Fale com Especialistas</Link></li>
                            </ul>
                        </div>

                        <div>
                            <h4 className="text-white font-bold mb-6">Apto</h4>
                            <ul className="space-y-4 text-sm">
                                <li><Link to="/para-empresas" className="hover:text-[#EED6C4] transition">Sobre Nós</Link></li>
                                <li><Link to="/vagas" className="hover:text-[#EED6C4] transition">Mural de Oportunidades</Link></li>
                            </ul>
                        </div>
                    </div>

                    <div className="pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-6 text-xs font-medium">
                        <div className="flex gap-8">
                            <span className="text-[#EED6C4]">Apto</span>
                            <Link to="/termos-de-uso" className="hover:text-[#EED6C4] transition">Termos de Uso</Link>
                            <Link to="/aviso-privacidade" className="hover:text-[#EED6C4] transition">Aviso de Privacidade (LGPD)</Link>
                        </div>
                        <p>© 2026 Apto. Todos os direitos reservados.</p>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default PortalVagasDetalhes;

