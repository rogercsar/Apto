import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { useState, useEffect } from 'react'
import { GraduationCap, Edit, Plus, Trash2, BookOpen } from 'lucide-react'

const NIVEIS_ESCOLARIDADE = [
  { value: 'fundamental', label: 'Ensino Fundamental' },
  { value: 'medio', label: 'Ensino Médio' },
  { value: 'tecnico', label: 'Ensino Técnico' },
  { value: 'superior', label: 'Ensino Superior' },
  { value: 'especializado', label: 'Especializado' },
  { value: 'mestrado', label: 'Mestrado' },
  { value: 'doutorado', label: 'Doutorado' },
]

// Mapear enum do backend para valor do componente
const mapNivelBackendToValue = (nivelBackend) => {
  if (!nivelBackend) return ''
  const mapping = {
    'ENSINO_FUNDAMENTAL': 'fundamental',
    'ENSINO_MEDIO': 'medio',
    'ENSINO_TECNICO': 'tecnico',
    'ENSINO_SUPERIOR': 'superior',
    'ESPECIALIZADO': 'especializado',
    'MESTRADO': 'mestrado',
    'DOUTORADO': 'doutorado',
  }
  return mapping[nivelBackend] || nivelBackend
}

// Normalizar dados vindos da API (string ou objeto)
const normalizeEscolaridades = (data) => {
  if (!Array.isArray(data)) return []
  return data.map(item => {
    // Se for string (enum do backend), criar objeto vazio com nível mapeado
    if (typeof item === 'string') {
      return {
        instituicao: '',
        nivel: mapNivelBackendToValue(item),
        curso: '',
        data_conclusao: '',
        cursando: false
      }
    }
    // Se já for objeto, retornar como está (com fallbacks)
    return {
      instituicao: item.instituicao || '',
      nivel: mapNivelBackendToValue(item.nivel) || item.nivel || '',
      curso: item.curso || '',
      data_conclusao: item.data_conclusao || '',
      cursando: item.cursando || false
    }
  })
}

