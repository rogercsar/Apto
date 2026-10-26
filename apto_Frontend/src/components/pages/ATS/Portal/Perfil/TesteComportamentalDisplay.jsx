import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, AlertCircle, BarChart3 } from 'lucide-react';

export const TesteComportamentalDisplay = ({ candidato }) => {
  let teste = candidato?.teste_comportamental;
  if (typeof teste === 'string') {
    try {
      teste = JSON.parse(teste);
    } catch (e) {
      teste = null;
    }
  }
  const isFilled = teste?.parte1?.length > 0 && teste?.parte2?.length > 0;

  return (
    <Card className="border-slate-200 shadow-lg overflow-hidden">
      <CardHeader className="border-b pb-4 bg-slate-50/50">
        <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
          <BarChart3 className="w-5 h-5 text-[#483434]" />
          Teste Comportamental DISC
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        {isFilled ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-4 bg-green-50 rounded-2xl border border-green-100">
              <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" />
              <div>
                <p className="text-sm font-black text-green-900">Teste Concluído</p>
                <p className="text-xs text-green-700 font-medium">
                  Seu perfil comportamental foi mapeado com sucesso e está disponível para os recrutadores.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-center">
                <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">Expectativa</p>
                <p className="text-2xl font-black text-[#483434]">{teste.parte1.length}</p>
                <p className="text-[10px] font-bold text-slate-500">Adjetivos</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-center">
                <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">Autoimagem</p>
                <p className="text-2xl font-black text-[#EED6C4]">{teste.parte2.length}</p>
                <p className="text-[10px] font-bold text-slate-500">Adjetivos</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-amber-50 flex items-center justify-center">
              <AlertCircle className="w-8 h-8 text-amber-500" />
            </div>
            <div>
              <h4 className="font-black text-slate-800">Teste Pendente</h4>
              <p className="text-sm text-slate-500 font-medium max-w-xs mx-auto">
                Você ainda não realizou o teste comportamental. Complete-o para destacar seu perfil para as empresas.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
