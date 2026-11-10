import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Save } from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresa } from '@/contexts/EmpresaContext'
import { useToast } from '@/hooks/use-toast'

const ESTADOS = [
  { value: 'AC', label: 'Acre' },
  { value: 'AL', label: 'Alagoas' },
  { value: 'AP', label: 'Amapá' },
  { value: 'AM', label: 'Amazonas' },
  { value: 'BA', label: 'Bahia' },
  { value: 'CE', label: 'Ceará' },
  { value: 'DF', label: 'Distrito Federal' },
  { value: 'ES', label: 'Espírito Santo' },
  { value: 'GO', label: 'Goiás' },
  { value: 'MA', label: 'Maranhão' },
  { value: 'MT', label: 'Mato Grosso' },
  { value: 'MS', label: 'Mato Grosso do Sul' },
  { value: 'MG', label: 'Minas Gerais' },
  { value: 'PA', label: 'Pará' },
  { value: 'PB', label: 'Paraíba' },
  { value: 'PR', label: 'Paraná' },
  { value: 'PE', label: 'Pernambuco' },
  { value: 'PI', label: 'Piauí' },
  { value: 'RJ', label: 'Rio de Janeiro' },
  { value: 'RN', label: 'Rio Grande do Norte' },
  { value: 'RS', label: 'Rio Grande do Sul' },
  { value: 'RO', label: 'Rondônia' },
  { value: 'RR', label: 'Roraima' },
  { value: 'SC', label: 'Santa Catarina' },
  { value: 'SP', label: 'São Paulo' },
  { value: 'SE', label: 'Sergipe' },
  { value: 'TO', label: 'Tocantins' },
]

const FORM_INICIAL = {
  razao_social: '',
  nome_fantasia: '',
  cnpj: '',
  telefone: '',
  email: '',
  endereco: '',
  complemento: '',
  bairro: '',
  cidade: '',
  estado: '',
  cep: '',
  responsavel: '',
  status: 'ATIVA',
}

const normalizarCep = (valor) => {
  const numeros = String(valor || '').replace(/\D/g, '').slice(0, 8)
  if (numeros.length <= 5) return numeros
  return `${numeros.slice(0, 5)}-${numeros.slice(5)}`
}

const upper = (valor) => String(valor || '').trim().toUpperCase()