export function EscolaridadeSecao({ candidato, salvando, editando, onEditar, onCancelar, onSalvar, showEditButton = true }) {
  const [escolaridades, setEscolaridades] = useState(
    normalizeEscolaridades(candidato?.escolaridade)
  )

  useEffect(() => {
    setEscolaridades(normalizeEscolaridades(candidato?.escolaridade))
  }, [candidato?.escolaridade])

  const handleAdd = () => {
    setEscolaridades([
      { instituicao: '', nivel: '', curso: '', data_conclusao: '', cursando: false },
      ...escolaridades
    ])
  }

  const handleRemove = (index) => {
    setEscolaridades(escolaridades.filter((_, i) => i !== index))
  }

  const handleChange = (index, field, value) => {
    const newEscs = [...escolaridades]
    newEscs[index][field] = value
    setEscolaridades(newEscs)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSalvar({ escolaridade: escolaridades })
  }

  if (editando) {
    return (
      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
          <CardTitle>Gerenciar Escolaridade</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={handleAdd} className="gap-2 border-[#1D1347] text-[#1D1347] hover:bg-[#1D1347]/10">
            <Plus className="w-4 h-4" /> Add Formação
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {escolaridades.map((esc, index) => (
              <div key={index} className="p-6 border rounded-2xl space-y-4 relative bg-slate-50/50 hover:bg-white hover:shadow-md transition-all">
                <Button 
                  type="button" 
                  variant="ghost" 
                  size="sm" 
                  className="absolute top-4 right-4 text-red-500 hover:text-red-700 hover:bg-red-50"
                  onClick={() => handleRemove(index)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Instituição</label>
                    <Input value={esc.instituicao} onChange={(e) => handleChange(index, 'instituicao', e.target.value)} required placeholder="Ex: Universidade Federal" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Nível de Escolaridade</label>
                    <Select value={esc.nivel} onValueChange={(value) => handleChange(index, 'nivel', value)}>
                      <SelectTrigger className="rounded-xl bg-white border-slate-200">
                        <SelectValue placeholder="Selecione um nível" />
                      </SelectTrigger>
                      <SelectContent>
                        {NIVEIS_ESCOLARIDADE.map(n => (
                          <SelectItem key={n.value} value={n.value}>{n.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {(() => {
                    const n = String(esc.nivel || '').toLowerCase();
                    const isMedioOuFundamental = n === 'fundamental' || n === 'medio' || n === 'ensino_fundamental' || n === 'ensino_medio' || n === 'ensino médio' || n === 'ensino fundamental';
                    if (isMedioOuFundamental) {
                      return (
                        <div className="space-y-2">
                          <label className="text-sm font-bold text-slate-700">Ano que completou</label>
                          <Input 
                            type="number" 
                            min="1950" 
                            max="2030" 
                            placeholder="Ex: 2020" 
                            value={esc.ano_conclusao || (esc.data_conclusao ? String(esc.data_conclusao).split('-')[0] : '')}
                            onChange={(e) => {
                              const val = e.target.value;
                              const newEscs = [...escolaridades];
                              newEscs[index].ano_conclusao = val;
                              newEscs[index].data_conclusao = val ? `${val}-12-31` : '';
                              setEscolaridades(newEscs);
                            }}
                            className="h-11 rounded-lg bg-slate-50/50 border-slate-200 font-bold"
                          />
                        </div>
                      );
                    }
                    return (
                      <>
                        <div className="space-y-2 md:col-span-2">
                          <label className="text-sm font-bold text-slate-700">Curso / Especialização</label>
                          <Input value={esc.curso} onChange={(e) => handleChange(index, 'curso', e.target.value)} required placeholder="Ex: Engenharia de Software" />
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-bold text-slate-700">Data de Conclusão</label>
                          <Input type="date" value={esc.data_conclusao || ''} onChange={(e) => handleChange(index, 'data_conclusao', e.target.value)} disabled={esc.cursando} />
                          <div className="flex items-center gap-2 mt-2">
                            <input 
                              type="checkbox" 
                              id={`cursando-${index}`} 
                              checked={esc.cursando} 
                              onChange={(e) => handleChange(index, 'cursando', e.target.checked)} 
                              className="rounded border-slate-300 text-[#1D1347] focus:ring-[#1D1347]"
                            />
                            <label htmlFor={`cursando-${index}`} className="text-xs font-bold text-slate-500 cursor-pointer">Estou cursando</label>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            ))}

            {escolaridades.length === 0 && (
              <div className="text-center py-12 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
                <GraduationCap className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-400 font-medium">Nenhuma formação informada.</p>
                <Button type="button" variant="link" onClick={handleAdd} className="text-[#1D1347] font-bold">Adicionar agora</Button>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-6 border-t mt-8">
              <Button type="button" variant="outline" onClick={onCancelar} disabled={salvando} className="rounded-xl h-11 px-6">Cancelar</Button>
              <Button type="submit" disabled={salvando} className="bg-[#1D1347] hover:bg-[#25155A] rounded-xl h-11 px-8 font-bold">
                {salvando ? 'Salvando...' : 'Confirmar Alterações'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-slate-200 shadow-sm transition-all hover:shadow-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#1D1347]/10 flex items-center justify-center">
            <GraduationCap className="w-5 h-5 text-[#1D1347]" />
          </div>
          <CardTitle>Formação Acadêmica</CardTitle>
        </div>
        {showEditButton && (
          <Button variant="outline" size="sm" onClick={onEditar} className="gap-2 border-[#1D1347] text-[#1D1347] hover:bg-[#1D1347]/10 rounded-lg">
            <Edit className="w-4 h-4" /> Editar
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {escolaridades.length === 0 ? (
          <p className="text-slate-500 text-sm italic py-4">Nenhuma formação acadêmica cadastrada.</p>
        ) : (
          <div className="space-y-8 py-2">
            {escolaridades.map((esc, index) => {
              const nivelLabel = NIVEIS_ESCOLARIDADE.find(n => n.value === esc.nivel)?.label || esc.nivel
              return (
                <div key={index} className="relative pl-10 before:content-[''] before:absolute before:left-[19px] before:top-2 before:bottom-0 before:w-[2px] before:bg-slate-100 last:before:hidden">
                  <div className="absolute left-0 top-0 w-10 h-10 rounded-full bg-white border-2 border-slate-100 flex items-center justify-center z-10 shadow-sm group-hover:border-[#1D1347] transition-colors">
                    <BookOpen className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-2">
                    <h3 className="font-black text-slate-800 text-lg">{esc.curso}</h3>
                    <Badge variant="outline" className="w-fit text-[10px] font-black uppercase tracking-wider bg-slate-50 text-slate-500 border-slate-200 py-1 px-3">
                      {esc.cursando ? 'Cursando' : (esc.data_conclusao ? (typeof esc.data_conclusao === 'string' ? esc.data_conclusao.split('-')[0] : new Date(esc.data_conclusao).getFullYear()) : '')}
                    </Badge>
                  </div>
                  <p className="text-[#1D1347] font-black text-sm mb-2">{nivelLabel}</p>
                  <p className="text-slate-600 text-sm font-medium">{esc.instituicao}</p>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
