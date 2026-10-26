import { Link } from 'react-router-dom'
import { Briefcase, ArrowLeft } from 'lucide-react'

export function EmptyState({ message = 'Nenhuma candidatura encontrada' }) {
  return (
    <div className="text-center py-24 bg-slate-50/50 rounded-[2.5rem] border-2 border-dashed border-slate-100 animate-in fade-in duration-700">
      <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm">
        <Briefcase className="w-10 h-10 text-slate-200" />
      </div>
      <h3 className="text-xl font-black text-slate-800 mb-2">Nada por aqui ainda</h3>
      <p className="text-slate-400 font-medium max-w-xs mx-auto leading-relaxed">{message}</p>
      <Link to="/vagas" className="inline-flex items-center gap-2 mt-8 text-[#1D1347] font-black hover:underline group">
        Explorar novas oportunidades
        <ArrowLeft className="w-4 h-4 rotate-180 group-hover:translate-x-1 transition-transform" />
      </Link>
    </div>
  )
}
