import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, ClipboardList, Info } from 'lucide-react';
import { ADJETIVOS } from '../../Portal/Perfil/TesteComportamentalSecao';
import { ADJETIVO_PARA_FATOR, DISC_CONFIG } from '../constants';

export default function RespostasTab({ stats }) {
  const [activePart, setActivePart] = useState('parte1');

  if (!stats?.raw) return null;

  const selectedAdjectives = stats.raw[activePart] || [];
  const partLabel = activePart === 'parte1' ? 'Parte 1: Expectativa do Ambiente' : 'Parte 2: Autoimagem Real';
  const partDescription = activePart === 'parte1'
    ? 'Qualidades que as pessoas ao redor desejam que o candidato tenha (Expectativa do Ambiente).'
    : 'Adjetivos que descrevem o candidato da maneira como ele realmente se vê (Autoimagem Real).';

  return (
    <Card className="border-none shadow-sm overflow-hidden">
      <CardHeader className="bg-white border-b border-slate-100">
        <CardTitle className="text-lg flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-[#5C7362]" />
          Visualização do Formulário de Respostas
        </CardTitle>
        <CardDescription>
          Visualize as respostas exatas preenchidas pelo candidato e os fatores DISC correspondentes a cada termo.
        </CardDescription>
      </CardHeader>

      <CardContent className="p-6 space-y-6">
        {/* Toggle de Partes */}
        <div className="flex justify-center">
          <div className="bg-slate-100 p-1 rounded-xl flex gap-1 border border-slate-200 shadow-inner">
            <button
              onClick={() => setActivePart('parte1')}
              className={`px-4 py-2 rounded-lg text-xs md:text-sm font-bold transition-all cursor-pointer ${
                activePart === 'parte1'
                  ? 'bg-[#5C7362] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-800 hover:bg-slate-200/50'
              }`}
            >
              Parte 1: Expectativa do Ambiente ({stats.raw.parte1?.length || 0})
            </button>
            <button
              onClick={() => setActivePart('parte2')}
              className={`px-4 py-2 rounded-lg text-xs md:text-sm font-bold transition-all cursor-pointer ${
                activePart === 'parte2'
                  ? 'bg-[#5C7362] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-800 hover:bg-slate-200/50'
              }`}
            >
              Parte 2: Autoimagem Real ({stats.raw.parte2?.length || 0})
            </button>
          </div>
        </div>

        {/* Info Box */}
        <div className="p-4 bg-slate-50 border rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h4 className="text-sm font-black text-slate-800">{partLabel}</h4>
            <p className="text-xs text-slate-500 font-medium">{partDescription}</p>
          </div>
          <div className="flex items-center gap-2 self-start md:self-center bg-white px-3 py-1.5 rounded-lg border text-xs font-bold text-slate-600">
            Total Marcado: <span className="text-[#5C7362] font-black">{selectedAdjectives.length}</span> / 100
          </div>
        </div>

        {/* Seção 1: Resumo dos Marcados (Badges) */}
        <div className="space-y-3">
          <h5 className="text-xs font-black uppercase text-slate-400 tracking-wider">
            Adjetivos Selecionados pelo Candidato
          </h5>
          {selectedAdjectives.length === 0 ? (
            <p className="text-xs text-slate-500 italic">Nenhum termo selecionado nesta seção.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {selectedAdjectives.map(adj => {
                const factor = ADJETIVO_PARA_FATOR[adj] || 'D';
                return (
                  <Badge
                    key={`badge-${adj}`}
                    variant="outline"
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all bg-[#5C7362]/10 text-[#5C7362] border-[#5C7362]/30 hover:bg-[#5C7362]/20 shadow-xs"
                  >
                    <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#5C7362]" />
                    <span>{adj} - {factor}</span>
                  </Badge>
                );
              })}
            </div>
          )}
        </div>

        {/* Legenda dos fatores */}
        <div className="flex flex-wrap gap-4 pt-2 border-t border-dashed">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest shrink-0 self-center">
            Legenda DISC:
          </span>
          {Object.entries(DISC_CONFIG).map(([key, config]) => {
            return (
              <div key={key} className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <span className="w-1.5 h-1.5 rounded-full bg-[#5C7362]" />
                <span>{config.label} ({key})</span>
              </div>
            );
          })}
        </div>

        {/* Seção 2: Grid Completo */}
        <div className="space-y-3 pt-2">
          <h5 className="text-xs font-black uppercase text-slate-400 tracking-wider">
            Formulário de Resposta Completo (100 Itens)
          </h5>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
            {ADJETIVOS.map((adj) => {
              const isSelected = selectedAdjectives.includes(adj);
              const factor = ADJETIVO_PARA_FATOR[adj] || 'D';

              return (
                <div
                  key={`grid-item-${adj}`}
                  className={`flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold select-none transition-all ${
                    isSelected
                      ? 'shadow-xs border-[#5C7362]/40 bg-[#5C7362]/5 text-[#5C7362]'
                      : 'border-slate-100 bg-slate-50/30 text-slate-400'
                  }`}
                >
                  <span className={isSelected ? 'text-[#5C7362] font-bold' : 'text-slate-500 font-medium'}>
                    {adj} - {factor}
                  </span>
                  {isSelected ? (
                    <div className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 bg-[#5C7362] text-white">
                      <Check className="w-2.5 h-2.5 stroke-[3px]" />
                    </div>
                  ) : (
                    <div className="w-4 h-4 rounded-full border border-slate-200 bg-white shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Nota explicativa de rodapé */}
        <div className="p-4 bg-blue-50/50 border rounded-2xl flex gap-3 mt-6">
          <Info className="w-5 h-5 text-blue-500 shrink-0" />
          <p className="text-[11px] md:text-xs text-blue-700 font-medium leading-relaxed">
            <strong>Fórmula de Cálculo:</strong> Cada adjetivo selecionado acima soma 1 ponto ao respectivo fator DISC associado (conforme mapeamento PAT original). Os totais de cada fator determinam as porcentagens do perfil adaptado e natural.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
