import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useState, useEffect } from 'react'
import { AlertCircle, Save, X } from 'lucide-react'
import { toDateInputValue } from '@/utils/dateUtils'

const ESTADOS_CIVIS = [
  { value: 'solteiro', label: 'Solteiro(a)' },
  { value: 'casado', label: 'Casado(a)' },
  { value: 'divorciado', label: 'Divorciado(a)' },
  { value: 'viuvo', label: 'Viúvo(a)' },
  { value: 'uniao_estavel', label: 'União Estável' },
]

const NIVEIS_ESCOLARIDADE = [
  { value: 'fundamental', label: 'Ensino Fundamental' },
  { value: 'medio', label: 'Ensino Médio' },
  { value: 'tecnico', label: 'Ensino Técnico' },
  { value: 'superior', label: 'Ensino Superior' },
  { value: 'especializado', label: 'Especializado' },
  { value: 'mestrado', label: 'Mestrado' },
  { value: 'doutorado', label: 'Doutorado' },
]

const MODALIDADES_TRABALHO = [
  { value: 'presencial', label: 'Presencial' },
  { value: 'remoto', label: 'Remoto' },
  { value: 'hibrido', label: 'Híbrido' },
]

const TIPOS_CONTRATACAO = [
  { value: 'clt', label: 'CLT' },
  { value: 'pj', label: 'PJ' },
  { value: 'temporario', label: 'Temporário' },
  { value: 'autonomo', label: 'Autônomo' },
  { value: 'estagio', label: 'Estágio' },
]

const NACIONALIDADES = [
  { value: 'brasileira', label: 'Brasileira' },
  { value: 'estrangeira', label: 'Estrangeira' },
]

