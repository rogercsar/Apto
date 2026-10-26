import { Card, CardContent } from '@/components/ui/card'

export function StatCard({ title, value, icon: Icon, color = 'primary' }) {
  const colorMap = {
    primary: 'bg-[#5C7362]/10 text-[#5C7362] border-[#5C7362]/20',
    emerald: 'bg-[#5C7362]/10 text-[#5C7362] border-[#5C7362]/20',
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    orange: 'bg-orange-50 text-orange-600 border-orange-100',
    red: 'bg-red-50 text-red-600 border-red-100',
  }

  return (
    <Card className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-md transition-all group bg-white">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.2em] font-black text-slate-400 group-hover:text-[#5C7362] transition-colors">{title}</p>
            <p className="text-4xl font-black text-slate-800 tracking-tight">{value}</p>
          </div>
          <div className={`w-14 h-14 rounded-xl flex items-center justify-center transition-all group-hover:scale-110 duration-300 ${colorMap[color] || colorMap.primary}`}>
            <Icon className="w-7 h-7" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
