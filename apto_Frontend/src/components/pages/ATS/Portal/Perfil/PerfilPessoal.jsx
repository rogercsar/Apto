import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useNavigate } from 'react-router-dom'
import { User, Mail, Briefcase, MapPin, Linkedin, Github, Edit, Upload } from 'lucide-react'
import { ExperienciasSecao } from './ExperienciasSecao'
import { EscolaridadeSecao } from './EscolaridadeSecao'
import { CompetenciasSecao } from './CompetenciasSecao'
import { CurriculoSecao } from './CurriculoSecao'
import { HeartHandshake, BarChart3 } from 'lucide-react'
import { TesteComportamentalDisplay } from './TesteComportamentalDisplay'
import { formatarDataBR } from '@/utils/dateUtils'

const InfoRow = ({ label, value, icon: Icon }) => (
  <div className="flex items-center gap-3 py-2">
    {Icon && <Icon className="w-4 h-4 text-[#1D1347]" />}
    <div className="flex-1">
      <p className="text-xs font-black uppercase text-slate-400 tracking-wider">{label}</p>
      <p className="text-slate-800 font-bold">{value || '-'}</p>
    </div>
  </div>
)

const MAPA_SEXO = {
  'M': 'Masculino',
  'F': 'Feminino',
  'O': 'Prefiro não informar'
}

const MAPA_RACA = {
  'BRANCA': 'Branca',
  'PRETA': 'Preta',
  'PARDA': 'Parda',
  'AMARELA': 'Amarela',
  'INDIGENA': 'Indígena',
  'OUTRA': 'Outra / Não declarado'
}

const MAPA_ORIENTACAO = {
  'HETERO': 'Heterossexual',
  'HOMO': 'Homossexual',
  'BI': 'Bissexual',
  'OUTRO': 'Outro'
}

const MAPA_GENERO = {
  'CIS': 'Cisgênero',
  'TRANS': 'Transgênero',
  'NAO_BINARIO': 'Não-binário',
  'OUTRO': 'Outro'
}

