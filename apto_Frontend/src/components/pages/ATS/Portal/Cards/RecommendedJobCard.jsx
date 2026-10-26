import { Badge } from '@/components/ui/badge'
import { Building2, MapPin, ArrowRight } from 'lucide-react'

export function RecommendedJobCard({ job, onNavigate }) {
  return (
    <div 
      className="group bg-white rounded-xl p-4 border border-slate-200 shadow-sm hover:border-[#EED6C4]/40 hover:shadow-md transition-all cursor-pointer space-y-3"
      onClick={() => onNavigate(job.id)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-[#EED6C4]/10 group-hover:text-[#EED6C4] transition-all">
          <Building2 className="w-5 h-5" />
        </div>
        <Badge variant="secondary" className="bg-[#483434]/5 text-[#483434] border-none text-[9px] font-black uppercase tracking-widest">
          {job.mode || 'Remoto'}
        </Badge>
      </div>
      
      <div>
        <h4 className="font-bold text-slate-800 text-sm line-clamp-1 group-hover:text-[#EED6C4] transition-colors">{job.title}</h4>
        <div className="flex items-center gap-1.5 mt-1">
          <MapPin className="w-3 h-3 text-slate-300" />
          <p className="text-[11px] text-slate-400 font-medium truncate capitalize">{job.location}</p>
        </div>
      </div>
      
      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
        <span className="text-[10px] font-bold text-emerald-600">R$ {Number(job.salaryMin || 0).toLocaleString('pt-BR')}</span>
        <ArrowRight className="w-3 h-3 text-slate-300 group-hover:translate-x-1 transition-transform" />
      </div>
    </div>
  )
}
