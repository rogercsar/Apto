import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Building2, MapPin, DollarSign, CalendarIcon, Eye } from 'lucide-react'
import { STATUS_LABELS, STATUS_COLORS } from '../constants/statusConstants'

export function CandidaturaCard({ candidatura, onView }) {
  const vagaStatusKey = String(
    candidatura?.vaga_status ||
    candidatura?.vaga?.status ||
    ''
  ).trim().toUpperCase()

  const isVagaClosed = ['ENCERRADA', 'FECHADA', 'FINALIZADA', 'CANCELADA', 'CONCLUIDA'].includes(vagaStatusKey)

  const rawStatus = isVagaClosed ? 'ENCERRADA' : candidatura.status
  const statusColor = STATUS_COLORS[rawStatus] || 'bg-slate-100 text-slate-800'
  
  const vagaTitulo = 
    candidatura?.vaga_titulo ||
    candidatura?.vaga_nome ||
    candidatura?.titulo_vaga ||
    candidatura?.nome_vaga ||
    candidatura?.titulo ||
    candidatura?.vaga?.titulo ||
    candidatura?.vaga?.nome ||
    'Vaga'

  const empresaNome = 
    candidatura?.empresa_nome ||
    candidatura?.empresa ||
    candidatura?.nome_empresa ||
    candidatura?.vaga?.empresa_nome ||
    candidatura?.vaga?.empresa?.nome ||
    'Empresa'
  
  return (
    <div className="group bg-white border border-slate-200 rounded-xl p-4 md:p-5 shadow-sm hover:shadow-md hover:border-[#483434]/30 transition-all duration-300 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-1 h-full bg-slate-200 group-hover:bg-[#483434] transition-all duration-300" />
      
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 md:gap-5">
        <div className="flex-1 space-y-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Badge className={`px-2.5 py-1 text-[10px] font-black uppercase tracking-widest border-0 rounded-md ${statusColor}`}>
                {STATUS_LABELS[rawStatus] || (isVagaClosed ? 'Vaga Encerrada' : rawStatus)}
              </Badge>
              {candidatura.score_match && !isVagaClosed && (
                <Badge className="bg-[#483434]/10 text-[#483434] border-0 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest rounded-md">
                  {Math.round(candidatura.score_match)}% Match
                </Badge>
              )}
            </div>
            <h3 className="font-black text-lg md:text-xl text-slate-800 group-hover:text-[#483434] transition-colors leading-tight">
              {vagaTitulo}
            </h3>
          </div>
          
          <div className="flex flex-wrap items-center gap-y-2.5 gap-x-4 md:gap-x-6 text-xs md:text-sm font-bold text-slate-500">
            {empresaNome !== 'Empresa' && empresaNome && (
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-[#483434]/10 group-hover:text-[#483434] transition-all">
                  <Building2 className="w-4 h-4" />
                </div>
                <span className="line-clamp-1">{empresaNome}</span>
              </div>
            )}
            {candidatura.cidade && (
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-blue-50 group-hover:text-blue-600 transition-all">
                  <MapPin className="w-4 h-4" />
                </div>
                <span>{candidatura.cidade}</span>
              </div>
            )}
            {candidatura.salario_ofertado && (
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-100 transition-all">
                  <DollarSign className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] uppercase font-black text-slate-400 mb-0.5 leading-none">Salário</p>
                  <p className="text-emerald-700 font-bold text-xs">
                    {Number(candidatura.salario_ofertado).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}
                  </p>
                </div>
              </div>
            )}
            {candidatura.data_inscricao && (
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-amber-50 group-hover:text-amber-600 transition-all">
                  <CalendarIcon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] uppercase font-black text-slate-400 mb-0.5 leading-none">Inscrição</p>
                  <p className="text-slate-600 text-xs">{new Date(candidatura.data_inscricao).toLocaleDateString('pt-BR')}</p>
                </div>
              </div>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-3 w-full lg:w-auto shrink-0">
          <Button 
            className="flex-1 lg:flex-none h-11 px-5 md:px-6 bg-[#483434] hover:bg-[#483434]/90 text-white font-bold rounded-xl shadow-md shadow-[#483434]/20 transition-all gap-2 text-sm"
            onClick={() => onView(candidatura)}
          >
            <Eye className="w-4 h-4" />
            Detalhes
          </Button>
        </div>
      </div>
    </div>
  )
}