function PerfilPessoal({ 
  candidato, 
  salvando, 
  editandoExperiencias, 
  editandoEscolaridade,
  onSalvarPessoal,
  onEditarExperiencias,
  onCancelarExperiencias,
  onSalvarExperiencias,
  onEditarEscolaridade,
  onCancelarEscolaridade,
  onSalvarEscolaridade,
}) {
  const navigate = useNavigate()

  const handleEditar = () => navigate('/portal-candidato/curriculo')

  return (
    <div className="w-full space-y-8 pb-8">
      <div className="bg-gradient-to-r from-[#1D1347] to-[#25155A] rounded-3xl p-8 md:p-10 text-white">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <h1 className="text-4xl font-black tracking-tight">Meu Perfil</h1>
            <p className="text-white/80 text-lg font-medium mt-1">Gerencie suas informações pessoais e profissionais em um só lugar.</p>
          </div>
          <div className="flex gap-3">
          <Button
            className="gap-2 bg-white text-[#1D1347] hover:bg-white/90 h-11 px-5 rounded-xl shadow-sm transition-all font-bold hidden md:flex"
            onClick={handleEditar}
          >
            <Upload className="w-4 h-4" />
            Importar PDF
          </Button>
          <Button
            className="gap-2 bg-[#B4FD10] hover:bg-[#B48E79] text-[#2D2622] h-11 px-5 rounded-xl shadow-sm transition-all font-bold"
            onClick={handleEditar}
          >
            <Edit className="w-4 h-4" />
            Editar Perfil Completo
          </Button>
          </div>
        </div>
      </div>

      <div className="space-y-6">
          {/* Dados Pessoais */}
          <Card className="border-slate-200 shadow-lg">
            <CardHeader className="border-b pb-4">
              <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                <User className="w-5 h-5 text-[#1D1347]" />
                Dados Pessoais
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InfoRow label="Nome Completo" value={candidato?.nome} />
                <InfoRow label="CPF" value={candidato?.cpf} />
                <InfoRow label="Data de Nascimento" value={formatarDataBR(candidato?.data_nascimento)} />
                <InfoRow label="Estado Civil" value={candidato?.estado_civil || '-'} />
                <InfoRow label="Nacionalidade" value={candidato?.nacionalidade || '-'} />
              </div>

              {/* Diversidade e Inclusão */}
              <div className="pt-6 mt-6 border-t border-slate-100">
                <h3 className="text-sm font-black uppercase text-slate-700 tracking-wider mb-4 flex items-center gap-2">
                  <HeartHandshake className="w-4 h-4 text-[#1D1347]" />
                  Diversidade e Acessibilidade
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <InfoRow label="Pessoa com Deficiência (PcD)?" value={typeof candidato?.possui_deficiencia === 'boolean' ? (candidato.possui_deficiencia ? 'Sim' : 'Não') : '-'} />
                  <InfoRow label="Sexo Biológico" value={candidato?.sexo ? MAPA_SEXO[candidato.sexo] || candidato.sexo : '-'} />
                  <InfoRow label="Raça / Cor" value={candidato?.raca_cor ? MAPA_RACA[candidato.raca_cor] || candidato.raca_cor : '-'} />
                  <InfoRow label="Orientação Sexual" value={candidato?.orientacao_sexual ? MAPA_ORIENTACAO[candidato.orientacao_sexual] || candidato.orientacao_sexual.replace('_', ' ') : '-'} />
                  <InfoRow label="Identidade de Gênero" value={candidato?.identidade_genero ? MAPA_GENERO[candidato.identidade_genero] || candidato.identidade_genero.replace('_', ' ') : '-'} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Contato e Portfólio */}
          <Card className="border-slate-200 shadow-lg">
            <CardHeader className="border-b pb-4">
              <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                <Mail className="w-5 h-5 text-[#1D1347]" />
                Contato e Portfólio
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InfoRow label="E-mail" value={candidato?.email} />
                <InfoRow label="Celular" value={candidato?.telefone} />
              </div>
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Linkedin className="w-4 h-4 text-[#1D1347]" />
                    <span className="text-sm font-bold text-slate-700">LinkedIn</span>
                  </div>
                  {candidato?.linkedin ? (
                    <a href={candidato.linkedin} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[#1D1347] hover:underline">
                      Acessar Perfil
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400">Não informado</span>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Github className="w-4 h-4 text-[#1D1347]" />
                    <span className="text-sm font-bold text-slate-700">GitHub</span>
                  </div>
                  {candidato?.github ? (
                    <a href={candidato.github} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[#1D1347] hover:underline">
                      Ver Repositório
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400">Não informado</span>
                  )}
                </div>
                {candidato?.portfolio && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-700">Portfólio</span>
                    <a href={candidato.portfolio} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[#1D1347] hover:underline">
                      Acessar Site
                    </a>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Localização */}
          <Card className="border-slate-200 shadow-lg">
            <CardHeader className="border-b pb-4">
              <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                <MapPin className="w-5 h-5 text-[#1D1347]" />
                Localização
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InfoRow label="Localização" value={candidato?.cidade && candidato?.estado ? `${candidato.cidade} - ${candidato.estado}` : '-'} />
                <InfoRow label="Endereço" value={candidato?.endereco ? `${candidato.endereco}${candidato?.numero ? `, ${candidato.numero}` : ''}` : '-'} />
                <InfoRow label="Número" value={candidato?.numero || '-'} />
                <InfoRow label="CEP" value={candidato?.cep || '-'} />
              </div>
            </CardContent>
          </Card>

          {/* Caminho Profissional */}
          <Card className="border-slate-200 shadow-lg">
            <CardHeader className="border-b pb-4">
              <CardTitle className="text-lg font-black flex items-center gap-2 text-slate-800">
                <Briefcase className="w-5 h-5 text-[#1D1347]" />
                Caminho Profissional
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InfoRow label="Nível de Escolaridade" value={candidato?.nivel_escolaridade || '-'} />
                <InfoRow label="Meses de Experiência" value={`${candidato?.anos_experiencia || 0} meses`} />
                <InfoRow label="Pretensão Salarial" value={candidato?.pretensao_salarial ? `R$ ${Number(candidato.pretensao_salarial).toLocaleString('pt-BR')}` : '-'} />
                <InfoRow label="Modalidade Preferida" value={candidato?.modalidade_trabalho || '-'} />
                <InfoRow label="Tipo de Contratação" value={candidato?.tipo_contratacao || '-'} />
                <InfoRow label="CNH" value={candidato?.cnh || '-'} />
                <InfoRow label="Disponibilidade para Início" value={candidato?.disponibilidade_inicio || '-'} />
              </div>
            </CardContent>
          </Card>

          {/* Experiências */}
          <ExperienciasSecao 
            candidato={candidato}
            salvando={salvando}
            editando={editandoExperiencias !== undefined ? editandoExperiencias : false}
            onEditar={onEditarExperiencias || (() => {})}
            onCancelar={onCancelarExperiencias || (() => {})}
            onSalvar={onSalvarExperiencias || onSalvarPessoal || (() => {})}
            showEditButton={false}
          />

          {/* Escolaridade */}
          <EscolaridadeSecao 
            candidato={candidato}
            salvando={salvando}
            editando={editandoEscolaridade !== undefined ? editandoEscolaridade : false}
            onEditar={onEditarEscolaridade || (() => {})}
            onCancelar={onCancelarEscolaridade || (() => {})}
            onSalvar={onSalvarEscolaridade || onSalvarPessoal || (() => {})}
            showEditButton={false}
          />

          {/* Competências */}
          <CompetenciasSecao candidato={candidato} />

          {/* Teste Comportamental (PAT) */}
          <TesteComportamentalDisplay candidato={candidato} />

          {/* Currículo */}
          <CurriculoSecao 
            candidato={candidato}
            salvando={salvando}
            onSalvar={onSalvarPessoal || (() => {})}
          />
      </div>
    </div>
  )
}

export default PerfilPessoal
