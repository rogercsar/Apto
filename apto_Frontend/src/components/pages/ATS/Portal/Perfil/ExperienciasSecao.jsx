import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useState, useEffect } from 'react'
import { Briefcase, Edit, Plus, Trash2, Building2 } from 'lucide-react'

export function ExperienciasSecao({ candidato, salvando, editando, onEditar, onCancelar, onSalvar, showEditButton = true }) {
  const [experiencias, setExperiencias] = useState(
    Array.isArray(candidato?.experiencias) ? candidato.experiencias : []
  )

  useEffect(() => {
    if (Array.isArray(candidato?.experiencias)) {
      setExperiencias(candidato.experiencias)
    }
  }, [candidato?.experiencias])

  const handleAdd = () => {
    setExperiencias([{ empresa: '', cargo: '', data_inicio: '', data_fim: '', atual: false, descricao: '' }, ...experiencias])
  }

  const handleRemove = (index) => {
    setExperiencias(experiencias.filter((_, i) => i !== index))
  }

  const handleChange = (index, field, value) => {
    const newExps = [...experiencias]
    newExps[index][field] = value
    setExperiencias(newExps)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSalvar({ experiencias })
  }

  if (editando) {
    return (
      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
          <CardTitle>Gerenciar Experiências</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={handleAdd} className="gap-2 border-[#483434] text-[#483434] hover:bg-[#483434]/10">
            <Plus className="w-4 h-4" /> Add Experiência
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {experiencias.map((exp, index) => (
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
                    <label className="text-sm font-bold text-slate-700">Empresa</label>
                    <Input value={exp.empresa} onChange={(e) => handleChange(index, 'empresa', e.target.value)} required placeholder="Ex: Skillset Consultoria" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Cargo</label>
                    <Input value={exp.cargo} onChange={(e) => handleChange(index, 'cargo', e.target.value)} required placeholder="Ex: Desenvolvedor Senior" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Data Início</label>
                    <Input type="date" value={exp.data_inicio} onChange={(e) => handleChange(index, 'data_inicio', e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Data Fim</label>
                    <Input type="date" value={exp.data_fim || ''} onChange={(e) => handleChange(index, 'data_fim', e.target.value)} disabled={exp.atual} />
                    <div className="flex items-center gap-2 mt-2">
                      <input 
                        type="checkbox" 
                        id={`atual-${index}`} 
                        checked={exp.atual} 
                        onChange={(e) => handleChange(index, 'atual', e.target.checked)} 
                        className="rounded border-slate-300 text-[#483434] focus:ring-[#483434]"
                      />
                      <label htmlFor={`atual-${index}`} className="text-xs font-bold text-slate-500 cursor-pointer">Trabalho atualmente aqui</label>
                    </div>
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <label className="text-sm font-bold text-slate-700">Descrição das Atividades</label>
                  <textarea 
                    className="w-full min-h-[120px] p-4 border rounded-xl text-sm focus:ring-2 focus:ring-[#483434] focus:border-transparent outline-none bg-white transition-all shadow-inner"
                    value={exp.descricao}
                    onChange={(e) => handleChange(index, 'descricao', e.target.value)}
                    placeholder="Descreva suas principais responsabilidades, tecnologias utilizadas e conquistas..."
                  />
                </div>
              </div>
            ))}

            {experiencias.length === 0 && (
              <div className="text-center py-12 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
                <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-400 font-medium">Nenhuma experiência profissional informada.</p>
                <Button type="button" variant="link" onClick={handleAdd} className="text-[#483434] font-bold">Adicionar agora</Button>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-6 border-t mt-8">
              <Button type="button" variant="outline" onClick={onCancelar} disabled={salvando} className="rounded-xl h-11 px-6">Cancelar</Button>
              <Button type="submit" disabled={salvando} className="bg-[#483434] hover:bg-[#3A2828] rounded-xl h-11 px-8 font-bold">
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
          <div className="w-10 h-10 rounded-full bg-[#483434]/10 flex items-center justify-center">
            <Briefcase className="w-5 h-5 text-[#483434]" />
          </div>
          <CardTitle>Experiência Profissional</CardTitle>
        </div>
        {showEditButton && (
          <Button variant="outline" size="sm" onClick={onEditar} className="gap-2 border-[#483434] text-[#483434] hover:bg-[#483434]/10 rounded-lg">
            <Edit className="w-4 h-4" /> Editar
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {experiencias.length === 0 ? (
          <p className="text-slate-500 text-sm italic py-4">Nenhuma experiência profissional cadastrada.</p>
        ) : (
          <div className="space-y-8 py-2">
            {experiencias.map((exp, index) => (
              <div key={index} className="relative pl-10 before:content-[''] before:absolute before:left-[19px] before:top-2 before:bottom-0 before:w-[2px] before:bg-slate-100 last:before:hidden">
                <div className="absolute left-0 top-0 w-10 h-10 rounded-full bg-white border-2 border-slate-100 flex items-center justify-center z-10 shadow-sm group-hover:border-[#483434] transition-colors">
                  <Building2 className="w-4 h-4 text-slate-400" />
                </div>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-2">
                  <h3 className="font-black text-slate-800 text-lg">{exp.cargo}</h3>
                  <Badge variant="outline" className="w-fit text-[10px] font-black uppercase tracking-wider bg-slate-50 text-slate-500 border-slate-200 py-1 px-3">
                    {exp.data_inicio ? (typeof exp.data_inicio === 'string' ? exp.data_inicio.split('-')[0] : new Date(exp.data_inicio).getFullYear()) : ''} – {exp.atual ? 'Presente' : (exp.data_fim ? (typeof exp.data_fim === 'string' ? exp.data_fim.split('-')[0] : new Date(exp.data_fim).getFullYear()) : '')}
                  </Badge>
                </div>
                <p className="text-[#483434] font-black text-sm flex items-center gap-2 mb-4">
                  {exp.empresa}
                </p>
                {exp.descricao && (
                  <div className="text-slate-600 text-sm leading-relaxed whitespace-pre-line bg-slate-50/50 p-6 rounded-2xl border border-slate-100 font-medium">
                    {exp.descricao}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
