import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, Info } from 'lucide-react';
import { DISC_CONFIG } from '../constants';

export default function ApuracaoTab({ stats }) {
  if (!stats) return null;

  return (
    <Card className="border-none shadow-sm overflow-hidden">
      <CardHeader className="bg-white border-b border-slate-100">
        <CardTitle className="text-lg flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-[#483434]" />
          Visão Analítica e Indicadores de Esforço
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm min-w-[600px]">
            <thead className="bg-slate-50 text-slate-400 font-black uppercase text-[10px] tracking-widest border-b">
              <tr>
                <th className="text-left px-6 py-4">Fator DISC</th>
                <th className="text-center px-4 py-4">Adaptado (%)</th>
                <th className="text-center px-4 py-4">Natural (%)</th>
                <th className="text-center px-4 py-4">GAP (Desvio)</th>
                <th className="text-center px-4 py-4">Indicador de Esforço</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.factors.map(f => (
                <tr key={f.key} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-3">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: DISC_CONFIG[f.key].color }} />
                      <span className="font-bold text-slate-700 text-base">{f.label}</span>
                    </div>
                  </td>
                  <td className="text-center px-4 py-5 font-black text-slate-800 text-lg">{f.percAdapt}%</td>
                  <td className="text-center px-4 py-5 font-black text-slate-800 text-lg">{f.percNat}%</td>
                  <td className={`text-center px-4 py-5 font-bold text-lg ${f.gap > 0 ? 'text-green-600' : f.gap < 0 ? 'text-red-600' : 'text-slate-400'}`}>
                    {f.gap > 0 ? `+${f.gap}%` : `${f.gap}%`}
                  </td>
                  <td className="text-center px-4 py-5">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter ${f.corEsforço} bg-current/10 border border-current/20`}>
                      {f.esforço}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y">
          {stats.factors.map(f => (
            <div key={f.key} className="p-4 space-y-4">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: DISC_CONFIG[f.key].color }} />
                  <span className="font-bold text-slate-800">{f.label}</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-tighter ${f.corEsforço} bg-current/10`}>
                  {f.esforço}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="text-center p-2 bg-slate-50 rounded-lg">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Adapt.</p>
                  <p className="font-black text-slate-700">{f.percAdapt}%</p>
                </div>
                <div className="text-center p-2 bg-slate-50 rounded-lg">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Nat.</p>
                  <p className="font-black text-slate-700">{f.percNat}%</p>
                </div>
                <div className="text-center p-2 bg-slate-50 rounded-lg border-2 border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">GAP</p>
                  <p className={`font-black ${f.gap > 0 ? 'text-green-600' : f.gap < 0 ? 'text-red-600' : 'text-slate-400'}`}>
                    {f.gap > 0 ? `+${f.gap}%` : `${f.gap}%`}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 md:p-6 bg-blue-50/50 border-t flex gap-3">
          <Info className="w-5 h-5 text-blue-500 shrink-0" />
          <p className="text-[11px] md:text-xs text-blue-700 font-medium leading-relaxed">
            <strong>O que é o GAP?</strong> Diferença entre como o candidato se percebe (Natural) e como sente que precisa se comportar (Adaptado). GAPs {'>'} 15% indicam alto esforço.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
