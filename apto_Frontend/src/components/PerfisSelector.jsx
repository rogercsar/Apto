import React, { useEffect, useState } from 'react'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import api from '@/lib/api'

/**
 * Componente reutilizável para seleção de perfil de acesso
 * 
 * Uso:
 * <PerfisSelector 
 *   value={perfilId} 
 *   onChange={(id) => setPerfilId(id)}
 *   disabled={loading}
 * />
 */
export default function PerfisSelector({ value, onChange, disabled = false }) {
  const [perfis, setPerfis] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadPerfis()
  }, [])

  const loadPerfis = async () => {
    try {
      setLoading(true)
      const data = await api.get('/perfis')
      setPerfis(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Erro ao carregar perfis:', err)
      setPerfis([])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <Label htmlFor="perfil-select">Perfil de Acesso *</Label>
      <Select value={value?.toString() || ''} onValueChange={onChange} disabled={disabled || loading}>
        <SelectTrigger id="perfil-select">
          {loading ? (
            <>
              <Spinner className="w-4 h-4 mr-2" />
              Carregando...
            </>
          ) : (
            <SelectValue placeholder="Selecione um perfil" />
          )}
        </SelectTrigger>
        <SelectContent>
          {perfis.map(perfil => (
            <SelectItem key={perfil.id} value={perfil.id.toString()}>
              <div className="flex items-center gap-2">
                <span>{perfil.nome}</span>
                <span className="text-xs text-gray-500">({perfil.permissoes.length} perms)</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground mt-1">
        O perfil define quais permissões o usuário terá no sistema
      </p>
    </div>
  )
}
