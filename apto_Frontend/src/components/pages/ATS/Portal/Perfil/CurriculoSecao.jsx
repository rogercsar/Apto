import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useState } from 'react'
import { FileCheck, LinkIcon, Download, ExternalLink } from 'lucide-react'

export function CurriculoSecao({ candidato, salvando, onSalvar }) {
  const [url, setUrl] = useState(candidato?.curriculo_url || '')
  
  const handleSubmit = (e) => {
    e.preventDefault()
    onSalvar({ curriculo_url: url })
  }

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileCheck className="w-5 h-5 text-[#483434]" />
          Currículo / Link Profissional
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 space-y-2">
            <label className="text-sm font-medium">Link do seu Currículo (Google Drive, LinkedIn, etc)</label>
            <div className="relative">
              <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input 
                placeholder="https://sua-url-de-curriculo.com" 
                value={url} 
                onChange={(e) => setUrl(e.target.value)} 
                className="pl-10"
              />
            </div>
          </div>
          <Button type="submit" className="md:mt-7 bg-[#483434] hover:bg-[#3A2828]" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Atualizar Link'}
          </Button>
        </form>
        
        {candidato?.curriculo_url && (
          <div className="mt-4 p-4 bg-slate-50 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-white shadow-sm flex items-center justify-center text-[#483434]">
                <Download className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">Currículo Atual</p>
                <p className="text-xs text-slate-500 truncate max-w-[200px]">{candidato.curriculo_url}</p>
              </div>
            </div>
            <a 
              href={candidato.curriculo_url} 
              target="_blank" 
              rel="noreferrer" 
              className="text-xs font-bold text-[#483434] hover:underline flex items-center gap-1"
            >
              Visualizar <ExternalLink size={12} />
            </a>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
