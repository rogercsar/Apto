import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Copy, Check } from 'lucide-react'
import api from '@/lib/api'
import { useToast } from '@/hooks/use-toast'

export default function CopiarAcesso() {
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [usuarios, setUsuarios] = useState([])
  const [origem, setOrigem] = useState('')
  const [destino, setDestino] = useState('')
  const [copiando, setCopiando] = useState(false)
  const [originData, setOriginData] = useState(null)

  useEffect(() => {
    loadUsuarios()
  }, [])

  const loadUsuarios = async () => {
    try {
      setLoading(true)
      const response = await api.get('/acessos/usuarios?per_page=100')
      setUsuarios(response.usuarios || [])
    } catch (err) {
      console.error('Erro ao carregar usuários:', err)
      toast({
        title: 'Erro',
        description: 'Não foi possível carregar a lista de usuários',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleOrigemChange = async (usuarioId) => {
    setOrigem(usuarioId)
    if (!usuarioId) {
      setOriginData(null)
      return
    }

    try {
      const data = await api.get(`/acessos/usuarios/${usuarioId}`)
      setOriginData(data)
    } catch (err) {
      console.error('Erro ao carregar dados do usuário origem:', err)
      toast({
        title: 'Erro',
        description: 'Não foi possível carregar os dados do usuário origem',
        variant: 'destructive',
      })
    }
  }

  const handleCopiar = async () => {
    if (!origem || !destino) {
      toast({
        title: 'Atenção',
        description: 'Selecione usuário de origem e destino',
        variant: 'destructive',
      })
      return
    }

    if (origem === destino) {
      toast({
        title: 'Atenção',
        description: 'Selecione usuários diferentes',
        variant: 'destructive',
      })
      return
    }

    try {
      setCopiando(true)

      // Copiar perfis
      if (originData.perfis?.length > 0) {
        await api.put(`/acessos/usuarios/${destino}/perfis`, {
          perfis: originData.perfis,
        })
      }

      // Copiar permissões
      if (originData.permissoes?.length > 0) {
        await api.put(`/acessos/usuarios/${destino}/permissoes`, {
          permissoes: originData.permissoes,
        })
      }

      // Copiar escopo
      const empresaIds = originData.empresas?.map(e => e.id) || []
      const unidadeIds = originData.unidades?.map(u => u.id) || []

      await api.put(`/acessos/usuarios/${destino}/escopo`, {
        empresa_ids: empresaIds,
        unidade_ids: unidadeIds,
      })

      toast({
        title: 'Sucesso',
        description: 'Acessos copiados com sucesso',
      })

      // Limpar e voltar
      setTimeout(() => {
        navigate('/ats/acessos')
      }, 1000)
    } catch (err) {
      console.error('Erro ao copiar acessos:', err)
      toast({
        title: 'Erro',
        description: 'Não foi possível copiar os acessos',
        variant: 'destructive',
      })
    } finally {
      setCopiando(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={() => navigate('/ats/acessos')} className="gap-2">
        <ArrowLeft className="w-4 h-4" />
        Voltar
      </Button>

      <div>
        <h1 className="text-3xl font-bold">Copiar Acessos</h1>
        <p className="text-muted-foreground mt-1">
          Copie perfis, permissões e escopos de um usuário para outro
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Copiar Acessos Entre Usuários</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <Label className="text-base font-semibold mb-3 block">
              Usuário de Origem (fonte)
            </Label>
            <Select value={origem} onValueChange={handleOrigemChange}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o usuário" />
              </SelectTrigger>
              <SelectContent>
                {usuarios.map(usuario => (
                  <SelectItem key={usuario.id} value={usuario.id.toString()}>
                    {usuario.nome} ({usuario.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {originData && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold mb-3">Acessos a copiar:</h3>
              <div className="space-y-2 text-sm">
                <p>
                  <strong>Perfis:</strong> {originData.perfis?.length > 0 ? originData.perfis.join(', ') : 'Nenhum'}
                </p>
                <p>
                  <strong>Permissões:</strong> {originData.permissoes?.length > 0 ? originData.permissoes.length : 0}
                </p>
                <p>
                  <strong>Empresas:</strong> {originData.empresas?.length > 0 ? originData.empresas.length : 0}
                </p>
                <p>
                  <strong>Unidades:</strong> {originData.unidades?.length > 0 ? originData.unidades.length : 0}
                </p>
              </div>
            </div>
          )}

          <div>
            <Label className="text-base font-semibold mb-3 block">
              Usuário de Destino (para onde copiar)
            </Label>
            <Select value={destino} onValueChange={setDestino}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o usuário" />
              </SelectTrigger>
              <SelectContent>
                {usuarios
                  .filter(u => u.id.toString() !== origem)
                  .map(usuario => (
                    <SelectItem key={usuario.id} value={usuario.id.toString()}>
                      {usuario.nome} ({usuario.email})
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-3">
            <Button
              onClick={handleCopiar}
              disabled={!origem || !destino || copiando}
              className="gap-2"
            >
              {copiando ? (
                <>
                  <Check className="w-4 h-4 animate-spin" />
                  Copiando...
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copiar Acessos
                </>
              )}
            </Button>
            <Button variant="outline" onClick={() => navigate('/ats/acessos')}>
              Cancelar
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
