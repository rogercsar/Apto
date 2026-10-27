import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { 
  FileText, ArrowLeft, Printer, ShieldCheck, Mail, Building2, 
  MapPin, Clock, CheckCircle2, ChevronRight, Lock, ExternalLink 
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import GoogleTranslate from '@/components/GoogleTranslate'
import termosData from '@/data/termosData.json'
import logoSkillset from '@/assets/_ 8@300x.png'

export default function TermosDeUso() {
  const navigate = useNavigate()
  const [activeSection, setActiveSection] = useState(termosData.sections[0]?.id || '')

  const scrollTo = (id) => {
    setActiveSection(id)
    const element = document.getElementById(id)
    if (element) {
      const yOffset = -90
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset
      window.scrollTo({ top: y, behavior: 'smooth' })
    }
  }

  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans selection:bg-[#483434]/20">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#483434] border-b border-[#3A2828] shadow-sm print:hidden">
        <div className="max-w-7xl mx-auto px-4 h-16 md:h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => navigate(-1)} 
              className="gap-2 text-white hover:bg-white/10 hover:text-white rounded-xl"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Voltar</span>
            </Button>
            <Link to="/vagas" className="flex items-center gap-2">
              <div className="h-10 md:h-11 w-[150px] md:w-[170px] overflow-hidden flex items-center">
                <img src="/logo-white.png" alt="Apto" className="w-full h-full object-contain object-left" />
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <GoogleTranslate />
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="hidden md:flex items-center gap-2 rounded-xl border-white/25 text-white hover:bg-white/10 font-semibold text-xs"
            >
              <Printer className="w-4 h-4 text-white/80" />
              Imprimir
            </Button>
            <Link to="/aviso-privacidade">
              <Button
                variant="outline"
                size="sm"
                className="hidden sm:flex items-center gap-1.5 rounded-xl border-white/30 bg-white/10 text-white hover:bg-white/20 font-bold text-xs"
              >
                <ShieldCheck className="w-4 h-4" />
                Aviso de Privacidade
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <div className="bg-gradient-to-br from-[#483434] via-[#3A2828] to-[#251B1B] text-white py-12 md:py-16 px-4">
        <div className="max-w-5xl mx-auto text-center space-y-4">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <Badge className="bg-white/15 text-white hover:bg-white/20 border-white/20 px-3 py-1 text-xs uppercase tracking-wider font-bold">
              Documento Oficial
            </Badge>
            <Badge className="bg-[#6B4F4F] text-white hover:bg-[#483434] border-none px-3 py-1 text-xs font-black">
              Versão 1.0 • Vigência: 01/07/2026
            </Badge>
          </div>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight drop-shadow-sm">
            {termosData.title}
          </h1>
          <p className="text-base md:text-lg text-white/90 font-medium max-w-2xl mx-auto">
            {termosData.subtitle}
          </p>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 py-8 md:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Sidebar / Sumário de Navegação (Desktop) */}
          <aside className="hidden lg:block lg:col-span-4 sticky top-28 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 max-h-[calc(100vh-140px)] overflow-y-auto print:hidden">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <FileText className="w-4 h-4 text-[#483434]" />
              <h2 className="text-sm font-black text-slate-800 uppercase tracking-wider">Índice dos Termos</h2>
            </div>
            <nav className="space-y-1">
              {termosData.sections.map((sec) => (
                <button
                  key={sec.id}
                  onClick={() => scrollTo(sec.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-between ${
                    activeSection === sec.id
                      ? 'bg-[#483434] text-white shadow-xs font-bold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="truncate pr-2">{sec.title}</span>
                  <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${activeSection === sec.id ? 'text-white' : 'text-slate-300'}`} />
                </button>
              ))}
            </nav>
            <div className="pt-3 border-t border-slate-100">
              <Link to="/aviso-privacidade" className="text-xs font-bold text-[#483434] hover:underline flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Ver Aviso de Privacidade
              </Link>
            </div>
          </aside>

          {/* Conteúdo Principal dos Termos */}
          <main className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10 space-y-10">
            {/* Introdução */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center gap-2 text-[#483434] font-black text-xs uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                Declaração e Ciência
              </div>
              {termosData.intro.map((p, idx) => (
                <p key={idx} className="text-sm md:text-base text-slate-700 leading-relaxed font-medium">
                  {p}
                </p>
              ))}
            </div>

            {/* Quadro Identificação da Empresa */}
            <Card className="rounded-2xl border border-[#483434]/20 bg-gradient-to-br from-[#483434]/5 to-transparent">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#483434]/10 flex items-center justify-center text-[#483434]">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-slate-800 text-sm md:text-base">SKILLSET CONSULTORIA EM GESTAO DE PESSOAS LTDA.</h3>
                    <p className="text-xs text-slate-500 font-semibold">CNPJ: 55.823.237/0001-64</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs text-slate-600">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#483434] shrink-0 mt-0.5" />
                    <span>RUA MARECHAL DEODORO, Nº 834, SALA 1, CENTRO – AMAMBAI/MS – CEP 79.990-061</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Mail className="w-4 h-4 text-[#483434] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-700">Canal de Privacidade:</p>
                      <a href="mailto:privacidade@skillsetconsultoria.com" className="text-[#483434] font-bold hover:underline">
                        privacidade@skillsetconsultoria.com
                      </a>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Seções Cláusula por Cláusula */}
            <div className="space-y-8 divide-y divide-slate-100">
              {termosData.sections.map((sec) => (
                <section key={sec.id} id={sec.id} className="pt-8 first:pt-0 space-y-4 scroll-mt-28">
                  <h2 className="text-lg md:text-xl font-black text-slate-800 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#483434] inline-block" />
                    {sec.title}
                  </h2>
                  <div className="space-y-3">
                    {sec.paragraphs.map((par, pIdx) => {
                      // Destaques contextuais de cláusulas importantes
                      const isHighlight = par.includes('exclusão da sua conta') || par.includes('3 (três) anos') || par.includes('10 (dez) dias') || par.includes('14 (quatorze) anos');
                      return (
                        <p 
                          key={pIdx} 
                          className={`text-sm md:text-base leading-relaxed ${
                            isHighlight 
                              ? 'p-3.5 bg-amber-50/70 border-l-4 border-amber-500 text-amber-950 rounded-r-xl font-semibold' 
                              : 'text-slate-600 font-normal'
                          }`}
                        >
                          {par}
                        </p>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            {/* Rodapé Interno com Direitos e Links */}
            <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
              <Link to="/aviso-privacidade">
                <Button className="bg-[#483434] hover:bg-[#3A2828] text-white font-bold rounded-xl text-xs px-6 h-11">
                  Ler o Aviso de Privacidade Completo
                </Button>
              </Link>
              <Button 
                variant="ghost" 
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="text-xs text-slate-500 hover:text-slate-800 font-bold"
              >
                Voltar ao Topo ↑
              </Button>
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
