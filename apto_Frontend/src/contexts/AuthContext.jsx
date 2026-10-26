import React, { createContext, useContext, useState, useEffect } from 'react'
import { API_BASE_URL } from '@/lib/api'
import { clearMainAccessToken, getMainAccessToken, setMainAccessToken } from '@/lib/tokenStorage'

const AuthContext = createContext()

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider')
  }
  return context
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [permissoes, setPermissoes] = useState([])
  const [loading, setLoading] = useState(true)
  const [token, setToken] = useState(getMainAccessToken())
  const logoutTimerRef = React.useRef(null)

  // Agenda logout automático baseado no claim `exp` do JWT
  const scheduleAutoLogout = (authToken) => {
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current)
    try {
      const payload = JSON.parse(atob(authToken.split('.')[1]))
      if (payload.exp) {
        const msUntilExpiry = payload.exp * 1000 - Date.now()
        if (msUntilExpiry > 0) {
          // O tempo máximo permitido para o setTimeout em browsers é de 2147483647 ms (cerca de 24.8 dias).
          // Acima disso, ocorre integer overflow e o callback executa IMEDIATAMENTE, efetuando logout indesejado.
          const delay = Math.min(msUntilExpiry, 2147483647)
          logoutTimerRef.current = setTimeout(() => logoutRef.current(), delay)
        } else {
          // Token já expirado
          logoutRef.current()
        }
      }
    } catch {
      // token malformado — ignora
    }
  }

  // Ref estável para logout (evita dependência circular no timer)
  const logoutRef = React.useRef(null)
  // Evita que verifyToken rode durante o login (o login já validou)
  const isLoggingInRef = React.useRef(false)

  useEffect(() => {
    if (isLoggingInRef.current) {
      // Login acabou de setar o token — não precisa verificar novamente
      isLoggingInRef.current = false
      setLoading(false)
      return
    }
    if (token) {
      verifyToken(token)
    } else {
      setLoading(false)
    }
  }, [token])

  // Escuta evento disparado pela api.js quando qualquer chamada retornar 401
  useEffect(() => {
    const handleExpired = () => { if (logoutRef.current) logoutRef.current() }
    window.addEventListener('auth:expired', handleExpired)
    return () => window.removeEventListener('auth:expired', handleExpired)
  }, [])

  // Permite forcar refresh das permissoes sem exigir novo login.
  useEffect(() => {
    const handleRefreshPermissions = () => {
      if (token) fetchPermissoes(token)
    }
    window.addEventListener('auth:refresh-permissions', handleRefreshPermissions)
    return () => window.removeEventListener('auth:refresh-permissions', handleRefreshPermissions)
  }, [token])

  const fetchPermissoes = async (authToken) => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/permissoes`, {
        headers: { 'Authorization': `Bearer ${authToken}` }
      })
      if (response.ok) {
        const data = await response.json()
        setPermissoes(data.permissoes || [])
      } else {
        setPermissoes([])
      }
    } catch {
      setPermissoes([])
    }
  }

  const verifyToken = async (tokenToVerify) => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/verify-token`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${tokenToVerify}`,
          'Content-Type': 'application/json'
        }
      })

      // Se o token mudou (ou um novo login foi feito) durante a requisição, ignore
      if (tokenToVerify !== getMainAccessToken()) {
        return
      }

      if (response.ok) {
        const data = await response.json()
        setUser(data.usuario)
        fetchPermissoes(tokenToVerify)
        scheduleAutoLogout(tokenToVerify)
      } else {
        // Token inválido, remover
        logout()
      }
    } catch (error) {
      if (tokenToVerify === getMainAccessToken()) {
        logout()
      }
    } finally {
      if (tokenToVerify === getMainAccessToken()) {
        setLoading(false)
      }
    }
  }

  const login = async (email, senha) => {
    try {
      const loginUrl = `${API_BASE_URL}/auth/login`
      
      const response = await fetch(loginUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email: email.trim().toUpperCase(), senha })
      })

      const data = await response.json()

      if (response.ok) {
        // IMPORTANTE: escrever no storage ANTES de atualizar o state React
        // para que qualquer verificação de getMainAccessToken() já retorne o novo token
        setMainAccessToken(data.token)
        // Marcar que estamos no fluxo de login para não disparar verifyToken redundante
        isLoggingInRef.current = true
        setToken(data.token)
        setUser(data.usuario)
        fetchPermissoes(data.token)
        scheduleAutoLogout(data.token)
        return { success: true }
      } else {
        return { success: false, error: data.erro }
      }
    } catch (error) {
      return { success: false, error: 'Erro de conexão' }
    }
  }

  const register = async (userData) => {
    try {
      const payload = {
        ...userData,
        email: userData.email ? userData.email.trim().toUpperCase() : undefined
      }
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })

      const data = await response.json()

      if (response.ok) {
        return { success: true, data }
      } else {
        return { success: false, error: data.erro }
      }
    } catch (error) {
      return { success: false, error: 'Erro de conexão' }
    }
  }

  const logout = () => {
    if (logoutTimerRef.current) {
      clearTimeout(logoutTimerRef.current)
      logoutTimerRef.current = null
    }
    setUser(null)
    setPermissoes([])
    setToken(null)
    clearMainAccessToken()
  }

  // Manter ref sempre atualizada para o timer poder chamar a versão atual
  logoutRef.current = logout

  const changePassword = async (senhaAtual, novaSenha) => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          senha_atual: senhaAtual,
          nova_senha: novaSenha
        })
      })

      const data = await response.json()

      if (response.ok) {
        return { success: true }
      } else {
        return { success: false, error: data.erro }
      }
    } catch (error) {
      return { success: false, error: 'Erro de conexão' }
    }
  }

  // Funções de verificação de permissões
  const isProfissional = () => {
    return user?.tipo_usuario === 'PROFISSIONAL'
  }

  const isResponsavel = () => {
    return user?.tipo_usuario === 'RESPONSAVEL'
  }

  const canEdit = () => {
    return isProfissional()
  }

  const canCreatePlans = () => {
    return isProfissional()
  }

  const canRegisterProgress = () => {
    return isProfissional()
  }

  const canAccessPatient = (patientId) => {
    if (isProfissional()) {
      return true // Profissionais podem acessar todos os pacientes
    }
    if (isResponsavel()) {
      return user?.paciente_id === patientId
    }
    return false
  }

  const hasPermission = (codigo) => {
    // Perfis administrativos nao devem ficar bloqueados por latencia/falha na carga de permissoes.
    if (user?.tipo_usuario === 'SUPERADMIN') return true

    if (permissoes.includes('*')) return true
    if (permissoes.includes(codigo)) return true

    // Suporta permissoes no formato modulo.* (mesma regra usada no backend).
    const modulo = typeof codigo === 'string' ? codigo.split('.')[0] : null
    if (modulo && permissoes.includes(`${modulo}.*`)) return true

    return false
  }

  const value = {
    user,
    token,
    loading,
    permissoes,
    hasPermission,
    login,
    register,
    logout,
    changePassword,
    isProfissional,
    isResponsavel,
    canEdit,
    canCreatePlans,
    canRegisterProgress,
    canAccessPatient
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

