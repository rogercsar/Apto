import { Card, CardContent } from '@/components/ui/card'
import { Star } from 'lucide-react'

export function CareerTipCard() {
  const tips = [
    { title: 'LinkedIn nota 10', desc: 'Mantenha seu perfil do LinkedIn atualizado com suas últimas conquistas.' },
    { title: 'Personalização', desc: 'Adapte seu currículo para cada vaga que você se candidatar.' },
    { title: 'Networking', desc: 'Conecte-se com profissionais da sua área para descobrir oportunidades ocultas.' }
  ]
  const tip = tips[Math.floor(Math.random() * tips.length)]

  return (
    <Card className="rounded-2xl border border-[#1D1347]/30 bg-gradient-to-br from-[#1D1347] via-[#1D1347] to-[#25155A] text-white overflow-hidden relative group shadow-sm">
      <div className="absolute top-0 right-0 w-32 h-32 bg-[#B4FD10]/30 rounded-full blur-3xl -mr-12 -mt-12 group-hover:bg-[#B4FD10]/40 transition-all duration-700" />
      <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full blur-2xl -ml-12 -mb-12" />
      
      <CardContent className="p-8 relative z-10">
        <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-[#B4FD10] mb-6 shadow-lg">
          <Star className="w-6 h-6 fill-[#B4FD10]/20" />
        </div>
        <h4 className="font-black text-white text-xl mb-3 tracking-tight">{tip.title}</h4>
        <p className="text-white/80 text-sm font-medium leading-relaxed">{tip.desc}</p>
        
        <div className="mt-8 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-[#B4FD10]/80 group-hover:text-[#B4FD10] transition-colors">
          <span>Dica do dia</span>
          <div className="h-[1px] w-8 bg-[#B4FD10]/30 group-hover:w-12 transition-all" />
        </div>
      </CardContent>
    </Card>
  )
}
