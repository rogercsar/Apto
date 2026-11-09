import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Briefcase, 
  MapPin, 
  Clock, 
  Search, 
  Loader2, 
  ChevronRight, 
  Filter, 
  Globe, 
  Building2, 
  DollarSign,
  Heart,
  Calendar,
  Layers,
  GraduationCap,
  UserCircle
} from 'lucide-react';
import { usePublicVagas } from '@/hooks/usePublicVagas';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import logoSkillset from '@/assets/_ 8@300x.png';
import bannerPortalVagas from '@/assets/unnamed.jpg';
import { getAnyAccessToken } from '@/lib/tokenStorage';
import GoogleTranslate from '@/components/GoogleTranslate';

// Cores e Labels seguindo a identidade do projeto
const STATUS_COLORS = {
  'ABERTA': 'bg-[#483434]/10 text-[#483434]',
  'URGENTE': 'bg-rose-100 text-rose-700',
  'REMOTA': 'bg-sky-100 text-sky-700',
  'default': 'bg-slate-100 text-slate-700'
};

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
              <Button variant="ghost" onClick={() => navigate('/portal-candidato/login')} className="font-bold text-white hover:bg-white/10 hover:text-white">Entrar</Button>
              <Button onClick={() => navigate('/portal-candidato/registro')} className="bg-[#EED6C4] hover:bg-[#dfc5b2] text-[#483434] font-bold px-6 rounded-xl shadow-sm">Cadastre-se</Button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

