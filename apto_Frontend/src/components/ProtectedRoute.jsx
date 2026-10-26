import { Navigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Loader2 } from 'lucide-react'

export default function ProtectedRoute({
  children,
  requireRole = null,
  requirePermission = null,
  requireProfissional = false,
}) {
  const { user, loading, hasPermission } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto" />
          <p className="mt-2 text-muted-foreground">Verificando autenticação...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  // SUPERADMIN tem acesso global.
  if (user.tipo_usuario === 'SUPERADMIN') {
    return children
  }

  // Suporta permissoes, roles legados e requireProfissional.
  let hasAccess = true

  if (requirePermission) {
    if (Array.isArray(requirePermission)) {
      hasAccess = requirePermission.some((permission) => hasPermission(permission))
    } else {
      hasAccess = hasPermission(requirePermission)
    }
  } else if (requireRole) {
    if (Array.isArray(requireRole)) {
      hasAccess = requireRole.includes(user.tipo_usuario)
    } else {
      hasAccess = user.tipo_usuario === requireRole
    }
  } else if (requireProfissional) {
    hasAccess = user.tipo_usuario === 'PROFISSIONAL'
  }

  if (!hasAccess) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900">Acesso Negado</h2>
          <p className="mt-2 text-gray-600">
            Você não tem permissão para acessar esta página.
          </p>
          <p className="text-sm text-gray-500 mt-1">Solicite acesso ao administrador do sistema.</p>
        </div>
      </div>
    )
  }

  return children
}

