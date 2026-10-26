import React, { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { 
  Upload, 
  FileSpreadsheet, 
  Download, 
  AlertCircle, 
  CheckCircle2, 
  Loader2,
  XCircle
} from "lucide-react"
import { toast } from "sonner"
import { API_BASE_URL } from "@/lib/api"
import { getMainAccessToken } from '@/lib/tokenStorage'

const ImportarCandidatosModal = ({ isOpen, onClose, vagaId, onImportSuccess }) => {
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState(null)

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0]
    if (selectedFile && (selectedFile.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" || selectedFile.name.endsWith(".xlsx"))) {
      setFile(selectedFile)
      setResult(null)
    } else {
      toast.error("Por favor, selecione um arquivo Excel (.xlsx)")
      e.target.value = null
    }
  }

  const handleDownloadTemplate = () => {
    const token = getMainAccessToken()
    fetch(`${API_BASE_URL}/vagas/importar-template`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })
    .then(async response => {
      if (!response.ok) {
        throw new Error("Erro na resposta da API")
      }
      return response.blob()
    })
    .then(blob => {
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'modelo_importacao_candidatos.xlsx'
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    })
    .catch(() => toast.error("Erro ao baixar modelo"))
  }

  const handleUpload = async () => {
    if (!file) return

    setUploading(true)
    const formData = new FormData()
    formData.append('arquivo', file)
    if (vagaId) {
      formData.append('vaga_id', vagaId)
    }

    const token = getMainAccessToken()
    try {
      // Usar a rota geral que agora suporta vaga_id opcional
      const response = await fetch(`${API_BASE_URL}/candidatos/importar`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      })

      const data = await response.json()
      if (response.ok) {
        setResult(data)
        toast.success("Importação concluída!")
        if (onImportSuccess) onImportSuccess()
      } else {
        toast.error(data.erro || "Erro na importação")
      }
    } catch (error) {
      toast.error("Erro de conexão ao importar")
    } finally {
      setUploading(false)
    }
  }

  const resetModal = () => {
    setFile(null)
    setResult(null)
    setUploading(false)
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={resetModal}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-green-600" />
            Importar Candidatos
          </DialogTitle>
          <DialogDescription>
            Importe múltiplos candidatos de uma vez usando um arquivo Excel.
          </DialogDescription>
        </DialogHeader>

        {!result ? (
          <div className="space-y-6 py-4">
            <div 
              className="border-2 border-dashed rounded-xl p-8 text-center hover:bg-muted/50 transition-colors cursor-pointer group"
              onClick={() => document.getElementById('file-upload').click()}
            >
              <input 
                id="file-upload"
                type="file" 
                className="hidden" 
                accept=".xlsx"
                onChange={handleFileChange}
              />
              <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Upload className="w-6 h-6 text-primary" />
                </div>
                {file ? (
                  <div className="space-y-1">
                    <p className="font-medium text-sm text-primary">{file.name}</p>
                    <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="font-medium text-sm">Clique para selecionar ou arraste o arquivo</p>
                    <p className="text-xs text-muted-foreground">Apenas arquivos .xlsx são suportados</p>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-muted/30 rounded-lg p-4 flex items-start gap-3">
              <Download className="w-5 h-5 text-primary mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium">Use nosso modelo</p>
                <p className="text-xs text-muted-foreground mb-3">
                  Baixe o arquivo modelo para garantir que os dados estejam no formato correto.
                </p>
                <div className="mb-4 text-xs text-muted-foreground border-t border-muted pt-3 space-y-1">
                  <span className="font-semibold block text-foreground mb-1.5">Colunas suportadas no Excel:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Nome Completo", "E-mail", "Telefone", "CPF", "Data de Nascimento",
                      "Pretensão Salarial", "Anos de Experiência", "Experiência",
                      "Linkedin", "GitHub", "Cidade", "Estado", "CEP"
                    ].map((col) => (
                      <span key={col} className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-medium ${col === "Experiência" ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300 border border-green-200" : "bg-muted text-muted-foreground border border-muted-foreground/10"}`}>
                        {col}
                      </span>
                    ))}
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="h-8">
                  Baixar Modelo .xlsx
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-4 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-green-50 border border-green-100 text-center">
                <p className="text-2xl font-bold text-green-700">{result.sucesso + result.atualizados}</p>
                <p className="text-xs text-green-600 font-medium uppercase tracking-wider">Processados</p>
              </div>
              <div className="p-4 rounded-lg bg-red-50 border border-red-100 text-center">
                <p className="text-2xl font-bold text-red-700">{result.erros}</p>
                <p className="text-xs text-red-600 font-medium uppercase tracking-wider">Erros</p>
              </div>
            </div>

            {result.detalhes && result.detalhes.length > 0 && (
              <div className="max-h-[200px] overflow-y-auto rounded-md border bg-muted/20 p-3 space-y-2">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest px-1">Detalhes da Importação:</p>
                {result.detalhes.map((det, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-[11px] text-muted-foreground border-b border-muted last:border-0 pb-1.5 mb-1.5 last:mb-0 last:pb-0">
                    <AlertCircle className="w-3 h-3 text-amber-500 mt-0.5 shrink-0" />
                    <span>{det}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          {!result ? (
            <>
              <Button variant="ghost" onClick={resetModal} disabled={uploading}>
                Cancelar
              </Button>
              <Button onClick={handleUpload} disabled={!file || uploading}>
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Importando...
                  </>
                ) : (
                  "Iniciar Importação"
                )}
              </Button>
            </>
          ) : (
            <Button className="w-full" onClick={resetModal}>
              Fechar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default ImportarCandidatosModal
