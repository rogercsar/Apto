import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Star } from 'lucide-react'

export function CompetenciasSecao({ candidato }) {
  const competencias = Array.isArray(candidato?.competencias) ? candidato.competencias : []

  return (
    <Card className="rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/40">
      <CardHeader className="bg-slate-50/80 border-b border-slate-100 py-6">
        <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
          <Star className="w-5 h-5 text-amber-500" />
          Competências e Habilidades
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-4 border-t">
        {competencias.length === 0 ? (
          <p className="text-slate-500 text-sm italic py-4">Nenhuma competência ou habilidade cadastrada.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {competencias.map((comp, index) => (
              <Badge key={index} variant="secondary" className="px-4 py-2 rounded-xl text-sm font-bold bg-[#1D1347]/10 text-[#1D1347] border border-[#1D1347]/20">
                {comp.nome} 
                <span className="ml-2 px-2 py-0.5 rounded-md bg-white/50 text-[#1D1347] text-[10px] uppercase tracking-wider">
                  {comp.nivel}
                </span>
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
