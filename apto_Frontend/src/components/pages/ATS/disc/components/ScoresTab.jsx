import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Target } from 'lucide-react';

export default function ScoresTab({ stats }) {
  if (!stats) return null;

  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="bg-white border-b border-slate-100">
        <CardTitle className="text-lg flex items-center gap-2">
          <Target className="w-5 h-5 text-[#483434]" />
          Cálculo Base (Dados Brutos)
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-400 font-black uppercase text-[10px] tracking-widest border-b">
              <tr>
                <th className="text-left px-6 py-4">Fator</th>
                <th className="text-center px-4 py-4">Pontos Adaptado (Pág 1)</th>
                <th className="text-center px-4 py-4">Pontos Natural (Pág 2)</th>
                <th className="text-center px-4 py-4">Peso Relativo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.factors.map(f => (
                <tr key={f.key} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-5">
                    <span className="font-bold text-slate-700">{f.label} ({f.key})</span>
                  </td>
                  <td className="text-center px-4 py-5 font-medium">{f.ptsAdapt} de {stats.adaptado.total}</td>
                  <td className="text-center px-4 py-5 font-medium">{f.ptsNat} de {stats.natural.total}</td>
                  <td className="text-center px-4 py-5">
                    <div className="w-32 bg-slate-100 h-2 rounded-full mx-auto overflow-hidden">
                      <div className="bg-[#483434] h-full" style={{ width: `${f.percNat}%` }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y">
          {stats.factors.map(f => (
            <div key={f.key} className="p-4 space-y-3">
              <div className="flex justify-between items-center">
                <span className="font-bold text-slate-700">{f.label}</span>
                <span className="text-[10px] font-black text-slate-400 uppercase">Fator {f.key}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-slate-500">Adaptado:</span>
                <span className="font-bold">{f.ptsAdapt} / {stats.adaptado.total}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-slate-500">Natural:</span>
                <span className="font-bold">{f.ptsNat} / {stats.natural.total}</span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div className="bg-[#483434] h-full" style={{ width: `${f.percNat}%` }} />
              </div>
            </div>
          ))}
          <div className="p-4 bg-slate-50 text-center text-xs font-bold text-slate-500">
            Total de Marcações: {stats.adaptado.total} (P1) | {stats.natural.total} (P2)
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
