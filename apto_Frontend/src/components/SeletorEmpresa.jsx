import React, { useState, useMemo } from 'react'
import { useEmpresa } from '@/contexts/EmpresaContext'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Search, Building2, X } from 'lucide-react'

export default function SeletorEmpresa() {
  const { empresaSelecionada, empresasAcesso, selecionarEmpresa, loading } = useEmpresa()
  const [modalAberto, setModalAberto] = useState(false)
  const [busca, setBusca] = useState('')


  const empresasFiltradas = useMemo(() => {
    if (!busca.trim()) return empresasAcesso
    
    const buscaLower = busca.toLowerCase()
    return empresasAcesso.filter(empresa => 
      empresa.nome.toLowerCase().includes(buscaLower) ||
      (empresa.nome_fantasia && empresa.nome_fantasia.toLowerCase().includes(buscaLower)) ||
      (empresa.cnpj && empresa.cnpj.includes(busca))
    )
  }, [busca, empresasAcesso])

  const handleSelecionarEmpresa = (empresa) => {
    selecionarEmpresa(empresa)
    setModalAberto(false)
    setBusca('')
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 px-3 py-2">
        <Building2 className="w-4 h-4 text-gray-400 animate-pulse" />
        <span className="text-sm text-gray-500">Carregando...</span>
      </div>
    )
  }

  const podeTrocarEmpresa = empresasAcesso.length > 1

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          onClick={() => podeTrocarEmpresa && setModalAberto(true)}
          disabled={!podeTrocarEmpresa}
          className={`flex items-center gap-2 px-3 py-2 rounded-md transition-colors ${
            podeTrocarEmpresa ? 'hover:bg-gray-100 cursor-pointer' : 'cursor-default opacity-90'
          }`}
          title={podeTrocarEmpresa ? "Buscar e selecionar empresa" : "Empresa vinculada"}
        >
          {podeTrocarEmpresa ? (
            <Search className="w-4 h-4 text-gray-600" />
          ) : (
            <Building2 className="w-4 h-4 text-[#1D1347]" />
          )}
          <span className="text-sm text-gray-700 font-medium truncate max-w-xs flex items-center gap-1.5">
            {empresaSelecionada?.nome || 'Minha Empresa'}
            {empresaSelecionada?.tipo && (
              <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                empresaSelecionada.tipo === 'MATRIZ' ? 'bg-blue-100 text-blue-800' :
                empresaSelecionada.tipo === 'FILIAL' ? 'bg-purple-100 text-purple-800' :
                'bg-green-100 text-green-800'
              }`}>
                {empresaSelecionada.tipo}
              </span>
            )}
          </span>
        </button>
      </div>

      <Dialog open={modalAberto} onOpenChange={setModalAberto}>
        <DialogContent className="max-w-2xl max-h-96">
          <DialogHeader>
            <DialogTitle>Selecionar Empresa</DialogTitle>
          </DialogHeader>
          
          <div className="flex flex-col gap-4">
            {/* Campo de busca */}
            <div className="relative">
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <Input
                type="text"
                placeholder="Buscar por nome, nome fantasia ou CNPJ..."
                className="pl-10"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                autoFocus
              />
            </div>

            {/* Lista de empresas */}
            <div className="max-h-72 overflow-y-auto border rounded-md">
              {empresasFiltradas.length === 0 ? (
                <div className="p-6 text-center text-gray-500">
                  <Building2 className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>Nenhuma empresa encontrada</p>
                </div>
              ) : (
                <div className="divide-y">
                  {empresasFiltradas.map((empresa) => (
                    <button
                      key={empresa.id}
                      onClick={() => handleSelecionarEmpresa(empresa)}
                      className={`w-full text-left px-4 py-3 hover:bg-blue-50 transition-colors flex items-center justify-between group ${
                        empresaSelecionada?.id === empresa.id ? 'bg-blue-100' : ''
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm text-gray-900 flex items-center gap-2">
                          {empresa.nome}
                          {empresa.tipo && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold uppercase tracking-wider ${
                              empresa.tipo === 'MATRIZ' ? 'bg-blue-100 text-blue-800' :
                              empresa.tipo === 'FILIAL' ? 'bg-purple-100 text-purple-800' :
                              'bg-green-100 text-green-800'
                            }`}>
                              {empresa.tipo}
                            </span>
                          )}
                        </div>
                        {empresa.nome_fantasia && (
                          <div className="text-xs text-gray-500">
                            {empresa.nome_fantasia}
                          </div>
                        )}
                        {empresa.cnpj && (
                          <div className="text-xs text-gray-400">
                            CNPJ: {empresa.cnpj}
                          </div>
                        )}
                      </div>
                      {empresaSelecionada?.id === empresa.id && (
                        <div className="ml-2 w-5 h-5 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                          <div className="w-3 h-3 bg-white rounded-full" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Rodapé */}
            <div className="text-xs text-gray-500 text-center">
              {empresasFiltradas.length} de {empresasAcesso.length} empresas
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
