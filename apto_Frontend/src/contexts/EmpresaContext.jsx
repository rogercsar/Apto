import React, { createContext, useContext, useState, useEffect, useMemo } from 'react'
import { API_BASE_URL } from '@/lib/api'
import { getMainAccessToken } from '@/lib/tokenStorage'
import { useAuth } from './AuthContext'

const EmpresaContext = createContext()

export function EmpresaProvider({ children }) {
  const { user } = useAuth()
  const [empresaSelecionada, setEmpresaSelecionada] = useState(null)
  const [unidadeSelecionada, setUnidadeSelecionada] = useState(null)
  const [empresasAcesso, setEmpresasAcesso] = useState([])
  const [unidadesAcesso, setUnidadesAcesso] = useState([])
  const [loading, setLoading] = useState(true)

  // Carregar empresas/unidades do usuário ao fazer login
  const carregarTimerRef = React.useRef(null)

  useEffect(() => {
    if (user) {
      // Debounce: durante o login, setUser é chamado múltiplas vezes em sequência
      // (uma pelo login, outra pelo verifyToken). Aguardamos um breve intervalo para
      // evitar disparar carregarAcessos duplicados e garantir que o token já está
      // disponível no storage.
      if (carregarTimerRef.current) clearTimeout(carregarTimerRef.current)
      carregarTimerRef.current = setTimeout(() => {
        carregarAcessos()
      }, 100)
    } else {
      if (carregarTimerRef.current) clearTimeout(carregarTimerRef.current)
      setEmpresasAcesso([])
      setUnidadesAcesso([])
      setEmpresaSelecionada(null)
      setUnidadeSelecionada(null)
      setLoading(false)
    }
    return () => {
      if (carregarTimerRef.current) clearTimeout(carregarTimerRef.current)
    }
  }, [user])

  const carregarAcessos = async () => {
    try {
      const token = getMainAccessToken()

      // Se o token ainda não está disponível, não fazer requisições com Bearer null
      if (!token) {
        console.warn('[EmpresaContext] Token não disponível, ignorando carregarAcessos')
        setLoading(false)
        return
      }

      setLoading(true)

      // Timestamp para evitar cache do navegador
      const timestamp = Date.now()

      const fetchAcessoComFallback = async (paths) => {
        for (const path of paths) {
          const response = await fetch(`${API_BASE_URL}${path}?t=${timestamp}`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${token}`
            },
            cache: 'no-store'
          })

          const text = await response.text()
          const contentType = response.headers.get('content-type') || ''

          if (!response.ok) {

            continue
          }

          if (!text || !text.trim()) {

            continue
          }

          if (!contentType.includes('application/json')) {

            continue
          }

          try {
            return { data: JSON.parse(text), path, status: response.status }
          } catch (e) {

          }
        }

        return { data: null, path: null, status: null }
      }
      
      // Buscar empresas que o usuário tem acesso
      const empresasResult = await fetchAcessoComFallback([
        '/usuario/acessos/empresas',
        '/acessos/empresas'
      ])
      
      // Buscar unidades que o usuário tem acesso
      const unidadesResult = await fetchAcessoComFallback([
        '/usuario/acessos/unidades',
        '/acessos/unidades'
      ])



      // Parse JSON com tratamento para respostas vazias
      let dataEmpresas = { empresas: [] }
      let dataUnidades = { unidades: [] }

      if (empresasResult.data) {
        dataEmpresas = empresasResult.data

      } else {
        console.error('[EmpresaContext] Nenhum endpoint de empresas retornou JSON válido')
      }

      if (unidadesResult.data) {
        dataUnidades = unidadesResult.data

      } else {
        console.error('[EmpresaContext] Nenhum endpoint de unidades retornou JSON válido')
      }



      setEmpresasAcesso(dataEmpresas.empresas || [])
      setUnidadesAcesso(dataUnidades.unidades || [])

      // Restaurar empresa escolhida anteriormente, ou usar a primeira disponível
      const empresaSalvaId = localStorage.getItem('empresa_id_selecionada')
      if (dataEmpresas.empresas?.length > 0) {
        const empresaSalva = dataEmpresas.empresas.find(
          (e) => e.id.toString() === empresaSalvaId
        )
        const novaEmpresa = empresaSalva || dataEmpresas.empresas[0]
        // Apenas atualiza se a empresa for diferente (evita re-renders desnecessários)
        setEmpresaSelecionada((empAtual) => {
          if (empAtual?.id === novaEmpresa.id) {
            return empAtual
          }
          return novaEmpresa
        })

      }
      if (dataUnidades.unidades?.length > 0) {
        // Apenas atualiza se a unidade for diferente
        setUnidadeSelecionada((unidAtual) => {
          if (unidAtual?.id === dataUnidades.unidades[0].id) {
            return unidAtual
          }
          return dataUnidades.unidades[0]
        })
      }
    } catch (erro) {
      console.error('[EmpresaContext] Erro ao carregar acessos:', erro)
    } finally {
      setLoading(false)
    }
  }

  const selecionarEmpresa = (empresa) => {
    setEmpresaSelecionada(empresa)
    localStorage.setItem('empresa_id_selecionada', empresa.id.toString())
  }

  const selecionarUnidade = (unidade) => {
    setUnidadeSelecionada(unidade)
    localStorage.setItem('unidade_id_selecionada', unidade.id)
  }

  const value = useMemo(() => ({
    empresaSelecionada,
    unidadeSelecionada,
    empresasAcesso,
    unidadesAcesso,
    selecionarEmpresa,
    selecionarUnidade,
    carregarAcessos,
    loading
  }), [empresaSelecionada, unidadeSelecionada, empresasAcesso, unidadesAcesso, loading])

  return (
    <EmpresaContext.Provider value={value}>
      {children}
    </EmpresaContext.Provider>
  )
}

export function useEmpresa() {
  const context = useContext(EmpresaContext)
  if (!context) {
    throw new Error('useEmpresa deve ser usado dentro de EmpresaProvider')
  }
  return context
}
