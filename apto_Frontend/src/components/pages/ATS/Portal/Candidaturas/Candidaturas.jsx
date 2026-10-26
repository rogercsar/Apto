import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FileCheck, Clock, Star, XCircle } from 'lucide-react'
import { StatCard } from '../Common/StatCard'
import { SimplifiedCandidaturaCard } from '../Cards/SimplifiedCandidaturaCard'
import { EmptyState } from './EmptyState'
import { filterCandidaturas } from '../constants/statusConstants'

export default function Candidaturas({ candidaturas, stats, onViewVaga }) {
  const renderLista = (lista, mensagemVazia) => {
    if (!lista || lista.length === 0) {
      return <EmptyState message={mensagemVazia} />
    }

    return (
      <div className="space-y-4">
        {lista.map((cand) => (
          <SimplifiedCandidaturaCard key={cand.id} candidatura={cand} onView={onViewVaga} />
        ))}
      </div>
    )
  }

  return (
    <div className="w-full space-y-8 pb-8">
      <div className="bg-gradient-to-r from-[#1D1347] to-[#25155A] rounded-3xl p-10 text-white">
        <h1 className="text-4xl font-black mb-2">Minhas Candidaturas</h1>
        <p className="text-white/80 text-lg font-medium">Acompanhe suas candidaturas e o andamento de cada processo seletivo</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard title="Ativas" value={filterCandidaturas(candidaturas, 'ativas').length} icon={FileCheck} color="blue" />
        <StatCard title="Em Seleção" value={filterCandidaturas(candidaturas, 'em-progresso').length} icon={Clock} color="orange" />
        <StatCard title="Concluídas" value={filterCandidaturas(candidaturas, 'concluidas').length} icon={Star} color="emerald" />
      </div>

      <Card className="border-slate-200 shadow-lg">
        <CardContent className="pt-6 px-6 lg:px-8 pb-8">
          <Tabs defaultValue="ativas" className="w-full">
            <div className="mb-6 overflow-x-auto pb-2 scrollbar-hide">
              <TabsList className="bg-slate-100 p-1 rounded-xl h-auto border border-slate-200 shadow-inner gap-1">
                <TabsTrigger value="ativas" className="rounded-lg px-4 py-2 font-bold text-sm whitespace-nowrap data-[state=active]:bg-white data-[state=active]:text-[#1D1347] data-[state=active]:shadow-sm transition-all">
                  Ativas <Badge variant="secondary" className="ml-2 bg-slate-200 text-slate-600 border-none px-2">{filterCandidaturas(candidaturas, 'ativas').length}</Badge>
                </TabsTrigger>
                <TabsTrigger value="em-progresso" className="rounded-lg px-4 py-2 font-bold text-sm whitespace-nowrap data-[state=active]:bg-white data-[state=active]:text-[#1D1347] data-[state=active]:shadow-sm transition-all">
                  Em Progresso <Badge variant="secondary" className="ml-2 bg-slate-200 text-slate-600 border-none px-2">{filterCandidaturas(candidaturas, 'em-progresso').length}</Badge>
                </TabsTrigger>
                <TabsTrigger value="concluidas" className="rounded-lg px-4 py-2 font-bold text-sm whitespace-nowrap data-[state=active]:bg-white data-[state=active]:text-[#1D1347] data-[state=active]:shadow-sm transition-all">
                  Concluídas <Badge variant="secondary" className="ml-2 bg-slate-200 text-slate-600 border-none px-2">{filterCandidaturas(candidaturas, 'concluidas').length}</Badge>
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="ativas" className="mt-0 focus-visible:ring-0">
              {renderLista(filterCandidaturas(candidaturas, 'ativas'), 'Nenhuma candidatura encontrada.')}
            </TabsContent>

            <TabsContent value="em-progresso" className="mt-0 focus-visible:ring-0">
              {renderLista(filterCandidaturas(candidaturas, 'em-progresso'), 'Nenhuma candidatura em progresso encontrada.')}
            </TabsContent>

            <TabsContent value="concluidas" className="mt-0 focus-visible:ring-0">
              {renderLista(filterCandidaturas(candidaturas, 'concluidas'), 'Nenhuma candidatura concluída ainda.')}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