export function EditarPerfilPessoal({ candidato, salvando, onCancelar, onSalvar }) {
  const [formData, setFormData] = useState({
    nome: '',
    cpf: '',
    email: '',
    telefone: '',
    data_nascimento: '',
    estado_civil: '',
    nacionalidade: '',
    nivel_escolaridade: '',
    anos_experiencia: '',
    pretensao_salarial: '',
    modalidade_trabalho: '',
    tipo_contratacao: '',
    endereco: '',
    numero: '',
    cidade: '',
    estado: '',
    cep: '',
    linkedin: '',
    github: '',
    portfolio: '',
  })

  useEffect(() => {
    if (candidato) {
      setFormData({
        nome: candidato.nome || '',
        cpf: candidato.cpf || '',
        email: candidato.email || '',
        telefone: candidato.telefone || '',
        data_nascimento: toDateInputValue(candidato.data_nascimento),
        estado_civil: candidato.estado_civil || '',
        nacionalidade: candidato.nacionalidade || '',
        nivel_escolaridade: candidato.nivel_escolaridade || '',
        anos_experiencia: candidato.anos_experiencia || '',
        pretensao_salarial: candidato.pretensao_salarial || '',
        modalidade_trabalho: candidato.modalidade_trabalho || '',
        tipo_contratacao: candidato.tipo_contratacao || '',
        endereco: candidato.endereco || '',
        numero: candidato.numero || '',
        cidade: candidato.cidade || '',
        estado: candidato.estado || '',
        cep: candidato.cep || '',
        linkedin: candidato.linkedin || '',
        github: candidato.github || '',
        portfolio: candidato.portfolio || '',
      })
    }
  }, [candidato])

  const [enderecoBloqueado, setEnderecoBloqueado] = useState(false)

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleCepChange = async (cep) => {
    const cleanCep = cep.replace(/\D/g, '')
    setFormData(prev => ({ ...prev, cep }))
    if (cleanCep.length === 8) {
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`)
        const data = await response.json()
        if (!data.erro) {
          setFormData(prev => ({
            ...prev,
            endereco: (data.logradouro || '').toUpperCase(),
            cidade: (data.localidade || '').toUpperCase(),
            estado: (data.uf || '').toUpperCase()
          }))
          setEnderecoBloqueado(true)
        } else {
          setEnderecoBloqueado(false)
        }
      } catch (err) {
        console.error('Erro ao buscar CEP:', err)
        setEnderecoBloqueado(false)
      }
    } else {
      setEnderecoBloqueado(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSalvar({
      ...formData,
      data_nascimento: toDateInputValue(formData.data_nascimento)
    })
  }

  return (
    <Card className="border-slate-200 shadow-lg">
      <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
        <CardTitle>Editar Informações Pessoais</CardTitle>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={onCancelar} 
          disabled={salvando}
          className="text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
        >
          <X className="w-5 h-5" />
        </Button>
      </CardHeader>
      <CardContent className="pt-8">
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Seção: Informações Pessoais */}
          <div>
            <h3 className="text-sm font-black uppercase text-slate-700 mb-6 tracking-wider">Informações Pessoais</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Nome Completo *</label>
                <Input 
                  value={formData.nome} 
                  onChange={(e) => handleChange('nome', e.target.value)} 
                  required
                  className="rounded-xl bg-white border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">CPF *</label>
                <Input 
                  value={formData.cpf} 
                  onChange={(e) => handleChange('cpf', e.target.value)} 
                  required
                  placeholder="000.000.000-00"
                  className="rounded-xl bg-white border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Email *</label>
                <Input 
                  type="email"
                  value={formData.email} 
                  onChange={(e) => handleChange('email', e.target.value)} 
                  required
                  className="rounded-xl bg-white border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Celular *</label>
                <Input 
                  value={formData.telefone} 
                  onChange={(e) => handleChange('telefone', e.target.value)} 
                  required
                  placeholder="(11) 99999-9999"
                  className="rounded-xl bg-white border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Data de Nascimento *</label>
                <Input 
                  type="date"
                  value={formData.data_nascimento} 
                  onChange={(e) => handleChange('data_nascimento', e.target.value)} 
                  required
                  className="rounded-xl bg-white border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Estado Civil</label>
                <Select value={formData.estado_civil} onValueChange={(value) => handleChange('estado_civil', value)}>
                  <SelectTrigger className="rounded-xl bg-white border-slate-200">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {ESTADOS_CIVIS.map(ec => (
                      <SelectItem key={ec.value} value={ec.value}>{ec.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Nacionalidade</label>
                <Select value={formData.nacionalidade} onValueChange={(value) => handleChange('nacionalidade', value)}>
                  <SelectTrigger className="rounded-xl bg-white border-slate-200">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {NACIONALIDADES.map(n => (
                      <SelectItem key={n.value} value={n.value}>{n.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Seção: Informações Profissionais */}
          <div className="border-t pt-8">
            <h3 className="text-sm font-black uppercase text-slate-700 mb-6 tracking-wider">Informações Profissionais</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Nível de Escolaridade</label>
                <Select value={formData.nivel_escolaridade} onValueChange={(value) => handleChange('nivel_escolaridade', value)}>
                  <SelectTrigger className="rounded-xl bg-white border-slate-200">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {NIVEIS_ESCOLARIDADE.map(n => (
                      <SelectItem key={n.value} value={n.value}>{n.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Meses de Experiência</label>
                <Input 
                  type="number"
                  min="0"
                  value={formData.anos_experiencia} 
                  onChange={(e) => handleChange('anos_experiencia', e.target.value)} 
                  placeholder="Ex: 24"
                  className="rounded-xl bg-white border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Pretensão Salarial (R$)</label>
                <Input 
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.pretensao_salarial} 
                  onChange={(e) => handleChange('pretensao_salarial', e.target.value)} 
                  placeholder="Ex: 5000.00"
                  className="rounded-xl bg-white border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Modalidade de Trabalho</label>
                <Select value={formData.modalidade_trabalho} onValueChange={(value) => handleChange('modalidade_trabalho', value)}>
                  <SelectTrigger className="rounded-xl bg-white border-slate-200">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {MODALIDADES_TRABALHO.map(m => (
                      <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Tipo de Contratação</label>
                <Select value={formData.tipo_contratacao} onValueChange={(value) => handleChange('tipo_contratacao', value)}>
                  <SelectTrigger className="rounded-xl bg-white border-slate-200">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS_CONTRATACAO.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Seção: Localização */}
          <div className="border-t pt-8">
            <h3 className="text-sm font-black uppercase text-slate-700 mb-6 tracking-wider">Localização</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2 space-y-2">
                <label className="text-sm font-bold text-slate-700">CEP</label>
                <Input 
                  value={formData.cep} 
                  onChange={(e) => handleCepChange(e.target.value)} 
                  placeholder="Ex: 01310-100"
                  className="rounded-xl bg-white border-slate-200"
                />
                <p className="text-xs text-slate-400">Preencha para buscar endereço automaticamente</p>
              </div>
              <div className="md:col-span-1 space-y-2">
                <label className="text-sm font-bold text-slate-700">Rua / Logradouro</label>
                <Input 
                  value={formData.endereco} 
                  onChange={(e) => handleChange('endereco', e.target.value)} 
                  placeholder="Ex: Avenida Paulista"
                  readOnly={enderecoBloqueado}
                  className={`rounded-xl bg-white border-slate-200 ${enderecoBloqueado ? 'opacity-60 cursor-not-allowed' : ''}`}
                />
              </div>
              <div className="md:col-span-1 space-y-2">
                <label className="text-sm font-bold text-slate-700">Número</label>
                <Input 
                  value={formData.numero} 
                  onChange={(e) => handleChange('numero', e.target.value)} 
                  placeholder="Ex: 123"
                  className="rounded-xl bg-white border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Cidade</label>
                <Input 
                  value={formData.cidade} 
                  onChange={(e) => handleChange('cidade', e.target.value)} 
                  placeholder="Ex: São Paulo"
                  readOnly={enderecoBloqueado}
                  className={`rounded-xl bg-white border-slate-200 ${enderecoBloqueado ? 'opacity-60 cursor-not-allowed' : ''}`}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Estado</label>
                <Input 
                  value={formData.estado} 
                  onChange={(e) => handleChange('estado', e.target.value)} 
                  placeholder="Ex: SP"
                  maxLength="2"
                  readOnly={enderecoBloqueado}
                  className={`rounded-xl bg-white border-slate-200 ${enderecoBloqueado ? 'opacity-60 cursor-not-allowed' : ''}`}
                />
              </div>
            </div>
          </div>

          {/* Seção: Links Profissionais */}
          <div className="border-t pt-8">
            <h3 className="text-sm font-black uppercase text-slate-700 mb-6 tracking-wider">Links Profissionais</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">LinkedIn</label>
                <Input 
                  type="text"
                  value={formData.linkedin} 
                  onChange={(e) => handleChange('linkedin', e.target.value)} 
                  placeholder="linkedin.com/in/..."
                  className="rounded-xl bg-white border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">GitHub</label>
                <Input 
                  type="text"
                  value={formData.github} 
                  onChange={(e) => handleChange('github', e.target.value)} 
                  placeholder="github.com/..."
                  className="rounded-xl bg-white border-slate-200"
                />
              </div>
              <div className="md:col-span-2 space-y-2">
                <label className="text-sm font-bold text-slate-700">Portfólio / Redes Sociais</label>
                <Input 
                  type="text"
                  value={formData.portfolio} 
                  onChange={(e) => handleChange('portfolio', e.target.value)} 
                  placeholder="instagram.com/..., seu-portfolio.com, etc."
                  className="rounded-xl bg-white border-slate-200"
                />
              </div>
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex justify-end gap-3 pt-8 border-t">
            <Button 
              type="button" 
              variant="outline" 
              onClick={onCancelar} 
              disabled={salvando}
              className="rounded-xl h-11 px-6"
            >
              Cancelar
            </Button>
            <Button 
              type="submit" 
              disabled={salvando}
              className="bg-[#483434] hover:bg-[#3A2828] rounded-xl h-11 px-8 font-bold gap-2"
            >
              <Save className="w-4 h-4" />
              {salvando ? 'Salvando...' : 'Salvar Alterações'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
