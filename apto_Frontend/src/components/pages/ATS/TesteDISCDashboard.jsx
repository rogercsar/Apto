import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowLeft, User, Printer, AlertTriangle } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';

// Imports Modulares do DISC
import { ADJETIVO_PARA_FATOR, DISC_CONFIG } from './disc/constants';
import { exportDISCReport } from './disc/helpers/printReport';
import ApuracaoTab from './disc/components/ApuracaoTab';
import ScoresTab from './disc/components/ScoresTab';
import AdjetivosTab from './disc/components/AdjetivosTab';
import SinteseTab from './disc/components/SinteseTab';
import GraficosTab from './disc/components/GraficosTab';
import RespostasTab from './disc/components/RespostasTab';

export default function TesteDISCDashboard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [candidato, setCandidato] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const res = await api.getCandidato(id);
        setCandidato(res);
      } catch (error) {
        toast.error('Erro ao carregar dados do candidato');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [id]);

  // Cálculos Derivados (Fatores, GAP, Esforço)
  const stats = useMemo(() => {
    if (!candidato?.teste_comportamental) return null;
    
    let raw = {};
    try {
      raw = typeof candidato.teste_comportamental === 'string' 
        ? JSON.parse(candidato.teste_comportamental) 
        : candidato.teste_comportamental;
    } catch (e) { return null; }

    const calcPoints = (lista) => {
      const p = { D: 0, I: 0, S: 0, C: 0, total: lista?.length || 0 };
      lista?.forEach(adj => {
        const fator = ADJETIVO_PARA_FATOR[adj];
        if (fator) p[fator]++;
      });
      return p;
    };

    const adaptado = calcPoints(raw.parte1);
    const natural = calcPoints(raw.parte2);

    const percent = (pts, total) => total > 0 ? Math.round((pts / total) * 100) : 0;

    const factors = ['D', 'I', 'S', 'C'].map(f => {
      const pAdapt = percent(adaptado[f], adaptado.total);
      const pNat = percent(natural[f], natural.total);
      const gap = pAdapt - pNat;
      
      let esforço = "Baixo";
      let corEsforço = "text-green-600";
      if (Math.abs(gap) > 15) { esforço = "Alto"; corEsforço = "text-red-600"; }
      else if (Math.abs(gap) > 7) { esforço = "Moderado"; corEsforço = "text-yellow-600"; }

      return {
        key: f,
        label: DISC_CONFIG[f].label,
        ptsAdapt: adaptado[f],
        ptsNat: natural[f],
        percAdapt: pAdapt,
        percNat: pNat,
        gap,
        esforço,
        corEsforço
      };
    });

    // Síntese
    const sortedNat = [...factors].sort((a, b) => b.percNat - a.percNat);
    const predominante = sortedNat[0];
    const secundario = sortedNat[1];
    const estilo = `${predominante.label} - ${secundario.label}`;

    // Adjetivos Dissonantes
    const dissonancias = (raw.parte1 || []).filter(x => !(raw.parte2 || []).includes(x))
      .concat((raw.parte2 || []).filter(x => !(raw.parte1 || []).includes(x)));

    return { 
      factors, 
      adaptado, 
      natural, 
      estilo, 
      predominante, 
      secundario,
      raw,
      dissonancias
    };
  }, [candidato]);

  const handleExportReport = () => {
    exportDISCReport(candidato, stats);
  };

  if (loading) return <div className="flex items-center justify-center h-screen bg-slate-50">Carregando...</div>;
  if (!candidato) return <div className="p-8">Candidato não encontrado.</div>;
  if (!stats) return (
    <div className="p-8 text-center space-y-4">
      <AlertTriangle className="w-12 h-12 text-yellow-500 mx-auto" />
      <h2 className="text-xl font-bold">Teste Não Encontrado</h2>
      <p className="text-slate-500">Este candidato ainda não completou a avaliação comportamental.</p>
      <Button onClick={() => navigate(-1)}>Voltar</Button>
    </div>
  );

  return (
    <div className="p-4 md:p-8 space-y-6 bg-[#F8FAFC] min-h-screen">
      {/* Header Estilo Excel/Dashboard */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-full">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-[#1D1347] rounded-2xl flex items-center justify-center text-white shadow-lg shadow-[#1D1347]/20">
              <User className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-800 tracking-tight">{candidato.nome}</h1>
              <div className="flex items-center gap-3 text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">
                <span>CPF: {candidato.cpf || '---'}</span>
                <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                <span>Avaliação: {stats.raw.data_fim ? new Date(stats.raw.data_fim).toLocaleDateString() : 'Concluída'}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
          <Button variant="outline" className="flex-1 md:flex-none bg-white border-slate-200 text-slate-600 font-bold gap-2" onClick={handleExportReport}>
            <Printer className="w-4 h-4" /> Exportar Relatório
          </Button>
        </div>
      </div>

      <Tabs defaultValue="apuracao" className="w-full">
        {/* TabsList com Scroll Lateral em Mobile */}
        <div className="w-full overflow-x-auto pb-2 scrollbar-hide">
          <TabsList className="bg-white border p-1 h-12 rounded-xl mb-4 shadow-sm w-max md:w-full flex justify-start md:justify-center min-w-full">
            <TabsTrigger value="apuracao" className="rounded-lg font-bold data-[state=active]:bg-[#1D1347] data-[state=active]:text-white whitespace-nowrap px-4 text-xs md:text-sm">
              Apuração & GAP
            </TabsTrigger>
            <TabsTrigger value="scores" className="rounded-lg font-bold data-[state=active]:bg-[#1D1347] data-[state=active]:text-white whitespace-nowrap px-4 text-xs md:text-sm">
              Scores Brutos
            </TabsTrigger>
            <TabsTrigger value="adjetivos" className="rounded-lg font-bold data-[state=active]:bg-[#1D1347] data-[state=active]:text-white whitespace-nowrap px-4 text-xs md:text-sm">
              Raio-X Adjetivos
            </TabsTrigger>
            <TabsTrigger value="sintese" className="rounded-lg font-bold data-[state=active]:bg-[#1D1347] data-[state=active]:text-white whitespace-nowrap px-4 text-xs md:text-sm">
              Síntese de Perfil
            </TabsTrigger>
            <TabsTrigger value="graficos" className="rounded-lg font-bold data-[state=active]:bg-[#1D1347] data-[state=active]:text-white whitespace-nowrap px-4 text-xs md:text-sm">
              Visualização Gráfica
            </TabsTrigger>
            <TabsTrigger value="respostas" className="rounded-lg font-bold data-[state=active]:bg-[#1D1347] data-[state=active]:text-white whitespace-nowrap px-4 text-xs md:text-sm">
              Respostas do Formulário
            </TabsTrigger>
          </TabsList>
        </div>

        {/* TAB 1: APURAÇÃO COMPORTAMENTAL */}
        <TabsContent value="apuracao">
          <ApuracaoTab stats={stats} />
        </TabsContent>

        {/* TAB 2: SCORES BRUTOS */}
        <TabsContent value="scores">
          <ScoresTab stats={stats} />
        </TabsContent>

        {/* TAB 3: INTENSIDADE DE ADJETIVOS */}
        <TabsContent value="adjetivos">
          <AdjetivosTab stats={stats} />
        </TabsContent>

        {/* TAB 4: SÍNTESE E PERFIL */}
        <TabsContent value="sintese">
          <SinteseTab stats={stats} />
        </TabsContent>

        {/* TAB 5: GRÁFICOS */}
        <TabsContent value="graficos">
          <GraficosTab stats={stats} />
        </TabsContent>

        {/* TAB 6: RESPOSTAS DO FORMULÁRIO */}
        <TabsContent value="respostas">
          <RespostasTab stats={stats} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
