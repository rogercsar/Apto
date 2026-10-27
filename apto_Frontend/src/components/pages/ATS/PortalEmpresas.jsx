import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    Building2,
    Users,
    Target,
    Search,
    CheckCircle2,
    Rocket,
    BarChart4,
    ShieldCheck,
    Send,
    UserCircle,
    Briefcase,
    Compass,
    UserPlus,
    GraduationCap,
    ShieldAlert,
    GitFork,
    TrendingUp,
    BookOpen,
    Award,
    Brain,
    FileSpreadsheet,
    ClipboardCheck,
    Heart,
    Coins,
    Activity,
    Sparkles,
    Phone,
    Mail,
    MapPin,
    ArrowRight,
    ExternalLink,
    Zap,
    ChevronRight,
    MessageSquare,
    Eye,
    Star,
    LinkedinIcon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import GoogleTranslate from '@/components/GoogleTranslate';
import logoSkillset from '@/assets/_ 8@300x.png';
import thayPhoto from '@/assets/thay.jpeg';
import elianePhoto from '@/assets/eliane.jpeg';
import { getAnyAccessToken } from '@/lib/tokenStorage';

// Hook de animação ao scroll
function useScrollReveal() {
    const ref = useRef(null);
    const [visible, setVisible] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const observer = new IntersectionObserver(
            ([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } },
            { threshold: 0.1 }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return [ref, visible];
}

// Componente wrapper para animação de entrada — suporta deslize largo da tela
function Reveal({ children, delay = 0, direction = 'up', className = '' }) {
    const [ref, visible] = useScrollReveal();

    // Distâncias de translação conforme direção
    const hiddenStyle = !visible ? (
        direction === 'left' ? { opacity: 0, transform: 'translateX(-120px)' }
            : direction === 'right' ? { opacity: 0, transform: 'translateX(120px)' }
                : direction === 'far-left' ? { opacity: 0, transform: 'translateX(-220px)' }
                    : direction === 'far-right' ? { opacity: 0, transform: 'translateX(220px)' }
                        : direction === 'zoom' ? { opacity: 0, transform: 'scale(0.85)' }
                            : { opacity: 0, transform: 'translateY(60px)' }
    ) : {};

    return (
        <div
            ref={ref}
            className={className}
            style={{
                transition: 'opacity 0.75s cubic-bezier(.4,0,.2,1), transform 0.75s cubic-bezier(.4,0,.2,1)',
                transitionDelay: visible ? `${delay}ms` : '0ms',
                opacity: visible ? 1 : undefined,
                transform: visible ? 'none' : undefined,
                ...hiddenStyle,
            }}
        >
            {children}
        </div>
    );
}

// Hook para contagem animada de número
function useCountUp(target, duration = 1800, enabled = false) {
    const [count, setCount] = useState(0);
    useEffect(() => {
        if (!enabled) return;
        let start = null;
        const step = (timestamp) => {
            if (!start) start = timestamp;
            const progress = Math.min((timestamp - start) / duration, 1);
            // ease-out quad
            const eased = 1 - Math.pow(1 - progress, 3);
            setCount(Math.floor(eased * target));
            if (progress < 1) requestAnimationFrame(step);
            else setCount(target);
        };
        requestAnimationFrame(step);
    }, [enabled, target, duration]);
    return count;
}

// Componente de número animado
function CountUp({ target, suffix = '', prefix = '', duration = 1800 }) {
    const ref = useRef(null);
    const [active, setActive] = useState(false);
    const count = useCountUp(target, duration, active);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const observer = new IntersectionObserver(
            ([entry]) => { if (entry.isIntersecting) { setActive(true); observer.disconnect(); } },
            { threshold: 0.3 }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return <span ref={ref}>{prefix}{count.toLocaleString('pt-BR')}{suffix}</span>;
}

// Base de dados estruturada de Serviços baseada no texto oficial (16 serviços)
const SERVICES = [
    {
        id: 'planejamento-estrategico',
        category: 'gestao',
        title: 'Planejamento Estratégico',
        description: 'Estruturação do direcionamento estratégico da empresa, conectando propósito, metas, pessoas e processos para crescimento sustentável.',
        icon: Compass,
        color: 'text-[#483434] bg-[#483434]/10 border-[#483434]/20'
    },
    {
        id: 'recrutamento-selecao',
        category: 'recrutamento',
        title: 'Recrutamento & Seleção',
        description: 'Processos de atração de talentos estruturados, com foco em aderência comportamental, técnica e cultural, garantindo contratações mais assertivas e sustentáveis.',
        icon: UserPlus,
        color: 'text-[#EED6C4] bg-[#EED6C4]/10 border-[#EED6C4]/20'
    },
    {
        id: 'palestras-treinamentos',
        category: 'desenvolvimento',
        title: 'Palestras e Treinamentos sob Demanda',
        description: 'Elaboração de projetos e conteúdos personalizados para capacitação do time e da liderança.',
        icon: GraduationCap,
        color: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20'
    },
    {
        id: 'canal-denuncia',
        category: 'gestao',
        title: 'Gestão de Canal de Denúncia e Comissão de Ética',
        description: 'Gestão de canal de ética e atuação como conselheiros independentes em comitê de ética, fortalecendo governança, ética e integridade organizacional.',
        icon: ShieldAlert,
        color: 'text-rose-500 bg-rose-500/10 border-rose-500/20'
    },
    {
        id: 'mapeamento-processos',
        category: 'gestao',
        title: 'Mapeamento e Modelagem de Processos',
        description: 'Mapeamento e modelagem de processos para organizar rotinas, reduzir riscos, eliminar gargalos e preparar a empresa para crescer com eficiência.',
        icon: GitFork,
        color: 'text-blue-500 bg-blue-500/10 border-blue-500/20'
    },
    {
        id: 'avaliacao-performance',
        category: 'desenvolvimento',
        title: 'Avaliação de Performance',
        description: 'Implantação de avaliação voltados à performance, desenvolvimento e meritocracia, alinhados às estratégias e metas do negócio.',
        icon: TrendingUp,
        color: 'text-[#483434] bg-[#483434]/10 border-[#483434]/20'
    },
    {
        id: 'portal-cursos',
        category: 'desenvolvimento',
        title: 'Portal de Cursos Corporativo',
        description: 'Suporte para implantação de Portal de Cursos Corporativos com conteúdo inicial e treinamentos obrigatórios.',
        icon: BookOpen,
        color: 'text-sky-500 bg-sky-500/10 border-sky-500/20'
    },
    {
        id: 'mentoria-carreira',
        category: 'desenvolvimento',
        title: 'Mentoria de Carreira',
        description: 'Apoiar líderes, profissionais e empresas no desenvolvimento de competências estratégicas, tomada de decisão e estruturação de práticas de gestão mais eficientes.',
        icon: Award,
        color: 'text-[#EED6C4] bg-[#EED6C4]/10 border-[#EED6C4]/20'
    },
    {
        id: 'avaliacao-psicologica',
        category: ['recrutamento', 'desenvolvimento'],
        title: 'Avaliação Psicológica',
        description: 'Avaliação psicológica aplicada ao contexto organizacional, realizada por profissional habilitado, respeitando critérios técnicos, éticos e legais.',
        icon: Brain,
        color: 'text-pink-500 bg-pink-500/10 border-pink-500/20'
    },
    {
        id: 'bpo-departamento-pessoal',
        category: 'gestao',
        title: 'BPO para Departamento Pessoal',
        description: 'Estruturação, operacionalização e monitoramento das rotinas trabalhistas com segurança, conformidade legal e eficiência operacional.',
        icon: FileSpreadsheet,
        color: 'text-amber-500 bg-amber-500/10 border-amber-500/20'
    },
    {
        id: 'diagnostico-gestao-pessoas',
        category: 'gestao',
        title: 'Diagnóstico em Gestão de Pessoas',
        description: 'Diagnóstico de RH através de interviews e análise de informações coletadas para identificar gaps, riscos, oportunidades e prioridades estratégicas.',
        icon: ClipboardCheck,
        color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20'
    },
    {
        id: 'cultura-organizacional',
        category: 'desenvolvimento',
        title: 'Cultura Organizacional e Comunicação Interna',
        description: 'Diagnóstico cultural para definição de projetos de fortalecimento da cultura, valores e comunicação interna, promovendo alinhamento, pertencimento e engajamento.',
        icon: Heart,
        color: 'text-red-500 bg-red-500/10 border-red-500/20'
    },
    {
        id: 'cargos-remuneracao-beneficios',
        category: 'gestao',
        title: 'Cargos, Remuneração e Benefícios',
        description: 'Estruturação de planos de cargos e salários e políticas de benefícios que promovem equidade interna, competitividade e sustentabilidade financeira.',
        icon: Coins,
        color: 'text-yellow-600 bg-yellow-600/10 border-yellow-600/20'
    },
    {
        id: 'pesquisa-clima',
        category: 'desenvolvimento',
        title: 'Pesquisa de Clima Organizacional',
        description: 'Mensuração do clima e engajamento das equipes, com análise estratégica dos resultados e recomendações práticas de melhoria.',
        icon: BarChart4,
        color: 'text-violet-500 bg-violet-500/10 border-violet-500/20'
    },
    {
        id: 'diagnostico-riscos-psicossocial',
        category: 'gestao',
        title: 'Diagnóstico Riscos Psicossocial - NR 01',
        description: 'Serviço técnico de identificação, avaliação e gestão de riscos psicossociais, conforme a NR-01, integrado gestão de risco com estratégia de saúde organizacional.',
        icon: Activity,
        color: 'text-teal-500 bg-teal-500/10 border-teal-500/20'
    },
    {
        id: 'bpo-recursos-humanos',
        category: 'gestao',
        title: 'BPO para Recursos Humanos',
        description: 'Apoiar empresas na gestão estratégica de pessoas, oferecendo suporte especializado em processos de RH, desenvolvimento organizacional e estruturação de práticas.',
        icon: Briefcase,
        color: 'text-[#483434] bg-[#483434]/10 border-[#483434]/20'
    }
];

// Base de dados das Sócias Fundadoras baseada no texto oficial
const FOUNDERS = [
    {
        name: 'Thaiana Rocha',
        role: 'Sócia Fundadora',
        phone: '(65) 99965-7930',
        phoneClean: '5565999657930',
        initials: 'TR',
        photo: thayPhoto,
        gradient: 'from-[#483434] via-[#523A3A] to-[#3A2828]',
        textColor: 'text-[#FFF3E4]',
        expertise: [
            'Conselheira Suplente da ABRH/MT',
            'Associada BPW',
            'Embaixadora do Programa Embaixadores Cresol (Amambai/MS)',
            'Graduada em Psicologia',
            'Especialista em Avaliação Psicológica e Psicologia do Trânsito',
            'Analista Comportamental DISC',
            'Formação em Avaliação de Riscos Psicossociais - NR1',
            'Formação em Gestão da Cultura e Clima Organizacional',
            'Formação Teste Human Guide - Avaliação de Personalidade Organizacional'
        ]
    },
    {
        name: 'Eliane Vasconcelos',
        role: 'Sócia Fundadora',
        phone: '(65) 98116-8635',
        phoneClean: '5565981168635',
        initials: 'EV',
        photo: elianePhoto,
        gradient: 'from-[#EED6C4] via-[#D8BEAB] to-[#6B4F4F]',
        textColor: 'text-[#483434]',
        expertise: [
            'Graduada em Ciências Contábeis',
            'Pós Graduada em Controladoria e Finanças',
            'MBA em Gestão de Pessoas, Liderança e Indicadores',
            'Analista Comportamental DISC e PAT',
            'Analista de Gestão de Processos e Projetos Gerenciais',
            'Formação em Gestão da Qualidade e Auditoria Interna - ISO 9001',
            'Capacitação em Neurociência aplicada ao desenvolvimento humano organizacional',
            'Formação em Inteligência Artificial e Gestão de Pessoas'
        ]
    }
];

const Navbar = () => {
    const navigate = useNavigate();
    const [isLogged, setIsLogged] = useState(false);

    useEffect(() => {
        const token = getAnyAccessToken();
        if (token) {
            setIsLogged(true);
        }
    }, []);

    return (
        <nav className="bg-[#483434] border-b border-[#483434] sticky top-0 z-50 h-16 md:h-20 flex items-center shadow-md backdrop-blur-md bg-opacity-95">
            <div className="max-w-7xl w-full mx-auto px-4 flex justify-between items-center">
                <div className="flex items-center gap-8">
                    <Link to="/para-empresas" onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})} className="flex items-center gap-2">
                        <div className="h-10 md:h-11 w-[165px] md:w-[190px] overflow-hidden flex items-center transition-transform hover:scale-102">
                            <img
                                src="/logo-white.png"
                                alt="Apto"
                                className="w-full h-full object-contain object-left"
                            />
                        </div>
                    </Link>

                    <ul className="hidden md:flex items-center gap-6 font-semibold text-white/85">
                        <li><Link to="/vagas" className="hover:text-[#FFF3E4] transition duration-200">Todas as Vagas</Link></li>
                        <li><Link to="/para-empresas" className="text-white border-b-2 border-[#EED6C4] pb-1 hover:text-[#FFF3E4] transition duration-200">Para Empresas</Link></li>
                        <li><a href="#" className="hover:text-[#FFF3E4] transition duration-200">Blog</a></li>
                    </ul>
                </div>

                <div className="flex items-center gap-3">
                    <GoogleTranslate />
                    {isLogged ? (
                        <Button
                            onClick={() => navigate('/portal-candidato')}
                            className="bg-[#EED6C4] hover:bg-[#dfc5b2] text-[#483434] font-bold px-6 rounded-xl transition duration-300 flex items-center gap-2"
                        >
                            <UserCircle className="w-5 h-5" />
                            Acessar Perfil
                        </Button>
                    ) : (
                        <>
                            <Button variant="ghost" onClick={() => navigate('/portal-candidato/login')} className="font-bold text-white hover:bg-white/10 hover:text-white transition">Entrar</Button>
                            <Button onClick={() => navigate('/portal-candidato/registro')} className="bg-[#EED6C4] hover:bg-[#dfc5b2] text-[#483434] font-bold px-6 rounded-xl transition duration-300 transform active:scale-95 shadow-md">Cadastre-se</Button>
                        </>
                    )}
                </div>
            </div>
        </nav>
    );
};

