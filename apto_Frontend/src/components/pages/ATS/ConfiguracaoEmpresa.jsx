import React, { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Building2, Save, Plus, Edit, Trash2, Users, Upload, ExternalLink, Settings
} from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'

export default function ConfiguracaoEmpresa() {
  const location = useLocation()
  const { user } = useAuth()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingUnidade, setSavingUnidade] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [uploadingBanner, setUploadingBanner] = useState(false)
  const [empresas, setEmpresas] = useState([])
  const [selectedEmpresaId, setSelectedEmpresaId] = useState(null)
  const [empresa, setEmpresa] = useState(null)
  const [unidades, setUnidades] = useState([])
  const [activeTab, setActiveTab] = useState('empresa')
  const [unidadeDialogOpen, setUnidadeDialogOpen] = useState(false)
  const [editingUnidade, setEditingUnidade] = useState(null)

  // Empresa form
  const [form, setForm] = useState({
    razao_social: '', nome_fantasia: '', cnpj: '', tipo: 'MATRIZ',
    telefone: '', email: '', endereco: '', bairro: '', cidade: '', estado: '', cep: '',
    responsavel: '', cargo_responsavel: '', descricao: '', logo_url: '',
    carreiras_url: '', carreiras_descricao: '', carreiras_banner_url: '',
  })

  // Unidade form
  const [unidadeForm, setUnidadeForm] = useState({
    razao_social: '', nome_fantasia: '', cnpj: '', tipo: 'FILIAL',
    telefone: '', email: '', endereco: '', complemento: '', bairro: '', cidade: '', estado: '', cep: '',
    responsavel: '', status: 'ATIVA',
  })

  useEffect(() => {
    loadEmpresa()
  }, [])

  useEffect(() => {
    if (location.pathname === '/ats/unidades') {
      setActiveTab('unidades')
      return
    }

    setActiveTab('empresa')
  }, [location.pathname])

  const canManageCompanyProfile = ['SUPERADMIN', 'ADMIN', 'ADMINISTRADOR_ATS'].includes(user?.tipo_usuario)
  const isUnidadesModule = location.pathname === '/ats/unidades'

  const loadUnidades = async () => {
    try {
      const response = await api.getUnidades()
      const lista = Array.isArray(response) ? response : response?.unidades || []
      setUnidades(lista)
    } catch (err) {
      console.error('Erro ao carregar unidades:', err)
      setUnidades([])
    }
  }

  const loadEmpresa = async (empresaId = null) => {
    try {
      setLoading(true)
      const data = await api.getEmpresas()
      const listaEmpresas = Array.isArray(data) ? data : data?.empresas || []
      setEmpresas(listaEmpresas)

      if (listaEmpresas.length > 0) {
        const empresaAlvoId = empresaId || selectedEmpresaId || listaEmpresas[0].id
        const emp = await api.getEmpresa(empresaAlvoId)

        setSelectedEmpresaId(emp.id)
        setEmpresa(emp)
        setForm(prev => ({
          ...prev,
          razao_social: emp.razao_social || emp.nome || '',
          nome_fantasia: emp.nome_fantasia || '',
          cnpj: emp.cnpj || '',
          tipo: emp.tipo || 'MATRIZ',
          telefone: emp.telefone || '',
          email: emp.email || '',
          endereco: emp.endereco || '',
          bairro: emp.bairro || '',
          cidade: emp.cidade || '',
          estado: emp.estado || '',
          cep: emp.cep || '',
          responsavel: emp.responsavel || '',
          cargo_responsavel: emp.cargo_responsavel || '',
          descricao: emp.descricao || '',
          logo_url: emp.logo_url || '',
          carreiras_url: emp.carreiras_url || '',
          carreiras_descricao: emp.carreiras_descricao || '',
          carreiras_banner_url: emp.carreiras_banner_url || '',
        }))

        await loadUnidades()
      } else {
        setEmpresa(null)
        setSelectedEmpresaId(null)
        setUnidades([])
      }
    } catch (err) {
      console.error('Erro ao carregar empresa:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSelectEmpresa = (empresaId) => {
    const idNumerico = Number(empresaId)
    setSelectedEmpresaId(idNumerico)
    loadEmpresa(idNumerico)
  }

  const handleSaveEmpresa = async () => {
    try {
      if (!canManageCompanyProfile) {
        window.alert('Seu perfil não tem permissão para alterar dados da empresa.')
        return
      }

      setSaving(true)
      if (empresa?.id) {
        await api.updateEmpresa(empresa.id, form)
      } else {
        await api.createEmpresa(form)
      }
      loadEmpresa()
    } catch (err) {
      console.error('Erro ao salvar empresa:', err)
    } finally {
      setSaving(false)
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

  const handleUploadLogo = async (event) => {
    const arquivo = event.target.files?.[0]
    event.target.value = ''
    if (!arquivo || !empresa?.id) return

    if (!canManageCompanyProfile) {
      window.alert('Seu perfil não tem permissão para enviar logo.')
      return
    }

    const erro = validarImagem(arquivo, 2)
    if (erro) {
      window.alert(erro)
      return
    }

    try {
      setUploadingLogo(true)
      const response = await api.uploadLogoEmpresa(empresa.id, arquivo)
      if (response?.logo_url) {
        setForm(prev => ({ ...prev, logo_url: response.logo_url }))
      }
      await loadEmpresa()
    } catch (err) {
      window.alert(err?.message || 'Erro ao enviar logo')
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleUploadBanner = async (event) => {
    const arquivo = event.target.files?.[0]
    event.target.value = ''
    if (!arquivo || !empresa?.id) return

    if (!canManageCompanyProfile) {
      window.alert('Seu perfil não tem permissão para enviar banner.')
      return
    }

    const erro = validarImagem(arquivo, 5)
    if (erro) {
      window.alert(erro)
      return
    }

    try {
      setUploadingBanner(true)
      const response = await api.uploadBannerCarreirasEmpresa(empresa.id, arquivo)
      if (response?.carreiras_banner_url) {
        setForm(prev => ({ ...prev, carreiras_banner_url: response.carreiras_banner_url }))
      }
      await loadEmpresa()
    } catch (err) {
      window.alert(err?.message || 'Erro ao enviar banner')
    } finally {
      setUploadingBanner(false)
    }
  }

  const openCreateUnidade = () => {
    setEditingUnidade(null)
    setUnidadeForm({
      razao_social: '', nome_fantasia: '', cnpj: '', tipo: 'FILIAL',
      telefone: '', email: '', endereco: '', complemento: '', bairro: '', cidade: '', estado: '', cep: '',
      responsavel: '', status: 'ATIVA',
    })
    setUnidadeDialogOpen(true)
  }

  const openEditUnidade = (unidade) => {
    setEditingUnidade(unidade)
    setUnidadeForm({
      razao_social: unidade.razao_social || '',
      nome_fantasia: unidade.nome_fantasia || '',
      cnpj: unidade.cnpj || '',
      tipo: unidade.tipo || 'FILIAL',
      telefone: unidade.telefone || '',
      email: unidade.email || '',
      endereco: unidade.endereco || '',
      complemento: unidade.complemento || '',
      bairro: unidade.bairro || '',
      cidade: unidade.cidade || '',
      estado: unidade.estado || '',
      cep: unidade.cep || '',
      responsavel: unidade.responsavel || '',
      status: unidade.status || 'ATIVA',
    })
    setUnidadeDialogOpen(true)
  }

  const buildPayloadUnidade = () => {
    const nomeBase = (unidadeForm.nome_fantasia || unidadeForm.razao_social || '').trim()

    return {
      nome: nomeBase,
      razao_social: unidadeForm.razao_social,
      nome_fantasia: unidadeForm.nome_fantasia,
      cnpj: unidadeForm.cnpj,
      tipo: unidadeForm.tipo,
      telefone: unidadeForm.telefone,
      email: unidadeForm.email,
      endereco: unidadeForm.endereco,
      complemento: unidadeForm.complemento,
      bairro: unidadeForm.bairro,
      cidade: unidadeForm.cidade,
      estado: unidadeForm.estado,
      cep: unidadeForm.cep,
      responsavel: unidadeForm.responsavel,
      status: unidadeForm.status,
    }
  }

  const handleSaveUnidade = async () => {
    try {
      if (!canManageCompanyProfile) {
        window.alert('Seu perfil não tem permissão para cadastrar ou editar unidades.')
        return
      }

      const payload = buildPayloadUnidade()
      if (!payload.nome) {
        window.alert('Informe pelo menos o Nome Fantasia ou a Razão Social da unidade.')
        return
      }

      setSavingUnidade(true)

      if (editingUnidade?.id) {
        await api.updateUnidade(editingUnidade.id, payload)
      } else {
        await api.createUnidade(payload)
      }

      setUnidadeDialogOpen(false)
      await loadEmpresa(empresa?.id)
    } catch (err) {
      window.alert(err?.message || 'Erro ao salvar unidade')
    } finally {
      setSavingUnidade(false)
    }
  }

  const handleDeleteUnidade = async (unidade) => {
    try {
      if (!canManageCompanyProfile) {
        window.alert('Seu perfil não tem permissão para inativar unidades.')
        return
      }

      const nome = unidade?.nome_fantasia || unidade?.razao_social || unidade?.nome || 'esta unidade'
      const confirmou = window.confirm(`Deseja inativar ${nome}?`)
      if (!confirmou) return

      await api.deleteUnidade(unidade.id)
      await loadEmpresa(empresa?.id)
    } catch (err) {
      window.alert(err?.message || 'Erro ao inativar unidade')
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
      <div>
        <h1 className="text-3xl font-bold">{isUnidadesModule ? 'Submódulo de Unidades' : 'Módulo de Empresas'}</h1>
        <p className="text-muted-foreground mt-1">
          {isUnidadesModule
            ? 'Cadastre e mantenha as filiais/unidades da empresa ativa.'
            : 'Cadastre empresas, consulte todas as empresas disponíveis e configure branding/carreiras.'}
        </p>
      </div>

      {!isUnidadesModule && empresas.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div>
                <Label>Empresa ativa</Label>
                <Select value={String(selectedEmpresaId || '')} onValueChange={handleSelectEmpresa}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma empresa" />
                  </SelectTrigger>
                  <SelectContent>
                    {empresas.map(item => (
                      <SelectItem key={item.id} value={String(item.id)}>
                        {item.nome_fantasia || item.razao_social || item.nome || `Empresa ${item.id}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="text-sm text-muted-foreground">
                {empresas.length} empresa(s) encontrada(s)
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          {isUnidadesModule ? (
            <TabsTrigger value="unidades">Unidades / Filiais</TabsTrigger>
          ) : (
            <>
              <TabsTrigger value="empresa">Cadastro da Empresa</TabsTrigger>
              <TabsTrigger value="carreiras">Página de Carreiras</TabsTrigger>
              <TabsTrigger value="usuarios">Perfis de Usuários</TabsTrigger>
            </>
          )}
        </TabsList>

        {/* === Tab Dados da Empresa (§2.2, §3.1) === */}
        <TabsContent value="empresa">
          <Card>
            <CardHeader><CardTitle>Dados Cadastrais</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Razão Social *</Label>
                  <Input value={form.razao_social} onChange={e => setForm({ ...form, razao_social: e.target.value })} />
                </div>
                <div>
                  <Label>Nome Fantasia *</Label>
                  <Input value={form.nome_fantasia} onChange={e => setForm({ ...form, nome_fantasia: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>CNPJ *</Label>
                  <Input value={form.cnpj} onChange={e => setForm({ ...form, cnpj: e.target.value })} placeholder="00.000.000/0000-00" />
                </div>
                <div>
                  <Label>Tipo *</Label>
                  <Select value={form.tipo} onValueChange={v => setForm({ ...form, tipo: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MATRIZ">Matriz</SelectItem>
                      <SelectItem value="FILIAL">Filial</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />
              <h4 className="font-semibold">Endereço</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <Label>Logradouro</Label>
                  <Input value={form.endereco} onChange={e => setForm({ ...form, endereco: e.target.value })} />
                </div>
                <div>
                  <Label>Bairro</Label>
                  <Input value={form.bairro} onChange={e => setForm({ ...form, bairro: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label>Cidade</Label>
                  <Input value={form.cidade} onChange={e => setForm({ ...form, cidade: e.target.value })} />
                </div>
                <div>
                  <Label>Estado</Label>
                  <Input value={form.estado} onChange={e => setForm({ ...form, estado: e.target.value })} />
                </div>
                <div>
                  <Label>CEP</Label>
                  <Input value={form.cep} onChange={e => setForm({ ...form, cep: e.target.value })} />
                </div>
              </div>

              <Separator />
              <h4 className="font-semibold">Contato</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Telefone *</Label>
                  <Input value={form.telefone} onChange={e => setForm({ ...form, telefone: e.target.value })} />
                </div>
                <div>
                  <Label>E-mail *</Label>
                  <Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Responsável *</Label>
                  <Input value={form.responsavel} onChange={e => setForm({ ...form, responsavel: e.target.value })} />
                </div>
                <div>
                  <Label>Cargo do Responsável</Label>
                  <Input value={form.cargo_responsavel} onChange={e => setForm({ ...form, cargo_responsavel: e.target.value })} />
                </div>
              </div>

              <Separator />
              <div>
                <Label>Descrição Institucional</Label>
                <Textarea value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} rows={4} />
              </div>
              <div>
                <Label>URL do Logo</Label>
                <Input value={form.logo_url} onChange={e => setForm({ ...form, logo_url: e.target.value })} placeholder="https://..." />
                <div className="mt-2 flex flex-col gap-2 md:flex-row md:items-center">
                  <Label htmlFor="upload-logo" className="text-sm text-muted-foreground">Upload (PNG/JPG/WEBP/SVG, até 2MB)</Label>
                  <Input
                    id="upload-logo"
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleUploadLogo}
                    disabled={uploadingLogo || !canManageCompanyProfile}
                    className="max-w-sm"
                  />
                </div>
                {uploadingLogo && <p className="text-xs text-muted-foreground mt-1">Enviando logo...</p>}
                {form.logo_url && (
                  <img src={form.logo_url} alt="Logo" className="mt-2 max-w-[150px] max-h-[80px] object-contain" onError={e => e.target.style.display = 'none'} />
                )}
              </div>

              <Button onClick={handleSaveEmpresa} disabled={saving || !canManageCompanyProfile} className="gap-2">
                <Save className="w-4 h-4" />
                {saving ? 'Salvando...' : 'Salvar Alterações'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* === Tab Unidades (§2.1, §2.2) === */}
        <TabsContent value="unidades">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Unidades / Filiais</CardTitle>
              <Button size="sm" className="gap-2" onClick={openCreateUnidade} disabled={!canManageCompanyProfile}>
                <Plus className="w-4 h-4" />Nova Unidade
              </Button>
            </CardHeader>
            <CardContent>
              {unidades.length === 0 ? (
                <div className="text-center py-8">
                  <Building2 className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
                  <p className="text-muted-foreground">Nenhuma unidade cadastrada</p>
                  <Button className="mt-4 gap-2" size="sm" onClick={openCreateUnidade} disabled={!canManageCompanyProfile}>
                    <Plus className="w-4 h-4" />Cadastrar Unidade
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {unidades.map(u => (
                    <div key={u.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4" />
                          <span className="font-semibold">{u.nome_fantasia || u.razao_social}</span>
                          <Badge variant={u.status === 'ATIVA' ? 'default' : 'secondary'}>
                            {u.status === 'ATIVA' ? 'Ativa' : 'Inativa'}
                          </Badge>
                          <Badge variant="outline">{u.tipo || 'FILIAL'}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{u.cnpj} | {u.cidade}/{u.estado}</p>
                      </div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEditUnidade(u)} disabled={!canManageCompanyProfile}>
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDeleteUnidade(u)} disabled={!canManageCompanyProfile}>
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* === Tab Página de Carreiras (§3.1) === */}
        <TabsContent value="carreiras">
          <Card>
            <CardHeader><CardTitle>Configuração da Página de Carreiras</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>URL da Página de Carreiras</Label>
                <Input value={form.carreiras_url} onChange={e => setForm({ ...form, carreiras_url: e.target.value })} placeholder="https://empresa.com/carreiras" />
              </div>
              <div>
                <Label>Descrição para Candidatos</Label>
                <Textarea value={form.carreiras_descricao} onChange={e => setForm({ ...form, carreiras_descricao: e.target.value })} rows={4} placeholder="Texto exibido na página de carreiras para atrair candidatos..." />
              </div>
              <div>
                <Label>URL do Banner</Label>
                <Input value={form.carreiras_banner_url} onChange={e => setForm({ ...form, carreiras_banner_url: e.target.value })} placeholder="https://..." />
                <div className="mt-2 flex flex-col gap-2 md:flex-row md:items-center">
                  <Label htmlFor="upload-banner" className="text-sm text-muted-foreground">Upload (PNG/JPG/WEBP/SVG, até 5MB)</Label>
                  <Input
                    id="upload-banner"
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleUploadBanner}
                    disabled={uploadingBanner || !canManageCompanyProfile}
                    className="max-w-sm"
                  />
                </div>
                {uploadingBanner && <p className="text-xs text-muted-foreground mt-1">Enviando banner...</p>}
                {form.carreiras_banner_url && (
                  <img src={form.carreiras_banner_url} alt="Banner" className="mt-2 max-w-full max-h-[150px] object-cover rounded" onError={e => e.target.style.display = 'none'} />
                )}
              </div>
              <Button onClick={handleSaveEmpresa} disabled={saving || !canManageCompanyProfile} className="gap-2">
                <Save className="w-4 h-4" />
                {saving ? 'Salvando...' : 'Atualizar Página de Carreiras'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* === Tab Perfis de Usuários (§3.2) === */}
        <TabsContent value="usuarios">
          <Card>
            <CardHeader><CardTitle>Perfis de Acesso</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  { perfil: 'Administrador', desc: 'Controle total sobre todas as funcionalidades do sistema' },
                  { perfil: 'Decisor', desc: 'Revisão e aprovação de etapas, acesso a relatórios e dashboards' },
                  { perfil: 'Analista', desc: 'Operação diária: criação/edição de vagas, triagem, entrevistas' },
                  { perfil: 'Convidado', desc: 'Acesso limitado para visualização ou participação pontual' },
                ].map(item => (
                  <div key={item.perfil} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <p className="font-semibold">{item.perfil}</p>
                      <p className="text-sm text-muted-foreground">{item.desc}</p>
                    </div>
                    <Button size="sm" variant="outline" className="gap-1">
                      <Settings className="w-3 h-3" />Gerenciar
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog Unidade */}
      <Dialog open={unidadeDialogOpen} onOpenChange={setUnidadeDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingUnidade ? 'Editar Unidade' : 'Nova Unidade'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Razão Social *</Label>
                <Input value={unidadeForm.razao_social} onChange={e => setUnidadeForm({ ...unidadeForm, razao_social: e.target.value })} />
              </div>
              <div>
                <Label>Nome Fantasia *</Label>
                <Input value={unidadeForm.nome_fantasia} onChange={e => setUnidadeForm({ ...unidadeForm, nome_fantasia: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label>CNPJ *</Label>
                <Input value={unidadeForm.cnpj} onChange={e => setUnidadeForm({ ...unidadeForm, cnpj: e.target.value })} />
              </div>
              <div>
                <Label>Tipo</Label>
                <Select value={unidadeForm.tipo} onValueChange={v => setUnidadeForm({ ...unidadeForm, tipo: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FILIAL">Filial</SelectItem>
                    <SelectItem value="MATRIZ">Matriz</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={unidadeForm.status} onValueChange={v => setUnidadeForm({ ...unidadeForm, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ATIVA">Ativa</SelectItem>
                    <SelectItem value="INATIVA">Inativa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Separator />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Endereço</Label>
                <Input value={unidadeForm.endereco} onChange={e => setUnidadeForm({ ...unidadeForm, endereco: e.target.value })} />
              </div>
              <div>
                <Label>Complemento</Label>
                <Input value={unidadeForm.complemento} onChange={e => setUnidadeForm({ ...unidadeForm, complemento: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label>Bairro</Label>
                <Input value={unidadeForm.bairro} onChange={e => setUnidadeForm({ ...unidadeForm, bairro: e.target.value })} />
              </div>
              <div>
                <Label>Cidade</Label>
                <Input value={unidadeForm.cidade} onChange={e => setUnidadeForm({ ...unidadeForm, cidade: e.target.value })} />
              </div>
              <div>
                <Label>Estado</Label>
                <Input value={unidadeForm.estado} onChange={e => setUnidadeForm({ ...unidadeForm, estado: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Telefone *</Label>
                <Input value={unidadeForm.telefone} onChange={e => setUnidadeForm({ ...unidadeForm, telefone: e.target.value })} />
              </div>
              <div>
                <Label>E-mail *</Label>
                <Input value={unidadeForm.email} onChange={e => setUnidadeForm({ ...unidadeForm, email: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Responsável *</Label>
              <Input value={unidadeForm.responsavel} onChange={e => setUnidadeForm({ ...unidadeForm, responsavel: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setUnidadeDialogOpen(false)}>Cancelar</Button>
            <Button className="gap-2" onClick={handleSaveUnidade} disabled={savingUnidade || !canManageCompanyProfile}>
              <Save className="w-4 h-4" />{savingUnidade ? 'Salvando...' : (editingUnidade ? 'Salvar' : 'Criar Unidade')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