const JobCard = ({ job }) => {
  return (
    <article 
      className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-[#483434]/30 hover:shadow-xl hover:shadow-[#483434]/5 transition-all duration-300 group flex flex-col h-full relative overflow-hidden"
      itemScope
      itemType="https://schema.org/JobPosting"
    >
      <div className="absolute top-0 right-0 w-24 h-24 bg-[#483434]/5 rounded-full blur-3xl -mr-12 -mt-12 opacity-0 group-hover:opacity-100 transition-opacity" />
      
      <header className="flex gap-4 items-start mb-4 relative z-10">
        <div className="w-14 h-14 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-center overflow-hidden shrink-0 group-hover:bg-white transition-colors">
          {job.logo ? (
            <img src={job.logo} alt={`Logo ${job.company || 'Apto'}`} className="w-full h-full object-contain" />
          ) : (
            <Building2 className="text-slate-300 w-7 h-7" />
          )}
        </div>
        <div className="flex-1">
          <h2 itemProp="title" className="font-bold text-lg text-slate-800 line-clamp-2 leading-tight group-hover:text-[#483434] transition-colors">
            {job.title}
          </h2>
          <p itemProp="hiringOrganization" itemScope itemType="https://schema.org/Organization" className="text-slate-500 text-sm font-medium mt-1 uppercase tracking-wider">
            <span itemProp="name">{job.razao_social || job.company || 'Apto'}</span>
          </p>
        </div>
        <button aria-label="Salvar vaga" className="text-slate-300 hover:text-rose-500 transition-colors">
          <Heart className="w-5 h-5" />
        </button>
      </header>

      <div className="flex flex-wrap gap-x-4 gap-y-2 text-slate-600 text-[13px] mb-4 relative z-10">
        <p className="flex items-center gap-1.5" itemProp="jobLocation" itemScope itemType="https://schema.org/Place">
          <MapPin className="w-3.5 h-3.5 text-[#483434]/70" /> 
          <span itemProp="address">{job.location || 'Cuiabá - MT'}</span>
        </p>
        <p className="flex items-center gap-1.5 font-bold text-[#483434]">
          <DollarSign className="w-3.5 h-3.5" /> 
          {(() => {
            const min = job.salaryMin;
            const max = job.salaryMax;
            if (!min && !max) return 'A combinar';
            const fmt = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
            if (min && max) return `${fmt(min)} - ${fmt(max)}`;
            if (min) return `Desde ${fmt(min)}`;
            if (max) return `Até ${fmt(max)}`;
            return 'A combinar';
          })()}
        </p>
        <p className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <time dateTime={job.createdAt ? new Date(job.createdAt).toISOString().split('T')[0] : ''}>
            {job.createdAt ? new Date(job.createdAt).toLocaleDateString('pt-BR') : 'Recente'}
          </time>
        </p>
      </div>

      <div className="flex flex-wrap gap-2 mb-6 relative z-10">
        {job.codigo && (
          <Badge variant="outline" className="border-[#483434]/30 text-[#483434] font-black px-3 py-0.5 uppercase tracking-wider text-[10px]">
            {job.codigo}
          </Badge>
        )}
        <Badge variant="secondary" className="bg-[#FFF3E4] text-[#483434] border border-[#EED6C4] font-medium capitalize px-3 py-0.5">{job.mode || 'Presencial'}</Badge>
        <Badge variant="secondary" className="bg-slate-100 text-slate-600 border-none capitalize px-3 py-0.5">{job.type || 'CLT'}</Badge>
        <Badge variant="secondary" className="bg-slate-100 text-slate-600 border-none capitalize px-3 py-0.5">{job.area || 'Geral'}</Badge>
      </div>

      {(() => {
        const isClosed = ['ENCERRADA', 'FECHADA', 'FINALIZADA', 'CANCELADA', 'CONCLUIDA', 'PAUSADA'].includes(String(job.status || '').toUpperCase())
        
        if (isClosed) return null;

        return (
          <Link 
            to={`/vagas/${job.slug || job.id}`} 
            title={`Ver detalhes da vaga de ${job.title} em ${job.location || 'Cuiabá'}`}
            className="mt-auto w-full group/btn relative overflow-hidden py-3 bg-[#483434] hover:bg-[#483434]/90 text-white text-center font-bold text-sm rounded-xl transition-all duration-300 shadow-md shadow-[#483434]/20 flex items-center justify-center gap-2"
          >
            <span>Ver detalhes da vaga</span>
            <ChevronRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
          </Link>
        )
      })()}
    </article>
  );
};

const PortalVagas = () => {
    const { jobs, loading } = usePublicVagas();
    const [searchTerm, setSearchTerm] = useState('');
    const [locationFilter, setLocationFilter] = useState('');
    const [sortOrder, setSortOrder] = useState('newest');
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 6;

    // Reset page to 1 when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, locationFilter, sortOrder]);

    // SEO: Dynamic title, meta description, canonical URL, Geo Tags & JSON-LD
    useEffect(() => {
        const vagasCount = jobs.length;
        document.title = 'Vagas de Emprego Brasil e Paraguai | Apto';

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

        setMeta('description', `Encontre ${vagasCount > 0 ? `${vagasCount} ` : ''}vagas de emprego abertas no Brasil e no Paraguai na Apto. Vagas atualizadas com salários, requisitos e inscrição simplificada.`);
        setMeta('keywords', 'vagas de emprego brasil e paraguai, vagas brasil, vagas paraguai, empregos brasil, empregos paraguai, trabalhe conosco, recrutamento e selecao, apto, apto talent');
        setMeta('robots', 'index, follow');

        setMetaOG('og:title', 'Vagas de Emprego Brasil e Paraguai | Apto');
        setMetaOG('og:description', `Explore oportunidades de carreira e vagas abertas no Brasil e no Paraguai na Apto.`);
        setMetaOG('og:type', 'website');
        setMetaOG('og:url', window.location.href);
        setMetaOG('og:site_name', 'Apto');

        // Canonical
        let canonical = document.querySelector('link[rel="canonical"]');
        if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical); }
        canonical.href = `${window.location.origin}/vagas`;

        return () => {
            document.title = 'Apto';
        };
    }, [jobs.length]);

    // SEO: JSON-LD structured data (WebSite + BreadcrumbList + ItemList)
    useEffect(() => {
        // Remove any previous job-listing LD+JSON
        document.querySelectorAll('script[data-seo-portal]').forEach(el => el.remove());

        const origin = window.location.origin;

        const websiteSchema = {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'SkillSet Talent - Portal de Vagas',
            url: origin,
            description: 'Portal de vagas de emprego e recrutamento especializado no Brasil e no Paraguai.',
            publisher: {
                '@type': 'Organization',
                name: 'SkillSet Consultoria e Tecnologia',
                url: 'https://skillsetconsultoria.com.br'
            },
            potentialAction: {
                '@type': 'SearchAction',
                target: `${origin}/vagas?q={search_term_string}`,
                'query-input': 'required name=search_term_string'
            }
        };

        const breadcrumbSchema = {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                {
                    '@type': 'ListItem',
                    position: 1,
                    name: 'SkillSet Consultoria',
                    item: 'https://skillsetconsultoria.com.br'
                },
                {
                    '@type': 'ListItem',
                    position: 2,
                    name: 'Vagas de Emprego',
                    item: `${origin}/vagas`
                }
            ]
        };

        const itemListSchema = {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: 'Vagas de Emprego em Destaque - SkillSet Talent',
            description: 'Lista de oportunidades de emprego abertas no Brasil e no Paraguai',
            numberOfItems: jobs.length,
            itemListElement: jobs.slice(0, 30).map((job, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                url: `${origin}/vagas/${job.slug || job.id}`,
                name: job.title
            }))
        };

        const injectLD = (schema, id) => {
            const script = document.createElement('script');
            script.type = 'application/ld+json';
            script.setAttribute('data-seo-portal', id);
            script.textContent = JSON.stringify(schema);
            document.head.appendChild(script);
        };

        injectLD(websiteSchema, 'website');
        injectLD(breadcrumbSchema, 'breadcrumb');
        if (jobs.length > 0) injectLD(itemListSchema, 'itemlist');

        return () => {
            document.querySelectorAll('script[data-seo-portal]').forEach(el => el.remove());
        };
    }, [jobs]);

    // Filter jobs
    const filteredJobs = jobs.filter(job => {
        const title = job.title || '';
        const description = job.description || '';
        const company = job.company || '';
        const razaoSocial = job.razao_social || '';
        const location = job.location || '';
        const status = job.status || '';

        const matchesSearch = title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            company.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            razaoSocial.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesLocation = location.toLowerCase().includes(locationFilter.toLowerCase());
        const isActive = !['ENCERRADA', 'FECHADA', 'FINALIZADA', 'CANCELADA', 'CONCLUIDA', 'PAUSADA'].includes(status.toUpperCase());
        return matchesSearch && matchesLocation && isActive;
    }).sort((a, b) => {
        const dateA = new Date(a.createdAt || 0);
        const dateB = new Date(b.createdAt || 0);
        return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
    });

    const totalPages = Math.ceil(filteredJobs.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = filteredJobs.slice(indexOfFirstItem, indexOfLastItem);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="text-center space-y-4">
                    <Loader2 className="animate-spin text-[#483434] mx-auto" size={40} />
                    <p className="text-slate-500 font-medium animate-pulse">Carregando oportunidades...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col font-sans" itemScope itemType="https://schema.org/WebPage">
            <Navbar />

            {/* Hero Section */}
            <header className="relative w-full h-[320px] md:h-[450px] overflow-hidden">
              <div className="absolute inset-0 bg-[#483434]/40 z-10" />
              <div className="absolute inset-0 bg-black/40 z-20 md:bg-black/50" />
              <div
                className="absolute inset-0 w-full h-full overflow-hidden"
                style={{
                  top: 0,
                  height: '100%',
                  '--cut-top': '0px',
                  '--cut-top-md': '-120px',
                  '--cut-height': '100%',
                  '--cut-height-md': 'calc(100% + 120px)'
                }}
              >
                <style>{`
                  @media (min-width: 768px) {
                    .banner-cut {
                      top: var(--cut-top-md) !important;
                      height: var(--cut-height-md) !important;
                    }
                  }
                  @media (max-width: 767px) {
                    .banner-cut {
                      top: var(--cut-top) !important;
                      height: var(--cut-height) !important;
                    }
                  }
                `}</style>
                <img
                  src={bannerPortalVagas}
                  alt="Vagas de emprego abertas no Brasil e Paraguai"
                  className="w-full h-full object-cover object-top banner-cut"
                  style={{ position: 'absolute', top: 0, left: 0 }}
                />
              </div>
              <div className="max-w-7xl mx-auto px-4 h-full flex flex-col justify-center relative z-20">
                <div className="max-w-3xl text-white space-y-4">
                  <h1 className="text-3xl md:text-5xl lg:text-6xl font-black leading-tight drop-shadow-md">
                    Vagas de Emprego <br />
                    <span className="text-[#EED6C4]">Brasil e Paraguai</span>
                  </h1>
                  <p className="text-base md:text-xl font-medium opacity-95 drop-shadow-sm max-w-2xl">
                    Descubra oportunidades selecionadas pela <strong>SkillSet Consultoria</strong> no Brasil e no Paraguai. Conecte-se diretamente com as melhores empresas.
                  </p>
                </div>
              </div>
            </header>

            {/* Search Floating Card */}
            <div className="max-w-7xl w-full mx-auto px-4 -mt-10 md:-mt-14 relative z-30">
                <Card className="shadow-2xl border-none p-4 md:p-8 bg-white/95 backdrop-blur-md rounded-2xl">
                    <form onSubmit={(e) => e.preventDefault()} className="flex flex-col md:flex-row gap-4">
                        <div className="flex-1 flex flex-col gap-2">
                            <label className="text-xs font-bold uppercase text-slate-400 tracking-widest pl-1">O que você busca?</label>
                            <div className="relative group">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-hover:text-[#483434] transition-colors" size={20} />
                                <Input 
                                    className="h-14 pl-12 bg-slate-50 border-slate-100 rounded-xl focus-visible:ring-[#483434] text-base font-medium transition-all"
                                    placeholder="Cargo, palavra-chave ou empresa"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>
                        <div className="md:w-1/3 flex flex-col gap-2">
                            <label className="text-xs font-bold uppercase text-slate-400 tracking-widest pl-1">Onde procura?</label>
                            <div className="relative group">
                                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-hover:text-[#483434] transition-colors" size={20} />
                                <Input 
                                    className="h-14 pl-12 bg-slate-50 border-slate-100 rounded-xl focus-visible:ring-[#483434] text-base font-medium transition-all"
                                    placeholder="Cidade ou Estado"
                                    value={locationFilter}
                                    onChange={(e) => setLocationFilter(e.target.value)}
                                />
                            </div>
                        </div>
                        <Button className="md:h-14 h-14 px-10 bg-[#483434] hover:bg-[#483434]/90 text-white font-bold text-lg rounded-xl shadow-lg shadow-[#483434]/20 md:mt-6 transition-all active:scale-95">
                            Buscar vagas
                        </Button>
                    </form>
                </Card>
            </div>

            <main className="max-w-7xl mx-auto px-4 w-full py-16" role="main" aria-label="Lista de vagas de emprego">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-10">
                    <div>
                        <h2 className="text-2xl font-black text-slate-800 flex items-center gap-3">
                            <Layers className="text-[#483434]" />
                            Vagas em destaque
                        </h2>
                        <p className="text-slate-500 font-medium mt-1">Encontramos <span className="text-[#483434] font-bold">{filteredJobs.length}</span> oportunidades para o seu perfil.</p>
                    </div>

                    <div className="flex items-center gap-4 text-sm font-bold text-slate-600">
                        <span className="opacity-60">Ordenar por:</span>
                        <select 
                            className="bg-transparent border-b-2 border-slate-200 pb-1 focus:border-[#483434] outline-none transition cursor-pointer"
                            value={sortOrder}
                            onChange={(e) => setSortOrder(e.target.value)}
                        >
                            <option value="newest">Mais recentes</option>
                            <option value="oldest">Mais antigas</option>
                        </select>
                        <Button variant="outline" size="sm" className="hidden border-slate-200 rounded-lg gap-2 text-slate-600 font-bold">
                            Filtros <Filter size={14} />
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-2 gap-6">
                    {currentItems.map((job) => (
                        <JobCard key={job.id} job={job} />
                    ))}
                </div>

                {totalPages > 1 && (
                    <div className="flex justify-center items-center gap-2 mt-12">
                        <Button 
                            variant="outline"
                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                            disabled={currentPage === 1}
                            className="h-10 w-10 p-0 rounded-xl border-slate-200 text-slate-600 disabled:opacity-50 hover:bg-slate-50 transition"
                        >
                            &lt;
                        </Button>
                        
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                            <Button
                                key={page}
                                onClick={() => setCurrentPage(page)}
                                className={`h-10 w-10 rounded-xl font-bold transition ${
                                    currentPage === page 
                                        ? "bg-[#483434] text-white hover:bg-[#483434]/90" 
                                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                                }`}
                            >
                                {page}
                            </Button>
                        ))}

                        <Button 
                            variant="outline"
                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                            disabled={currentPage === totalPages}
                            className="h-10 w-10 p-0 rounded-xl border-slate-200 text-slate-600 disabled:opacity-50 hover:bg-slate-50 transition"
                        >
                            &gt;
                        </Button>
                    </div>
                )}

                {filteredJobs.length === 0 && (
                  <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-300">
                      <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
                        <Search className="text-slate-300" size={32} />
                      </div>
                      <h3 className="text-xl font-bold text-slate-800 mb-2">Poxa, não encontramos nada...</h3>
                      <p className="text-slate-500 mb-6">Tente usar palavras-chave mais genéricas ou limpar os filtros.</p>
                      <Button 
                        variant="outline" 
                        onClick={() => { setSearchTerm(''); setLocationFilter(''); }}
                        className="rounded-xl border-[#483434] text-[#483434] font-bold hover:bg-[#483434]/5"
                      >
                        Limpar todos os filtros
                      </Button>
                  </div>
                )}
            </main>

            {/* Footer */}
            <footer className="bg-[#483434] pt-20 pb-10 text-white/70">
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
                      Plataforma inteligente de Recrutamento, Seleção e Gestão de Pessoas em todo o Brasil.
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
                    <span className="text-[#EED6C4]">Apto Tecnologia</span>
                    <Link to="/termos-de-uso" className="hover:text-[#EED6C4] transition font-semibold">Termos de Uso</Link>
                    <Link to="/aviso-privacidade" className="hover:text-[#EED6C4] transition font-semibold">Aviso de Privacidade (LGPD)</Link>
                  </div>
                  <p>© 2026 Apto. Todos os direitos reservados.</p>
                </div>
              </div>
            </footer>
        </div>
    );
};

export default PortalVagas;