const PortalEmpresas = () => {
    const [formData, setFormData] = useState({
        nome: '',
        email: '',
        empresa: '',
        telefone: '',
        mensagem: ''
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [successFeedback, setSuccessFeedback] = useState(false);

    // Estados para busca e filtragem interativa dos 16 serviços
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState('todos');

    // SEO: Dynamic title, meta description, canonical and Schema JSON-LD
    useEffect(() => {
        document.title = 'Soluções de RH e Recrutamento para Empresas | Apto';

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

        const desc = 'Plataforma especializada em Recrutamento e Seleção, Avaliação Comportamental DISC, Gestão da Cultura e Desenvolvimento Organizacional em todo o Brasil.';
        setMeta('description', desc);
        setMeta('keywords', 'recrutamento e selecao, consultoria rh, avaliacao disc, gestao de pessoas, vagas executivas, apto');
        setMeta('robots', 'index, follow');

        setMetaOG('og:title', 'Soluções de RH para Empresas | Apto');
        setMetaOG('og:description', desc);
        setMetaOG('og:type', 'website');
        setMetaOG('og:url', window.location.href);

        // Canonical
        let canonical = document.querySelector('link[rel="canonical"]');
        if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical); }
        canonical.href = `${window.location.origin}/para-empresas`;

        // Schema.org ProfessionalService
        const schema = {
            '@context': 'https://schema.org',
            '@type': 'ProfessionalService',
            name: 'SkillSet Consultoria e Tecnologia',
            image: 'https://app.skillsetconsultoria.com.br/header_banner.png',
            telephone: '+55 65 99965-7930',
            email: 'comercial@skillsetconsultoria.com',
            address: {
                '@type': 'PostalAddress',
                addressLocality: 'Cuiabá',
                addressRegion: 'MT',
                addressCountry: 'BR'
            },
            url: 'https://skillsetconsultoria.com.br',
            description: desc
        };

        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.setAttribute('data-seo-empresa', 'true');
        script.textContent = JSON.stringify(schema);
        document.head.appendChild(script);

        return () => {
            document.querySelectorAll('script[data-seo-empresa]').forEach(el => el.remove());
            document.title = 'SkillSet Talent';
        };
    }, []);

    const handleSubmit = (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        // Simulação de envio
        setTimeout(() => {
            setIsSubmitting(false);
            setSuccessFeedback(true);
            setFormData({
                nome: '',
                email: '',
                empresa: '',
                telefone: '',
                mensagem: ''
            });
            setTimeout(() => setSuccessFeedback(false), 5000);
        }, 1500);
    };

    const handleChange = (e) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    // Filtragem dinâmica dos serviços
    const filteredServices = SERVICES.filter(service => {
        const matchesSearch = service.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            service.description.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCategory = activeTab === 'todos' ||
            (Array.isArray(service.category)
                ? service.category.includes(activeTab)
                : service.category === activeTab);
        return matchesSearch && matchesCategory;
    });

    const scrollToContact = () => {
        document.getElementById('contato').scrollIntoView({ behavior: 'smooth' });
    };

    const scrollToServices = () => {
        document.getElementById('solucoes').scrollIntoView({ behavior: 'smooth' });
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col font-sans selection:bg-[#483434]/20">
            <Navbar />

            {/* Hero Section */}
            <header className="bg-gradient-to-br from-[#483434] via-[#3A2828] to-[#3A2828] text-white relative overflow-hidden pt-20 pb-28 md:pt-32 md:pb-40">
                {/* Animated floating orbs */}
                <div className="absolute top-0 right-0 w-[550px] h-[550px] bg-[#EED6C4]/15 rounded-full blur-[120px] -mr-40 -mt-40 pointer-events-none animate-pulse" style={{ animationDuration: '6s' }}></div>
                <div className="absolute bottom-0 left-0 w-[450px] h-[450px] bg-[#FFF3E4]/5 rounded-full blur-[90px] -ml-20 -mb-20 pointer-events-none animate-pulse" style={{ animationDuration: '8s', animationDelay: '2s' }}></div>
                <div className="absolute top-1/2 left-1/3 w-[200px] h-[200px] bg-white/3 rounded-full blur-[60px] pointer-events-none animate-bounce" style={{ animationDuration: '10s' }}></div>

                <div className="max-w-7xl mx-auto px-4 relative z-10 flex flex-col lg:flex-row items-center justify-between gap-12">
                    <div className="lg:w-3/5 space-y-6 text-center lg:text-left">
                        <Badge className="bg-white/10 text-[#FFF3E4] hover:bg-white/20 border-white/20 mb-4 px-4 py-1.5 text-xs tracking-widest uppercase font-black animate-pulse" style={{ animationDuration: '3s' }}>
                            Solução B2B
                        </Badge>
                        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black leading-tight tracking-tight drop-shadow-md">
                            Contrate os <span className="text-[#EED6C4]">melhores talentos</span> para o seu negócio.
                        </h1>
                        <p className="text-lg md:text-xl font-medium opacity-90 leading-relaxed max-w-2xl">
                            A SkillSet oferece a tecnologia, inteligência e o networking que faltavam para impulsionar seus processos seletivos e construir equipes de alta performance.
                        </p>
                        <div className="pt-6 flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
                            <Button className="h-14 px-8 bg-[#6B4F4F] hover:bg-[#483434] text-white font-black rounded-xl text-lg transition-transform active:scale-95 shadow-xl shadow-[#EED6C4]/20" onClick={scrollToContact}>
                                Falar com um Especialista
                            </Button>
                            <Button className="h-14 px-8 bg-transparent border-2 border-white/30 hover:bg-white/10 text-white hover:text-white font-bold rounded-xl text-lg backdrop-blur-md transition-all shadow-none" onClick={scrollToServices}>
                                Ver Soluções
                            </Button>
                        </div>
                    </div>

                    {/* Metric Cards - 3D dynamic effect */}
                    <div className="lg:w-2/5 w-full max-w-md">
                        <div className="relative">
                            <div className="absolute inset-0 bg-gradient-to-tr from-[#EED6C4]/20 to-transparent rounded-3xl blur-2xl translate-x-4 translate-y-4"></div>
                            <Card className="bg-white/10 backdrop-blur-xl border-white/25 rounded-3xl p-8 relative overflow-hidden shadow-2xl">
                                <div className="space-y-6">
                                    <Reveal direction="right" delay={100}>
                                    <div className="flex items-center gap-5 border-b border-white/10 pb-6 hover:translate-x-2 transition-transform duration-300">
                                        <div className="w-12 h-12 rounded-xl bg-[#EED6C4]/20 flex items-center justify-center text-[#EED6C4] shadow-inner">
                                            <Users size={24} />
                                        </div>
                                        <div>
                                            <p className="text-[#FFF3E4] text-xs uppercase tracking-widest font-black">Banco Qualificado</p>
                                            <p className="text-white font-black text-xl md:text-2xl mt-0.5">
                                                <CountUp prefix="+" target={5000} duration={2000} /> profissionais
                                            </p>
                                        </div>
                                    </div>
                                    </Reveal>

                                    <Reveal direction="right" delay={250}>
                                    <div className="flex items-center gap-5 border-b border-white/10 pb-6 hover:translate-x-2 transition-transform duration-300">
                                        <div className="w-12 h-12 rounded-xl bg-sky-500/20 flex items-center justify-center text-sky-300 shadow-inner">
                                            <Rocket size={24} />
                                        </div>
                                        <div>
                                            <p className="text-sky-200 text-xs uppercase tracking-widest font-black">Fechamento Ágil</p>
                                            <p className="text-white font-black text-xl md:text-2xl mt-0.5">
                                                <CountUp target={70} suffix="%" duration={1500} /> mais rápido
                                            </p>
                                        </div>
                                    </div>
                                    </Reveal>

                                    <Reveal direction="right" delay={400}>
                                    <div className="flex items-center gap-5 hover:translate-x-2 transition-transform duration-300">
                                        <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-300 shadow-inner">
                                            <Target size={24} />
                                        </div>
                                        <div>
                                            <p className="text-emerald-200 text-xs uppercase tracking-widest font-black">Assertividade</p>
                                            <p className="text-white font-black text-xl md:text-2xl mt-0.5">Algoritmo de Match</p>
                                        </div>
                                    </div>
                                    </Reveal>
                                </div>
                            </Card>
                        </div>
                    </div>
                </div>
            </header>

            {/* Seção Nossa Jornada / História (New!) */}
            <section className="py-24 bg-white relative overflow-hidden">
                {/* decorative bg lines */}
                <div className="absolute inset-0 pointer-events-none opacity-[0.03]" style={{ backgroundImage: 'repeating-linear-gradient(90deg,#483434 0,#483434 1px,transparent 1px,transparent 60px)' }}></div>
                <div className="max-w-7xl mx-auto px-4">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                        <Reveal direction="left" className="lg:col-span-5 space-y-6">
                            <Badge className="bg-[#483434]/10 text-[#483434] hover:bg-[#483434]/20 border-none font-bold px-4 py-1">
                                Nossa Jornada
                            </Badge>
                            <h2 className="text-3xl md:text-5xl font-black text-slate-800 leading-tight">
                                Transformando gestão de pessoas em <span className="text-[#483434]">soluções reais</span>
                            </h2>
                            <p className="text-[#483434] font-black text-xl leading-relaxed border-l-4 border-[#EED6C4] pl-4 italic">
                                "Uma amizade construída no colegial que se transformou em propósito compartilhado de impactar pessoas de forma positiva."
                            </p>
                            <div className="pt-4 flex gap-8">
                                <div className="text-center bg-[#FFF3E4] rounded-2xl p-4 min-w-[120px] hover:scale-105 transition-transform duration-300 cursor-default">
                                    <p className="text-[#483434] font-black text-3xl">2024</p>
                                    <p className="text-slate-600 font-bold text-xs uppercase mt-1">Fundação</p>
                                </div>
                                <div className="text-center bg-[#483434]/10 rounded-2xl p-4 min-w-[120px] hover:scale-105 transition-transform duration-300 cursor-default">
                                    <p className="text-[#483434] font-black text-3xl">2</p>
                                    <p className="text-slate-600 font-bold text-xs uppercase mt-1">Sócias</p>
                                </div>
                            </div>
                        </Reveal>

                        <Reveal direction="right" delay={150} className="lg:col-span-7 bg-[#483434]/5 rounded-[3rem] p-8 md:p-12 border border-[#483434]/10 shadow-sm space-y-6 hover:shadow-md transition-shadow duration-500">
                            <h3 className="text-2xl font-black text-slate-800 flex items-center gap-2">
                                <Sparkles className="text-[#EED6C4]" /> Nossa História
                            </h3>
                            <p className="text-slate-600 font-medium leading-relaxed">
                                A SKILLSET Consultoria nasce de uma amizade construída ainda no colegial, quando duas jovens já compartilhavam o sonho de impactar pessoas de forma positiva. Apesar de terem seguido caminhos diferentes em suas escolhas de formação e carreira, o propósito comum sempre permaneceu vivo. Em 2019, ao trabalharem juntas pela primeira vez, perceberam na prática o quanto suas competências se complementavam, unindo visão estratégica, sensibilidade humana, método e foco em resultados.
                            </p>
                            <p className="text-slate-600 font-medium leading-relaxed">
                                Em 2024, esse sonho amadurecido ganhou forma com a criação da SKILLSET Consultoria. Mais do que uma consultoria, o projeto nasce com o compromisso de transformar desafios de gestão de pessoas em soluções práticas, humanas e aplicáveis à realidade das empresas. A SKILLSET Consultoria representa a união de histórias, competências e propósito, oferecendo um RH estratégico, simples e eficaz para organizações que buscam crescimento sustentável e impacto real.
                            </p>
                        </Reveal>
                    </div>
                </div>
            </section>

            {/* Seção Nosso Propósito / Missão, Visão e Valores (New!) */}
            <section className="py-24 bg-slate-50 relative overflow-hidden">
                <div className="max-w-7xl mx-auto px-4">
                    <Reveal>
                        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
                            <Badge className="bg-[#EED6C4]/20 text-[#483434] border-none font-bold px-4 py-1">
                                Nosso Propósito
                            </Badge>
                            <h2 className="text-3xl md:text-5xl font-black text-slate-800 leading-tight">
                                Transformando Gestão de Pessoas em Soluções Reais
                            </h2>
                        </div>
                    </Reveal>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {/* Missão */}
                        <Reveal delay={0} direction="up">
                            <Card className="bg-white border-none shadow-md hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 p-8 rounded-[2.5rem] flex flex-col justify-between group h-full">
                                <div>
                                    <div className="w-16 h-16 rounded-2xl bg-[#483434]/10 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-[#483434]/20 transition-all duration-300">
                                        <Compass className="text-[#483434] w-8 h-8" />
                                    </div>
                                    <h3 className="text-2xl font-black text-slate-800 mb-4">Nossa Missão</h3>
                                    <p className="text-slate-600 font-medium leading-relaxed">
                                        Transformar desafios de gestão de pessoas em soluções estratégicas, práticas e aplicáveis, sempre respeitando a realidade de cada organização.
                                    </p>
                                </div>
                            </Card>
                        </Reveal>

                        {/* Visão */}
                        <Reveal delay={150} direction="up">
                            <Card className="bg-white border-none shadow-md hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 p-8 rounded-[2.5rem] flex flex-col justify-between group h-full">
                                <div>
                                    <div className="w-16 h-16 rounded-2xl bg-[#EED6C4]/15 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-[#EED6C4]/25 transition-all duration-300">
                                        <Eye className="text-[#EED6C4] w-8 h-8" />
                                    </div>
                                    <h3 className="text-2xl font-black text-slate-800 mb-4">Nossa Visão</h3>
                                    <p className="text-slate-600 font-medium leading-relaxed">
                                        Ser reconhecida como uma consultoria de RH que entrega resultados com inteligência, proximidade e inovação, rompendo com modelos engessados e burocráticos e promovendo uma gestão de pessoas mais eficiente, consciente e sustentável.
                                    </p>
                                </div>
                            </Card>
                        </Reveal>

                        {/* Valores */}
                        <Reveal delay={300} direction="up">
                            <Card className="bg-[#483434] text-white border-none shadow-lg hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 p-8 rounded-[2.5rem] flex flex-col justify-between relative overflow-hidden group h-full">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-xl -mr-10 -mt-10"></div>
                                <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/3 rounded-full blur-xl -ml-8 -mb-8"></div>
                                <div className="relative z-10">
                                    <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-white/20 transition-all duration-300">
                                        <Sparkles className="text-[#EED6C4] w-8 h-8" />
                                    </div>
                                    <h3 className="text-2xl font-black text-white mb-6">Nossos Valores</h3>
                                    <ul className="space-y-3.5">
                                        {[
                                            'Praticidade com estratégia',
                                            'Excelência técnica',
                                            'Transparência nas relações',
                                            'Humanização dos processos',
                                            'Personalização responsável',
                                            'Inovação aplicável'
                                        ].map((valor, idx) => (
                                            <li key={idx} className="flex items-center gap-3 font-semibold text-[#FFF3E4] text-sm group/item">
                                                <CheckCircle2 className="text-[#EED6C4] w-5 h-5 flex-shrink-0 group-hover/item:scale-110 transition-transform" />
                                                {valor}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </Card>
                        </Reveal>
                    </div>
                </div>
            </section>

            {/* Catálogo Interativo dos 16 Serviços */}
            <section id="solucoes" className="py-24 bg-white relative">
                <div className="max-w-7xl mx-auto px-4">
                    <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
                        <Badge className="bg-[#483434]/10 text-[#483434] border-none font-bold px-4 py-1">
                            Nossas Soluções
                        </Badge>
                        <h2 className="text-3xl md:text-5xl font-black text-slate-800 leading-tight">
                            Processos seletivos orientados por dados e tecnologia
                        </h2>
                        <p className="text-slate-500 font-bold text-lg">
                            16 serviços especializados para transformar sua gestão de pessoas
                        </p>
                    </div>

                    {/* Barra de Filtros e Busca */}
                    <div className="bg-slate-50 border border-slate-100 p-4 md:p-6 rounded-[2rem] shadow-sm mb-12 flex flex-col md:flex-row gap-4 justify-between items-center">
                        {/* Categorias (Tabs) */}
                        <div className="flex flex-wrap gap-2 w-full md:w-auto">
                            {[
                                { id: 'todos', label: 'Todos os Serviços' },
                                { id: 'recrutamento', label: 'Recrutamento & Seleção' },
                                { id: 'desenvolvimento', label: 'Desenvolvimento' },
                                { id: 'gestao', label: 'Gestão & Estratégia' }
                            ].map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-all duration-300 ${activeTab === tab.id
                                        ? 'bg-[#483434] text-white shadow-md'
                                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/60'
                                        }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {/* Input de Busca */}
                        <div className="relative w-full md:w-80">
                            <Search className="absolute left-4 top-3.5 text-slate-400 w-5 h-5" />
                            <Input
                                type="text"
                                placeholder="Buscar soluções..."
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="pl-12 pr-4 h-12 w-full bg-white rounded-xl border-slate-200 focus-visible:ring-[#483434] font-semibold text-slate-700"
                            />
                        </div>
                    </div>

                    {/* Grid dos Serviços */}
                    {filteredServices.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {filteredServices.map((service, sIdx) => {
                                const IconComponent = service.icon;
                                // alternates: even = from left, odd = from right
                                const dir = sIdx % 2 === 0 ? 'left' : 'right';
                                return (
                                    <Reveal key={service.id} direction={dir} delay={Math.min((sIdx % 4) * 80, 240)}>
                                        <div
                                            className="bg-white border-2 border-[#483434]/25 hover:border-[#483434] shadow-md hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 p-6 rounded-2xl flex flex-col justify-between group h-full"
                                        >
                                            <div className="space-y-4">
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center border-2 ${service.color} group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300`}>
                                                    <IconComponent className="w-6 h-6" />
                                                </div>
                                                <h3 className="text-lg font-black text-slate-800 leading-snug group-hover:text-[#483434] transition-colors">
                                                    {service.title}
                                                </h3>
                                                <p className="text-slate-600 font-medium text-xs leading-relaxed">
                                                    {service.description}
                                                </p>
                                            </div>
                                            {/* green accent bar on bottom */}
                                            <div className="mt-4 h-0.5 w-0 bg-[#483434] rounded group-hover:w-full transition-all duration-500"></div>
                                        </div>
                                    </Reveal>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="text-center py-16 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                            <Users className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                            <h3 className="text-lg font-black text-slate-700">Nenhum serviço encontrado</h3>
                            <p className="text-slate-400 font-medium text-sm mt-1">Experimente mudar o filtro ou termo de busca.</p>
                        </div>
                    )}

                    {/* Banner de customização */}
                    <div className="mt-16 bg-gradient-to-r from-[#483434] to-[#3A2828] rounded-[2.5rem] p-8 md:p-12 text-white flex flex-col md:flex-row items-center justify-between gap-8 shadow-xl">
                        <div className="space-y-2 text-center md:text-left">
                            <h3 className="text-2xl md:text-3xl font-black text-[#FFF3E4]">
                                Cada serviço é customizado para sua realidade organizacional
                            </h3>
                            <p className="text-white/80 font-semibold text-sm">
                                Nossos consultores desenham projetos sob medida para atender exatamente aos gargalos do seu RH.
                            </p>
                        </div>
                        <Button
                            className="bg-[#6B4F4F] hover:bg-[#483434] text-white font-black h-14 px-8 rounded-xl text-lg flex items-center gap-2 transform active:scale-95 shadow-lg shadow-[#EED6C4]/20 flex-shrink-0"
                            onClick={scrollToContact}
                        >
                            Conheça Mais Detalhes <ArrowRight size={18} />
                        </Button>
                    </div>
                </div>
            </section>

            {/* Seção Sócias Fundadoras */}
            <section className="py-24 bg-slate-50 relative overflow-hidden">
                {/* decorative circles */}
                <div className="absolute -top-32 -right-32 w-96 h-96 bg-[#483434]/5 rounded-full pointer-events-none"></div>
                <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-[#EED6C4]/8 rounded-full pointer-events-none"></div>

                <div className="max-w-7xl mx-auto px-4">
                    <Reveal>
                        <div className="text-center max-w-3xl mx-auto mb-20 space-y-3">
                            <Badge className="bg-[#483434]/10 text-[#483434] border-none font-bold px-4 py-1">
                                Quem Somos
                            </Badge>
                            <h2 className="text-3xl md:text-5xl font-black text-slate-800 leading-tight">
                                Conheça Nossas Sócias Fundadoras
                            </h2>
                            <p className="text-slate-500 font-semibold text-lg">
                                Duas profissionais apaixonadas por transformar a gestão de pessoas de forma estratégica e humana
                            </p>
                        </div>
                    </Reveal>

                    <div className="flex flex-col gap-10">
                        {FOUNDERS.map((founder, index) => (
                            <Reveal key={index} direction={index % 2 === 0 ? 'left' : 'right'} delay={index * 120}>
                                <div className="bg-white rounded-[2.5rem] shadow-lg hover:shadow-2xl transition-all duration-500 overflow-hidden group">
                                    <div className="flex flex-col md:flex-row">

                                        {/* LEFT — Foto com overlay e badge */}
                                        <div className={`relative md:w-72 lg:w-80 flex-shrink-0 bg-gradient-to-br ${founder.gradient} overflow-hidden min-h-[320px] md:min-h-0`}>
                                            {/* photo */}
                                            {founder.photo && (
                                                <img
                                                    src={founder.photo}
                                                    alt={founder.name}
                                                    className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700"
                                                />
                                            )}
                                            {/* gradient overlay bottom */}
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent"></div>

                                            {/* name overlay on photo */}
                                            <div className="absolute bottom-0 left-0 right-0 p-6">
                                                <Badge className="bg-[#6B4F4F] text-white font-black border-none text-xs px-3 mb-2">
                                                    {founder.role}
                                                </Badge>
                                                <h3 className="text-2xl font-black text-white drop-shadow-md">{founder.name}</h3>
                                                <a
                                                    href={`https://wa.me/${founder.phoneClean}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="flex items-center gap-1.5 text-white/80 hover:text-white font-semibold text-sm mt-1.5 transition-colors"
                                                >
                                                    <Phone size={13} /> {founder.phone}
                                                </a>
                                            </div>

                                            {/* decorative top-right dot */}
                                            <div className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center">
                                                <Star size={14} className="text-[#EED6C4]" />
                                            </div>
                                        </div>

                                        {/* RIGHT — Informações */}
                                        <div className="flex-1 p-8 md:p-10 flex flex-col justify-between">
                                            <div className="space-y-6">
                                                <div>
                                                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                                                        <span className="inline-block w-6 h-0.5 bg-[#EED6C4] rounded"></span>
                                                        Formação & Expertise
                                                    </p>
                                                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                        {founder.expertise.map((item, idx) => (
                                                            <li
                                                                key={idx}
                                                                className="flex items-start gap-2 text-slate-700 font-medium text-sm leading-relaxed group/item"
                                                            >
                                                                <span className="mt-1.5 w-2 h-2 rounded-full bg-[#EED6C4] flex-shrink-0 group-hover/item:scale-125 transition-transform"></span>
                                                                <span>{item}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            </div>

                                            {/* CTA WhatsApp */}
                                            <div className="pt-6 mt-6 border-t border-slate-100">
                                                <a
                                                    href={`https://wa.me/${founder.phoneClean}?text=Olá%20${encodeURIComponent(founder.name)},%20vim%20pelo%20portal%20da%20SkillSet%20e%20gostaria%20de%20conversar%20sobre%20as%20soluções%20B2B%20para%20minha%20empresa.`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-2.5 bg-[#483434] hover:bg-[#3A2828] text-white px-7 py-3.5 rounded-xl font-black text-sm transition-all active:scale-95 shadow-md shadow-[#483434]/15 hover:shadow-lg hover:-translate-y-0.5"
                                                >
                                                    <MessageSquare size={16} /> Falar com {founder.name.split(' ')[0]} no WhatsApp
                                                </a>
                                            </div>
                                        </div>

                                    </div>
                                </div>
                            </Reveal>
                        ))}
                    </div>
                </div>
            </section>

            {/* Contador Estatístico de Destaque — números animados */}
            <section className="bg-gradient-to-r from-[#483434] to-[#3A2828] text-white py-20 relative overflow-hidden">
                <div className="absolute inset-0 pointer-events-none opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 20% 50%, #EED6C4 0%, transparent 50%), radial-gradient(circle at 80% 50%, #FFF3E4 0%, transparent 40%)' }}></div>
                {/* Linha decorativa animada */}
                <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#EED6C4]/60 to-transparent"></div>
                <div className="max-w-7xl mx-auto px-4 relative">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-4 text-center">

                        <Reveal direction="far-left" delay={0}>
                            <div className="space-y-3 group cursor-default py-4">
                                <p className="text-[#EED6C4] text-6xl md:text-7xl font-black tabular-nums group-hover:scale-110 transition-transform duration-300">
                                    2024
                                </p>
                                <p className="text-white/80 font-bold uppercase tracking-widest text-xs md:text-sm">Ano de Fundação</p>
                                <div className="mx-auto h-0.5 w-0 bg-[#EED6C4] group-hover:w-16 transition-all duration-500 rounded"></div>
                            </div>
                        </Reveal>

                        <Reveal direction="up" delay={200}>
                            <div className="space-y-3 border-y md:border-y-0 md:border-x border-white/10 py-8 md:py-4 group cursor-default">
                                <p className="text-[#EED6C4] text-6xl md:text-7xl font-black tabular-nums group-hover:scale-110 transition-transform duration-300">
                                    <CountUp target={2} duration={1200} />
                                </p>
                                <p className="text-white/80 font-bold uppercase tracking-widest text-xs md:text-sm">Sócias Fundadoras</p>
                                <div className="mx-auto h-0.5 w-0 bg-[#EED6C4] group-hover:w-16 transition-all duration-500 rounded"></div>
                            </div>
                        </Reveal>

                        <Reveal direction="far-right" delay={0}>
                            <div className="space-y-3 group cursor-default py-4">
                                <p className="text-[#EED6C4] text-6xl md:text-7xl font-black tabular-nums group-hover:scale-110 transition-transform duration-300">
                                    <CountUp target={16} duration={1500} />
                                </p>
                                <p className="text-white/80 font-bold uppercase tracking-widest text-xs md:text-sm">Serviços Oferecidos</p>
                                <div className="mx-auto h-0.5 w-0 bg-[#EED6C4] group-hover:w-16 transition-all duration-500 rounded"></div>
                            </div>
                        </Reveal>

                    </div>
                </div>
            </section>

            {/* Contact / Lead Generation Section */}
            <section id="contato" className="py-24 bg-white relative">
                <div className="max-w-7xl mx-auto px-4">
                    <div className="bg-[#483434] rounded-[3rem] p-8 md:p-16 relative overflow-hidden shadow-2xl">
                        <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-white/[0.03] rounded-full -mr-[200px] -mt-[200px] pointer-events-none"></div>
                        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-black/[0.05] rounded-full -ml-20 -mb-20 pointer-events-none"></div>

                        <div className="grid lg:grid-cols-12 gap-16 relative z-10">
                            {/* Dados corporativos do contato */}
                            <div className="lg:col-span-5 text-white space-y-8 flex flex-col justify-center">
                                <div>
                                    <Badge className="bg-[#EED6C4]/30 text-[#FFF3E4] border-none font-bold px-3 py-1 mb-4 uppercase tracking-wider">
                                        Vamos Conversar?
                                    </Badge>
                                    <h2 className="text-3xl md:text-5xl font-black leading-tight mb-4">
                                        Pronto para escalar seu time?
                                    </h2>
                                    <p className="text-white/80 font-semibold text-md leading-relaxed">
                                        Entre em contato conosco e descubra como podemos transformar sua gestão de pessoas. Deixe suas informações ou fale conosco diretamente nos nossos canais oficiais.
                                    </p>
                                </div>

                                <div className="space-y-5 pt-4">
                                    <a
                                        href="mailto:comercial@skillsetconsultoria.com"
                                        className="flex items-center gap-4 hover:translate-x-1.5 transition-transform group"
                                    >
                                        <div className="w-11 h-11 rounded-lg bg-white/10 flex items-center justify-center text-[#EED6C4] group-hover:bg-[#EED6C4] group-hover:text-[#483434] transition-colors">
                                            <Mail size={20} />
                                        </div>
                                        <div>
                                            <p className="text-white/50 text-xs font-black uppercase tracking-widest">E-mail</p>
                                            <p className="text-white font-bold text-sm md:text-md">comercial@skillsetconsultoria.com</p>
                                        </div>
                                    </a>

                                    <div className="flex items-start gap-4">
                                        <div className="w-11 h-11 rounded-lg bg-white/10 flex items-center justify-center text-[#EED6C4] mt-1">
                                            <Phone size={20} />
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-white/50 text-xs font-black uppercase tracking-widest">WhatsApp</p>
                                            <p className="text-white font-bold text-sm md:text-md">
                                                <a href="https://wa.me/5565999657930" target="_blank" rel="noopener noreferrer" className="hover:text-[#EED6C4] transition">(65) 99965-7930</a>
                                            </p>
                                            <p className="text-white font-bold text-sm md:text-md">
                                                <a href="https://wa.me/5565981168635" target="_blank" rel="noopener noreferrer" className="hover:text-[#EED6C4] transition">(65) 98116-8635</a>
                                            </p>
                                        </div>
                                    </div>

                                    <a
                                        href="https://maps.google.com/?q=Rua+Marechal+Deodoro,+834,+Centro,+Amambai+-+MS"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-start gap-4 hover:translate-x-1.5 transition-transform group"
                                    >
                                        <div className="w-11 h-11 rounded-lg bg-white/10 flex items-center justify-center text-[#EED6C4] group-hover:bg-[#EED6C4] group-hover:text-[#483434] transition-colors mt-1">
                                            <MapPin size={20} />
                                        </div>
                                        <div>
                                            <p className="text-white/50 text-xs font-black uppercase tracking-widest">Endereço</p>
                                            <p className="text-white font-bold text-sm md:text-md leading-relaxed">
                                                Rua Marechal Deodoro, 834, Centro<br />
                                                Amambai - MS, CEP 79950-000
                                            </p>
                                        </div>
                                    </a>
                                </div>
                            </div>

                            {/* Formulário */}
                            <div className="lg:col-span-7">
                                <Card className="bg-white rounded-[2.5rem] shadow-xl border-none p-8 md:p-10">
                                    {successFeedback ? (
                                        <div className="h-full flex flex-col items-center justify-center text-center space-y-4 min-h-[400px] animate-in zoom-in duration-300">
                                            <div className="w-20 h-20 bg-green-50 text-green-500 rounded-full flex items-center justify-center mb-4">
                                                <ShieldCheck size={40} />
                                            </div>
                                            <h3 className="text-2xl font-black text-slate-800">Mensagem Enviada!</h3>
                                            <p className="text-slate-500 font-bold pb-8">
                                                Agradecemos o interesse. Um de nossos consultores entrará em contato em breve para conversar sobre sua gestão de pessoas.
                                            </p>
                                        </div>
                                    ) : (
                                        <form onSubmit={handleSubmit} className="space-y-6">
                                            <div className="space-y-4">
                                                <div className="space-y-2">
                                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest pl-1">Seu Nome *</label>
                                                    <Input required name="nome" value={formData.nome} onChange={handleChange} className="h-12 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-[#483434] font-semibold text-slate-700 placeholder:text-slate-300" placeholder="Nome Completo" />
                                                </div>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest pl-1">Seu E-mail *</label>
                                                        <Input required type="email" name="email" value={formData.email} onChange={handleChange} className="h-12 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-[#483434] font-semibold text-slate-700 placeholder:text-slate-300" placeholder="voce@empresa.com" />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest pl-1">Seu Telefone</label>
                                                        <Input name="telefone" value={formData.telefone} onChange={handleChange} className="h-12 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-[#483434] font-semibold text-slate-700 placeholder:text-slate-300" placeholder="(00) 00000-0000" />
                                                    </div>
                                                </div>
                                                <div className="space-y-2">
                                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest pl-1">Sua Empresa</label>
                                                    <Input name="empresa" value={formData.empresa} onChange={handleChange} className="h-12 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-[#483434] font-semibold text-slate-700 placeholder:text-slate-300" placeholder="Nome da sua organização" />
                                                </div>
                                                <div className="space-y-2">
                                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest pl-1">Sua Mensagem *</label>
                                                    <textarea
                                                        required
                                                        name="mensagem"
                                                        value={formData.mensagem}
                                                        onChange={handleChange}
                                                        className="w-full min-h-[120px] p-4 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#483434] focus:border-transparent font-semibold text-slate-700 text-sm resize-none placeholder:text-slate-300"
                                                        placeholder="Como a Apto pode ajudar a transformar sua gestão de pessoas e recrutamento?"
                                                    />
                                                </div>
                                            </div>
                                            <Button
                                                disabled={isSubmitting}
                                                className="w-full h-14 bg-[#483434] hover:bg-[#3A2828] text-white font-black rounded-xl text-lg transition-all active:scale-98 shadow-lg shadow-[#483434]/20 flex items-center justify-center gap-2"
                                            >
                                                {isSubmitting ? 'Enviando...' : (
                                                    <>Enviar Mensagem <Send size={18} /></>
                                                )}
                                            </Button>
                                        </form>
                                    )}
                                </Card>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="bg-[#483434] pt-20 pb-10 text-[#FFF3E4]/70 border-t border-[#6B4F4F]">
                <div className="max-w-7xl mx-auto px-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
                        <div className="space-y-6">
                            <div className="h-10 w-[170px] overflow-hidden flex items-center">
                                <img
                                    src="/logo-white.png"
                                    alt="Apto"
                                    className="w-full h-full object-contain object-left"
                                />
                            </div>
                            <p className="text-sm leading-relaxed text-white/80 font-medium">
                                Apto - Plataforma Inteligente de Recrutamento & Seleção.<br />
                                Transformando desafios em soluções reais. Conectando os melhores talentos às empresas que ousam crescer.
                            </p>
                        </div>

                        <div>
                            <h4 className="text-white font-black uppercase tracking-wider text-xs mb-6 pl-0.5">Links Rápidos</h4>
                            <ul className="space-y-4 text-sm font-semibold">
                                <li><button onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})} className="hover:text-white transition duration-150">Home</button></li>
                                <li><Link to="/vagas" className="hover:text-white transition duration-150">Vagas</Link></li>
                                <li><Link to="/para-empresas" className="hover:text-white text-white/95 transition duration-150">Para Empresas</Link></li>
                                <li><a href="#" className="hover:text-white transition duration-150">Blog</a></li>
                            </ul>
                        </div>

                        <div>
                            <h4 className="text-white font-black uppercase tracking-wider text-xs mb-6 pl-0.5">Serviços</h4>
                            <ul className="space-y-4 text-sm font-semibold">
                                <li><a href="#solucoes" onClick={scrollToServices} className="hover:text-white transition duration-150">Nossos Serviços</a></li>
                                <li><a href="#contato" onClick={scrollToContact} className="hover:text-white transition duration-150">Entre em Contato</a></li>
                                <li><a href="#" className="hover:text-white transition duration-150">Sobre Nós</a></li>
                            </ul>
                        </div>

                        <div className="space-y-4">
                            <h4 className="text-white font-black uppercase tracking-wider text-xs mb-6 pl-0.5">Contato</h4>
                            <ul className="space-y-4 text-sm font-semibold text-white/85">
                                <li className="flex items-center gap-2">
                                    <Mail size={16} className="text-[#EED6C4]" />
                                    <a href="mailto:comercial@skillsetconsultoria.com" className="hover:text-white transition">comercial@skillsetconsultoria.com</a>
                                </li>
                                <li className="flex items-start gap-2">
                                    <Phone size={16} className="text-[#EED6C4] flex-shrink-0 mt-0.5" />
                                    <div className="flex flex-col gap-1">
                                        <a href="https://wa.me/5565999657930" target="_blank" rel="noopener noreferrer" className="hover:text-white transition">(65) 99965-7930 (WhatsApp)</a>
                                        <a href="https://wa.me/5565981168635" target="_blank" rel="noopener noreferrer" className="hover:text-white transition">(65) 98116-8635 (WhatsApp)</a>
                                    </div>
                                </li>
                                <li className="flex items-start gap-2">
                                    <MapPin size={16} className="text-[#EED6C4] flex-shrink-0 mt-0.5" />
                                    <span>Rua Marechal Deodoro, 834, Centro, Amambai - MS</span>
                                </li>
                            </ul>
                        </div>
                    </div>

                    <div className="pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-6 text-xs font-semibold">
                        <div className="flex gap-8">
                            <Link to="/termos-de-uso" className="hover:text-white transition duration-150">Termos de Uso</Link>
                            <Link to="/aviso-privacidade" className="hover:text-white transition duration-150">Aviso de Privacidade (LGPD)</Link>
                        </div>
                        <p>© 2026 Apto. Todos os direitos reservados.</p>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default PortalEmpresas;