export default function UnidadeEdicao() {
  const navigate = useNavigate()
  const { id } = useParams()
  const { hasPermission } = useAuth()
  const { empresaSelecionada, carregarAcessos } = useEmpresa()

  const isNovo = !id || id === 'nova'
  const canCreateUnidade = hasPermission('unidades.criar') || hasPermission('unidades.editar')
  const canEditUnidade = hasPermission('unidades.editar')
  const canManage = isNovo ? canCreateUnidade : canEditUnidade
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [fetchingCep, setFetchingCep] = useState(false)
  const [enderecoBloqueado, setEnderecoBloqueado] = useState(false)
  const [formEmpresaId, setFormEmpresaId] = useState(empresaSelecionada?.id || null)
  const [form, setForm] = useState(FORM_INICIAL)

  useEffect(() => {
    carregarDados()
  }, [id, empresaSelecionada?.id])

  const carregarDados = async () => {
    try {
      setLoading(true)

      if (isNovo) {
        // Para novo: usar empresa selecionada no header
        setFormEmpresaId(empresaSelecionada?.id || null)
        setForm(FORM_INICIAL)
        setEnderecoBloqueado(false)
        return
      }

      const unidade = await api.getUnidade(Number(id))
      // empresa_pai_id é a empresa mãe da filial
      const rawPai = unidade.empresa_pai_id || unidade.empresa_id
      const fallbackPai = empresaSelecionada?.id && Number(empresaSelecionada.id) !== Number(id) ? empresaSelecionada.id : null
      setFormEmpresaId(rawPai || fallbackPai || null)
      setForm({
        razao_social: unidade.razao_social || '',
        nome_fantasia: unidade.nome_fantasia || '',
        cnpj: unidade.cnpj || '',
        telefone: unidade.telefone || '',
        email: unidade.email || '',
        endereco: upper(unidade.endereco),
        complemento: upper(unidade.complemento),
        bairro: upper(unidade.bairro),
        cidade: upper(unidade.cidade),
        estado: upper(unidade.estado).slice(0, 2),
        cep: normalizarCep(unidade.cep),
        responsavel: unidade.responsavel || '',
        status: unidade.status || 'ATIVA',
      })
    } catch (err) {
      toast({ title: 'Erro', description: err?.message || 'Erro ao carregar unidade', variant: 'destructive' })
      navigate('/ats/unidades')
    } finally {
      setLoading(false)
    }
  }

  const handleCepChange = async (e) => {
    const cepDigitado = e.target.value
    const cep = cepDigitado.replace(/\D/g, '').slice(0, 8)
    setForm(prev => ({ ...prev, cep: normalizarCep(cepDigitado) }))

    if (cep.length < 8) {
      setEnderecoBloqueado(false)
    }

    if (cep.length === 8) {
      try {
        setFetchingCep(true)
        const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`)
        const data = await response.json()
        
        if (data.erro) {
          setEnderecoBloqueado(false)
          toast({ title: 'CEP não encontrado', variant: 'destructive' })
          return
        }

        setForm(prev => ({
          ...prev,
          cep: normalizarCep(data.cep || cep),
          endereco: upper(data.logradouro || prev.endereco),
          bairro: upper(data.bairro || prev.bairro),
          cidade: upper(data.localidade || prev.cidade),
          estado: upper(data.uf || prev.estado).slice(0, 2),
        }))
        setEnderecoBloqueado(true)
        toast({ title: 'Endereço preenchido automaticamente' })
      } catch (err) {
        setEnderecoBloqueado(false)
        console.error('Erro ao buscar CEP:', err)
      } finally {
        setFetchingCep(false)
      }
    }
  }

  const handleSalvar = async () => {
    if (!canManage) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para alterar unidades.', variant: 'destructive' })
      return
    }

    if (!formEmpresaId) {
      toast({ title: 'Campo obrigatório', description: 'Selecione a empresa da unidade antes de salvar.', variant: 'destructive' })
      return
    }

    const nome = (form.nome_fantasia || form.razao_social || '').trim()
    if (!nome) {
      toast({ title: 'Campo obrigatório', description: 'Preencha pelo menos Nome Fantasia ou Razão Social.', variant: 'destructive' })
      return
    }

    if (!form.email || !form.telefone || !form.endereco || !form.bairro || !form.cidade || !form.estado || !form.cep) {
      toast({ title: 'Campos obrigatórios', description: 'Preencha todos os campos de contato e endereço.', variant: 'destructive' })
      return
    }

    // Validação de limites dos campos (espelha os limits do banco)
    const limites = [
      { campo: 'razao_social', label: 'Razão Social', max: 255 },
      { campo: 'nome_fantasia', label: 'Nome Fantasia', max: 255 },
      { campo: 'cnpj', label: 'CNPJ', max: 18 },
      { campo: 'email', label: 'E-mail', max: 255 },
      { campo: 'telefone', label: 'Telefone', max: 20 },
      { campo: 'complemento', label: 'Complemento', max: 100 },
      { campo: 'bairro', label: 'Bairro', max: 100 },
      { campo: 'cidade', label: 'Cidade', max: 100 },
      { campo: 'estado', label: 'Estado', max: 2 },
      { campo: 'cep', label: 'CEP', max: 9 },
      { campo: 'responsavel', label: 'Responsável', max: 255 },
      { campo: 'cargo_responsavel', label: 'Cargo do Responsável', max: 100 },
      { campo: 'logo_url', label: 'Logo URL', max: 255 },
    ]
    for (const { campo, label, max } of limites) {
      if ((form[campo] || '').length > max) {
        toast({ title: 'Campo muito longo', description: `${label} deve ter no máximo ${max} caracteres. (atual: ${form[campo].length})`, variant: 'destructive' })
        return
      }
    }

    let paiId = formEmpresaId || (empresaSelecionada?.id && Number(empresaSelecionada.id) !== Number(id) ? empresaSelecionada.id : null)
    if (id && Number(paiId) === Number(id)) {
      paiId = null
    }

    const payload = {
      ...form,
      empresa_pai_id: paiId,
      nome,
      tipo: 'UNIDADE',
      endereco: upper(form.endereco),
      complemento: upper(form.complemento),
      bairro: upper(form.bairro),
      cidade: upper(form.cidade),
      estado: upper(form.estado).slice(0, 2),
      cep: normalizarCep(form.cep),
    }

    try {
      setSaving(true)
      if (isNovo) {
        await api.createUnidade(payload)
        toast({ title: 'Sucesso', description: 'Unidade criada com sucesso.' })
      } else {
        await api.updateUnidade(Number(id), payload)
        toast({ title: 'Sucesso', description: 'Unidade atualizada com sucesso.' })
      }
      
      // Atualizar lista de acessos do usuário para refletir nova empresa/unidade
      if (carregarAcessos) {
        await carregarAcessos()
      }
      
      navigate(`/ats/unidades?empresa_id=${formEmpresaId}`)
    } catch (err) {
      const msg = err?.data?.erro || err?.data?.mensagem || err?.message || 'Erro ao salvar unidade.'
      toast({ title: 'Erro ao salvar', description: msg, variant: 'destructive' })
    } finally {
      setSaving(false)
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{isNovo ? 'Nova Unidade' : 'Editar Unidade'}</h1>
          <p className="text-muted-foreground mt-1">
            Cadastro de Unidade {empresaSelecionada && `(${empresaSelecionada.nome_fantasia || empresaSelecionada.razao_social || empresaSelecionada.nome})`}
          </p>
        </div>
        <Button variant="outline" className="gap-2" onClick={() => navigate('/ats/unidades')}>
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dados da Unidade</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Razao Social *</Label>
              <Input value={form.razao_social} onChange={(e) => setForm({ ...form, razao_social: e.target.value })} />
            </div>
            <div>
              <Label>Nome Fantasia *</Label>
              <Input value={form.nome_fantasia} onChange={(e) => setForm({ ...form, nome_fantasia: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>CNPJ</Label>
              <Input value={form.cnpj} onChange={(e) => setForm({ ...form, cnpj: e.target.value })} />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ATIVA">Ativa</SelectItem>
                  <SelectItem value="INATIVA">Inativa</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Telefone *</Label>
              <Input value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
            </div>
          </div>

          <div>
            <Label>E-mail *</Label>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>CEP *</Label>
              <Input value={form.cep} onChange={handleCepChange} maxLength={9} placeholder="00000-000" />
              {fetchingCep && <p className="text-xs text-muted-foreground mt-1">Consultando CEP...</p>}
            </div>
            <div>
              <Label>Endereco *</Label>
              <Input value={form.endereco} onChange={(e) => setForm({ ...form, endereco: upper(e.target.value) })} disabled={enderecoBloqueado || fetchingCep} />
            </div>
            <div>
              <Label>Complemento</Label>
              <Input value={form.complemento} onChange={(e) => setForm({ ...form, complemento: upper(e.target.value) })} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>Bairro *</Label>
              <Input value={form.bairro} onChange={(e) => setForm({ ...form, bairro: upper(e.target.value) })} disabled={enderecoBloqueado || fetchingCep} />
            </div>
            <div>
              <Label>Cidade *</Label>
              <Input value={form.cidade} onChange={(e) => setForm({ ...form, cidade: upper(e.target.value) })} disabled={enderecoBloqueado || fetchingCep} />
            </div>
            <div>
              <Label>Estado *</Label>
              <Select value={form.estado} onValueChange={(v) => setForm({ ...form, estado: upper(v).slice(0, 2) })} disabled={enderecoBloqueado || fetchingCep}>
                <SelectTrigger><SelectValue placeholder="UF" /></SelectTrigger>
                <SelectContent>
                  {ESTADOS.map(uf => (
                    <SelectItem key={uf.value} value={uf.value}>{uf.value} - {uf.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2" />
            <div>
              <Label>Responsavel</Label>
              <Input value={form.responsavel} onChange={(e) => setForm({ ...form, responsavel: e.target.value })} />
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => navigate('/ats/unidades')}>Cancelar</Button>
            <Button onClick={handleSalvar} disabled={saving || !canManage}>
              <Save className="w-4 h-4 mr-2" />
              {saving ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
