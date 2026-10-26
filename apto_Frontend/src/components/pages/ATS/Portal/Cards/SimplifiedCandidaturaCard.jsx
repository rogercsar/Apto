import { Badge } from '@/components/ui/badge'
import { Briefcase, ArrowRight } from 'lucide-react'
import { STATUS_LABELS, STATUS_COLORS } from '../constants/statusConstants'

export function SimplifiedCandidaturaCard({ candidatura, onView }) {
  const normalizeStatusKey = (status) => String(status || '').trim().toUpperCase()

  const getVagaTitulo = () => (
    candidatura?.vaga_titulo ||
    candidatura?.vaga_nome ||
    candidatura?.titulo_vaga ||
    candidatura?.nome_vaga ||
    candidatura?.titulo ||
    candidatura?.vaga?.titulo ||
    candidatura?.vaga?.nome ||
    'Vaga'
  )

  const getEmpresaNome = () => (
    candidatura?.empresa_nome ||
    candidatura?.empresa ||
    candidatura?.nome_empresa ||
    candidatura?.vaga?.empresa_nome ||
    candidatura?.vaga?.empresa?.nome ||
    'Empresa'
  )

  const formatSalary = (val) => {
    if (!val) return 'A combinar'
    return Number(val).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
  }

  const vagaStatus = String(
    candidatura?.vaga_status ||
    candidatura?.vaga?.status ||
    ''
  ).trim().toUpperCase()

  const isVagaClosed = ['ENCERRADA', 'FECHADA', 'FINALIZADA', 'CANCELADA', 'CONCLUIDA'].includes(vagaStatus)

  const statusKey = isVagaClosed ? 'ENCERRADA' : normalizeStatusKey(candidatura?.status)

  return (
    <div 
      className="group bg-white rounded-xl p-4 border border-slate-200 shadow-sm hover:border-[#1D1347]/40 hover:shadow-md transition-all cursor-pointer flex items-center justify-between"
      onClick={() => onView(candidatura)}
    >
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-[#1D1347] shrink-0 group-hover:bg-[#1D1347] group-hover:text-white transition-all">
          <Briefcase className="w-6 h-6" />
        </div>
        <div className="min-w-0">
          <h4 className="font-bold text-slate-800 truncate leading-tight group-hover:text-[#1D1347] transition-colors">{getVagaTitulo()}</h4>
          <div className="flex items-center gap-2">
            <p className="text-xs text-slate-400 font-medium truncate uppercase tracking-wider">{getEmpresaNome()}</p>
            {candidatura.salario_ofertado && (
              <>
                <span className="w-1 h-1 rounded-full bg-slate-200" />
                <p className="text-[10px] font-black text-emerald-600">{formatSalary(candidatura.salario_ofertado)}</p>
              </>
            )}
          </div>
        </div>
      </div>
      
      <div className="flex items-center gap-3 shrink-0 ml-4">
        <Badge className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 ${STATUS_COLORS[statusKey] || 'bg-slate-100 text-slate-700'}`}>
          {STATUS_LABELS[statusKey] || (isVagaClosed ? 'Vaga Encerrada' : candidatura?.status || 'Status')}
        </Badge>
        <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#1D1347] group-hover:translate-x-1 transition-all" />
      </div>
    </div>
  )
}
