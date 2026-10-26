import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Shield, CheckCircle2, TrendingUp } from 'lucide-react';

export default function SinteseTab({ stats }) {
  if (!stats) return null;

  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="bg-white border-b">
        <CardTitle className="text-lg flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#1D1347]" />
          Síntese e Mapeamento de Perfil
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="p-8 border-r border-b md:border-b-0 space-y-6">
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">Estilo Predominante</p>
              <h2 className="text-3xl font-black text-[#130A33] leading-tight">{stats.estilo}</h2>
            </div>
            
            <div className="space-y-4 pt-4">
              <div className="flex gap-4">
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-xs font-black text-slate-400 uppercase mb-1">Ponto Forte Principal</p>
                  <p className="text-sm text-slate-700 font-medium">
                    {stats.predominante.key === 'D' ? "Capacidade de tomar decisões rápidas e foco total em metas." :
                     stats.predominante.key === 'I' ? "Excelente habilidade de comunicação e persuasão de equipes." :
                     stats.predominante.key === 'S' ? "Lealdade, paciência e habilidade em manter processos estáveis." :
                     "Alto rigor técnico, precisão e atenção a detalhes críticos."}
                  </p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center shrink-0">
                  <TrendingUp className="w-5 h-5 text-orange-600" />
                </div>
                <div>
                  <p className="text-xs font-black text-slate-400 uppercase mb-1">Ponto de Desenvolvimento</p>
                  <p className="text-sm text-slate-700 font-medium">
                    {stats.predominante.key === 'D' ? "Pode ser percebido como agressivo; deve trabalhar a empatia." :
                     stats.predominante.key === 'I' ? "Pode perder o foco em detalhes; deve focar em organização." :
                     stats.predominante.key === 'S' ? "Dificuldade com mudanças rápidas; deve trabalhar flexibilidade." :
                     "Pode ser excessivamente crítico; deve focar na visão geral."}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-8 bg-slate-50/50 space-y-6">
            <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm">
              <p className="text-xs font-black text-[#1D1347] uppercase tracking-widest mb-3">Ambiente Favorável</p>
              <p className="text-slate-600 text-sm leading-relaxed font-medium italic">
                {stats.predominante.key === 'D' ? "Ambientes competitivos, com autonomia e desafios constantes." :
                 stats.predominante.key === 'I' ? "Ambientes dinâmicos, com muita interação social e sem rotinas rígidas." :
                 stats.predominante.key === 'S' ? "Ambientes estáveis, previsíveis e com forte espírito de equipe." :
                 "Ambientes organizados, com regras claras e foco em qualidade técnica."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-white rounded-lg border">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Energia</p>
                <p className="text-lg font-black text-slate-700">{stats.adaptado.total > 40 ? 'Alta' : 'Moderada'}</p>
              </div>
              <div className="p-4 bg-white rounded-lg border">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Flexibilidade</p>
                <p className="text-lg font-black text-slate-700">{stats.factors.some(f => Math.abs(f.gap) > 10) ? 'Adaptável' : 'Consistente'}</p>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
