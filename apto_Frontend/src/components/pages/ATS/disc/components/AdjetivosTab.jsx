import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, Zap, AlertTriangle } from 'lucide-react';
import { DISC_CONFIG, ADJETIVO_PARA_FATOR } from '../constants';

export default function AdjetivosTab({ stats }) {
  if (!stats) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="border-none shadow-sm">
        <CardHeader className="bg-white border-b">
          <CardTitle className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-500" />
            Top 5 Adjetivos (Natural)
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="space-y-2">
            {(stats.raw.parte2 || []).slice(0, 5).map((adj, i) => (
              <div key={i} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg border border-slate-100">
                <span className="font-bold text-slate-700">{adj}</span>
                <span className="text-[10px] font-black px-2 py-0.5 bg-slate-200 rounded-full text-slate-500">
                  {DISC_CONFIG[ADJETIVO_PARA_FATOR[adj]]?.label || 'N/A'}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-none shadow-sm">
        <CardHeader className="bg-white border-b">
          <CardTitle className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
            <Zap className="w-4 h-4 text-yellow-500" />
            Top 5 Adjetivos (Adaptado)
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="space-y-2">
            {(stats.raw.parte1 || []).slice(0, 5).map((adj, i) => (
              <div key={i} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg border border-slate-100">
                <span className="font-bold text-slate-700">{adj}</span>
                <span className="text-[10px] font-black px-2 py-0.5 bg-slate-200 rounded-full text-slate-500">
                  {DISC_CONFIG[ADJETIVO_PARA_FATOR[adj]]?.label || 'N/A'}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-none shadow-sm md:col-span-2">
        <CardHeader className="bg-white border-b">
          <CardTitle className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-orange-500" />
            Dissonâncias (Mudanças de Percepção)
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-2">
            {stats.dissonancias.map((adj, i) => (
              <span key={i} className="px-3 py-1 bg-orange-50 text-orange-700 border border-orange-200 rounded-full text-xs font-bold">
                {adj}
              </span>
            ))}
            {stats.dissonancias.length === 0 && <p className="text-slate-400 italic text-sm">Nenhuma dissonância significativa encontrada.</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
