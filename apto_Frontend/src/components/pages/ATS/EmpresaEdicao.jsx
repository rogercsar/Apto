import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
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
  nome: '',
  razao_social: '',
  nome_fantasia: '',
  cnpj: '',
  tipo: 'MATRIZ',
  empresa_pai_id: '',
  status: 'ATIVA',
  telefone: '',
  email: '',
  endereco: '',
  bairro: '',
  cidade: '',
  estado: '',
  cep: '',
  responsavel: '',
  cargo_responsavel: '',
  descricao: '',
  logo_url: '',
  carreiras_url: '',
  carreiras_descricao: '',
  carreiras_banner_url: '',
}

export default function EmpresaEdicao() {
  const navigate = useNavigate()
  const { id } = useParams()
  const { hasPermission } = useAuth()
  const { empresaSelecionada, carregarAcessos } = useEmpresa()

  const isNovo = !id || id === 'nova'
  // Verificar se usuário tem permissão via perfil de acesso usando hasPermission do contexto
  const canManage = hasPermission('empresas.editar') || hasPermission('empresas.criar') || hasPermission('unidades.editar') || hasPermission('unidades.criar')
  const { toast } = useToast()

  const [loading, setLoading] = useState(!isNovo)
  const [saving, setSaving] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [uploadingBanner, setUploadingBanner] = useState(false)
  const [fetchingCep, setFetchingCep] = useState(false)
  const [enderecoBloqueado, setEnderecoBloqueado] = useState(false)
  const [empresaId, setEmpresaId] = useState(isNovo ? null : Number(id))
  const [form, setForm] = useState(FORM_INICIAL)

  const normalizarCep = (valor) => {
    const numeros = String(valor || '').replace(/\D/g, '').slice(0, 8)
    if (numeros.length <= 5) return numeros
    return `${numeros.slice(0, 5)}-${numeros.slice(5)}`
  }

  const upper = (valor) => String(valor || '').trim().toUpperCase()

  useEffect(() => {
    if (!isNovo && id) {
      loadEmpresa(Number(id))
    }
  }, [id, isNovo])

  useEffect(() => {
    if (isNovo && empresaSelecionada?.id) {
      setForm((prev) => ({
        ...prev,
        empresa_pai_id: prev.tipo === 'FILIAL' ? String(empresaSelecionada.id) : '',
      }))
    }
  }, [empresaSelecionada?.id, isNovo])

  const loadEmpresa = async (empresaIdParam) => {
    try {
      setLoading(true)
      const full = await api.getEmpresa(empresaIdParam)
      setEmpresaId(full.id)
      setForm({
        nome: full.nome || full.nome_fantasia || full.razao_social || '',
        razao_social: full.razao_social || full.nome || '',
        nome_fantasia: full.nome_fantasia || '',
        cnpj: full.cnpj || '',
        tipo: full.tipo || 'MATRIZ',
        empresa_pai_id: full.empresa_pai_id ? String(full.empresa_pai_id) : '',
        status: full.status || 'ATIVA',
        telefone: full.telefone || '',
        email: full.email || '',
        endereco: upper(full.endereco),
        bairro: upper(full.bairro),
        cidade: upper(full.cidade),
        estado: upper(full.estado).slice(0, 2),
        cep: normalizarCep(full.cep),
        responsavel: full.responsavel || '',
        cargo_responsavel: full.cargo_responsavel || '',
        descricao: full.descricao || '',
        logo_url: full.logo_url || '',
        carreiras_url: full.carreiras_url || '',
        carreiras_descricao: full.carreiras_descricao || '',
        carreiras_banner_url: full.carreiras_banner_url || '',
      })
    } catch (err) {
      toast({ title: 'Erro', description: err?.message || 'Erro ao carregar empresa', variant: 'destructive' })
      navigate('/ats/empresas')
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

  const validarImagem = (arquivo, maxMb) => {
    if (!arquivo) return 'Arquivo inválido'
    const tiposPermitidos = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
    if (!tiposPermitidos.includes(arquivo.type)) {
      return 'Formato inválido. Use PNG, JPG, WEBP ou SVG.'
    }
    if (arquivo.size > maxMb * 1024 * 1024) {
      return `Arquivo excede o limite de ${maxMb}MB.`
    }
    return null
  }

  const handleSave = async () => {
    if (!canManage) {
      toast({ title: 'Acesso negado', description: 'Sem permissão para alterar empresas.', variant: 'destructive' })
      return
    }

    const nomeNormalizado = (form.nome || form.nome_fantasia || form.razao_social || '').trim()
    if (!nomeNormalizado) {
      toast({ title: 'Campo obrigatório', description: 'Preencha o Nome da empresa.', variant: 'destructive' })
      return
    }

    if (!form.razao_social || !form.cnpj) {
      toast({ title: 'Campos obrigatórios', description: 'Preencha Razão Social e CNPJ.', variant: 'destructive' })
      return
    }

    if (!form.email || !form.telefone || !form.endereco || !form.bairro || !form.cidade || !form.estado || !form.cep) {
      toast({ title: 'Campos obrigatórios', description: 'Preencha todos os campos de contato e endereço.', variant: 'destructive' })
      return
    }

    // Validação de limites dos campos (espelha os limites do banco)
    const limites = [
      { campo: 'nome', label: 'Nome', max: 255 },
      { campo: 'razao_social', label: 'Razão Social', max: 255 },
      { campo: 'nome_fantasia', label: 'Nome Fantasia', max: 255 },
      { campo: 'cnpj', label: 'CNPJ', max: 18 },
      { campo: 'email', label: 'E-mail', max: 255 },
      { campo: 'telefone', label: 'Telefone', max: 20 },
      { campo: 'bairro', label: 'Bairro', max: 100 },
      { campo: 'cidade', label: 'Cidade', max: 100 },
      { campo: 'estado', label: 'Estado', max: 2 },
      { campo: 'cep', label: 'CEP', max: 9 },
      { campo: 'responsavel', label: 'Responsável', max: 255 },
      { campo: 'cargo_responsavel', label: 'Cargo do Responsável', max: 100 },
      { campo: 'logo_url', label: 'Logo URL', max: 255 },
      { campo: 'carreiras_url', label: 'URL de Carreiras', max: 255 },
      { campo: 'carreiras_banner_url', label: 'Banner URL', max: 255 },
    ]
    for (const { campo, label, max } of limites) {
      if ((form[campo] || '').length > max) {
        toast({ title: 'Campo muito longo', description: `${label} deve ter no máximo ${max} caracteres. (atual: ${form[campo].length})`, variant: 'destructive' })
        return
      }
    }

    const currentTipo = form.tipo || 'MATRIZ'
    let calculatedEmpresaPaiId = null
    if (currentTipo === 'FILIAL') {
      const raw = form.empresa_pai_id || (isNovo ? empresaSelecionada?.id : null)
      if (raw && Number(raw) !== Number(empresaId)) {
        calculatedEmpresaPaiId = Number(raw)
      }
    }

    const payload = {
      ...form,
      nome: nomeNormalizado,
      tipo: currentTipo,
      empresa_pai_id: calculatedEmpresaPaiId,
      endereco: upper(form.endereco),
      bairro: upper(form.bairro),
      cidade: upper(form.cidade),
      estado: upper(form.estado).slice(0, 2),
      cep: normalizarCep(form.cep),
    }

    console.log('[EmpresaEdicao] Payload preparado:', {
      nome: payload.nome,
      tipo: payload.tipo,
      empresa_pai_id: payload.empresa_pai_id,
      cnpj: payload.cnpj,
    })

    try {
      setSaving(true)
      const headers = empresaSelecionada?.id 
        ? { 'X-Empresa-Id': String(empresaSelecionada.id) }
        : {}
      
      if (empresaId) {
        await api.updateEmpresa(empresaId, payload)
        toast({ title: 'Sucesso', description: 'Empresa atualizada com sucesso.' })
      } else {
        await api.createEmpresa(payload, headers)
        toast({ title: 'Sucesso', description: 'Empresa criada com sucesso.' })
      }
      
      // Atualizar lista de acessos do usuário para refletir nova empresa/unidade
      if (carregarAcessos) {
        await carregarAcessos()
      }
      
      navigate('/ats/empresas')
    } catch (err) {
      const msgErro = err?.data?.erro || err?.data?.mensagem || err?.message || 'Erro ao salvar empresa.'
      toast({ title: 'Erro ao salvar', description: msgErro, variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  const handleUploadLogo = async (event) => {
    const arquivo = event.target.files?.[0]
    event.target.value = ''
    if (!arquivo || !empresaId) {
      toast({ title: 'Atenção', description: 'Salve a empresa antes de enviar logo.', variant: 'destructive' })
      return
    }

    const erro = validarImagem(arquivo, 2)
    if (erro) {
      toast({ title: 'Arquivo inválido', description: erro, variant: 'destructive' })
      return
    }

    try {
      setUploadingLogo(true)
      const response = await api.uploadLogoEmpresa(empresaId, arquivo)
      if (response?.logo_url) {
        setForm((prev) => ({ ...prev, logo_url: response.logo_url }))
        toast({ title: 'Sucesso', description: 'Logo enviado com sucesso.' })
      }
    } catch (err) {
      toast({ title: 'Erro ao enviar logo', description: err?.message || 'Erro ao enviar logo.', variant: 'destructive' })
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleUploadBanner = async (event) => {
    const arquivo = event.target.files?.[0]
    event.target.value = ''
    if (!arquivo || !empresaId) {
      toast({ title: 'Atenção', description: 'Salve a empresa antes de enviar banner.', variant: 'destructive' })
      return
    }

    const erro = validarImagem(arquivo, 5)
    if (erro) {
      toast({ title: 'Arquivo inválido', description: erro, variant: 'destructive' })
      return
    }

    try {
      setUploadingBanner(true)
      const response = await api.uploadBannerCarreirasEmpresa(empresaId, arquivo)
      if (response?.carreiras_banner_url) {
        setForm((prev) => ({ ...prev, carreiras_banner_url: response.carreiras_banner_url }))
        toast({ title: 'Sucesso', description: 'Banner enviado com sucesso.' })
      }
    } catch (err) {
      toast({ title: 'Erro ao enviar banner', description: err?.message || 'Erro ao enviar banner.', variant: 'destructive' })
    } finally {
      setUploadingBanner(false)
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
          <h1 className="text-3xl font-bold">{isNovo ? 'Nova Empresa' : 'Editar Empresa'}</h1>
          <p className="text-muted-foreground mt-1">Tela dedicada para cadastro e edição da empresa</p>
        </div>
        <Button variant="outline" className="gap-2" onClick={() => navigate('/ats/empresas')}>
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dados da Empresa</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Nome *</Label>
              <Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
            </div>
            <div>
              <Label>Razão Social *</Label>
              <Input value={form.razao_social} onChange={(e) => setForm({ ...form, razao_social: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Nome Fantasia</Label>
              <Input value={form.nome_fantasia} onChange={(e) => setForm({ ...form, nome_fantasia: e.target.value })} />
            </div>
            <div>
              <Label>CNPJ *</Label>
              <Input value={form.cnpj} onChange={(e) => setForm({ ...form, cnpj: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-1">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ATIVA">Ativa</SelectItem>
                  <SelectItem value="INATIVA">Inativa</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-1">
              <Label>Tipo</Label>
              <Select value={form.tipo || 'MATRIZ'} onValueChange={(v) => setForm((prev) => ({
                ...prev,
                tipo: v,
                empresa_pai_id: v === 'FILIAL'
                  ? (prev.empresa_pai_id || (empresaSelecionada?.id && Number(empresaSelecionada.id) !== Number(empresaId) ? String(empresaSelecionada.id) : ''))
                  : '',
              }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="MATRIZ">Matriz</SelectItem>
                  <SelectItem value="FILIAL">Filial</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Telefone *</Label>
              <Input value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
            </div>
            <div>
              <Label>E-mail *</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>CEP *</Label>
              <Input value={form.cep} onChange={handleCepChange} maxLength={9} placeholder="00000-000" />
              {fetchingCep && <p className="text-xs text-muted-foreground mt-1">Consultando CEP...</p>}
            </div>
            <div>
              <Label>Logradouro *</Label>
              <Input value={form.endereco} onChange={(e) => setForm({ ...form, endereco: upper(e.target.value) })} disabled={enderecoBloqueado} />
            </div>
            <div>
              <Label>Bairro *</Label>
              <Input value={form.bairro} onChange={(e) => setForm({ ...form, bairro: upper(e.target.value) })} disabled={enderecoBloqueado} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>Cidade *</Label>
              <Input value={form.cidade} onChange={(e) => setForm({ ...form, cidade: upper(e.target.value) })} disabled={enderecoBloqueado} />
            </div>
            <div>
              <Label>Estado *</Label>
              <Select value={form.estado} onValueChange={(v) => setForm({ ...form, estado: upper(v).slice(0, 2) })} disabled={enderecoBloqueado}>
                <SelectTrigger><SelectValue placeholder="UF" /></SelectTrigger>
                <SelectContent>
                  {ESTADOS.map(uf => (
                    <SelectItem key={uf.value} value={uf.value}>{uf.value} - {uf.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Responsável</Label>
              <Input value={form.responsavel} onChange={(e) => setForm({ ...form, responsavel: e.target.value })} />
            </div>
          </div>

          <div>
            <Label>Descrição</Label>
            <Textarea value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} rows={3} />
          </div>

          <Separator />

          <div>
            <Label>Logo</Label>
            <Input value={form.logo_url} onChange={(e) => setForm({ ...form, logo_url: e.target.value })} placeholder="https://..." />
            <div className="mt-2">
              <Input type="file" accept="image/*" onChange={handleUploadLogo} disabled={uploadingLogo || !canManage || !empresaId} />
            </div>
          </div>

          <div>
            <Label>Página de Carreiras URL</Label>
            <Input value={form.carreiras_url} onChange={(e) => setForm({ ...form, carreiras_url: e.target.value })} placeholder="https://..." />
          </div>

          <div>
            <Label>Descrição para Candidatos</Label>
            <Textarea value={form.carreiras_descricao} onChange={(e) => setForm({ ...form, carreiras_descricao: e.target.value })} rows={3} />
          </div>

          <div>
            <Label>Banner de Carreiras</Label>
            <Input value={form.carreiras_banner_url} onChange={(e) => setForm({ ...form, carreiras_banner_url: e.target.value })} placeholder="https://..." />
            <div className="mt-2">
              <Input type="file" accept="image/*" onChange={handleUploadBanner} disabled={uploadingBanner || !canManage || !empresaId} />
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => navigate('/ats/empresas')}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving || !canManage}>
              <Save className="w-4 h-4 mr-2" />
              {saving ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
