import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { TrendingUp } from 'lucide-react'
import { calculateProfileStrength } from '@/utils/profileUtils'

export function ProfileStrengthCard({ candidato, onEdit }) {
  const strength = calculateProfileStrength(candidato)

  
  return (
    <Card className="rounded-2xl border border-slate-200 shadow-sm overflow-hidden bg-white">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="font-black text-slate-800 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#1D1347]" />
            Força do Perfil
          </h3>
          <span className="text-xl font-black text-[#1D1347]">{strength}%</span>
        </div>
        
        <div className="w-full h-3 bg-slate-50 rounded-full overflow-hidden mb-6 border border-slate-100 shadow-inner">
          <div 
            className="h-full bg-gradient-to-r from-[#1D1347] to-[#86efac] transition-all duration-1000 ease-out"
            style={{ width: `${strength}%` }}
          />
        </div>
        
        <p className="text-xs text-slate-500 font-medium leading-relaxed mb-6">
          {strength < 100 
            ? 'Complete seu perfil para ser encontrado por mais recrutadores e aumentar suas chances.' 
            : 'Seu perfil está sensacional! Agora é só aguardar o contato das empresas.'}
        </p>
        
        <Button 
          variant="outline" 
          onClick={onEdit}
          className="w-full border-[#1D1347] text-[#1D1347] hover:bg-[#1D1347] hover:text-white rounded-xl font-black text-sm h-11 transition-all"
        >
          {strength < 100 ? 'Completar Agora' : 'Revisar Perfil'}
        </Button>
      </CardContent>
    </Card>
  )
}
