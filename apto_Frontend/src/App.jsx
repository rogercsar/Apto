import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as SonnerToaster } from '@/components/ui/sonner'
import { AuthProvider } from '@/contexts/AuthContext'
import { EmpresaProvider } from '@/contexts/EmpresaContext'
import ProtectedRoute from '@/components/ProtectedRoute'
import Login from '@/components/Login'
import Layout from '@/components/Layout'
import './App.css'

// Lazy load de todas as páginas para code splitting
const Dashboard = lazy(() => import('@/components/pages/Dashboard'))
const DesignSystemExample = lazy(() => import('@/components/pages/DesignSystemExample'))
const Usuarios = lazy(() => import('@/components/pages/Usuarios'))
const Pacientes = lazy(() => import('@/components/pages/Pacientes'))
const PacienteDetalhes = lazy(() => import('@/components/pages/PacienteDetalhes'))
const Profissionais = lazy(() => import('@/components/pages/Profissionais'))
const PlanosTerapeuticos = lazy(() => import('@/components/pages/PlanosTerapeuticos'))
const MetasTerapeuticas = lazy(() => import('@/components/pages/MetasTerapeuticas'))
const RegistroDiarioGrid = lazy(() => import('@/components/pages/RegistroDiarioGrid'))
const RegistroDiarioEdit = lazy(() => import('@/components/pages/RegistroDiarioEdit'))
const RegistroDiarioDescritivo = lazy(() => import('@/components/pages/RegistroDiarioDescritivo'))
const RegistroDiarioExportImport = lazy(() => import('@/components/pages/RegistroDiarioExportImport'))
const Relatorios = lazy(() => import('@/components/pages/Relatorios'))
const Formulario = lazy(() => import('@/components/pages/Formulario'))
const FormularioEditor = lazy(() => import('@/components/pages/FormularioEditor'))
const Pergunta = lazy(() => import('@/components/pages/Pergunta'))
const Resposta = lazy(() => import('@/components/pages/Resposta'))
const Tarefas = lazy(() => import('@/components/pages/Tarefas'))
const EmpresasTerap = lazy(() => import('@/components/pages/Empresas'))
const LandingPage = lazy(() => import('@/components/pages/LandingPage'))

// ATS Components - Lazy Load
const DashboardATS = lazy(() => import('@/components/pages/ATS/DashboardATS'))
const Vagas = lazy(() => import('@/components/pages/ATS/Vagas'))
const VagaDetalhes = lazy(() => import('@/components/pages/ATS/VagaDetalhes'))
const CriarVaga = lazy(() => import('@/components/pages/ATS/CriarVaga'))
const VagaKanban = lazy(() => import('@/components/pages/ATS/VagaKanban'))
const TagsPage = lazy(() => import('@/components/pages/ATS/Tags'))
const Candidatos = lazy(() => import('@/components/pages/ATS/Candidatos'))
const CandidatoDetalhes = lazy(() => import('@/components/pages/ATS/CandidatoDetalhes'))
const Entrevistas = lazy(() => import('@/components/pages/ATS/Entrevistas'))
const Avaliacoes = lazy(() => import('@/components/pages/ATS/Avaliacoes'))
const Empresas = lazy(() => import('@/components/pages/ATS/Empresas'))
const EmpresaEdicao = lazy(() => import('@/components/pages/ATS/EmpresaEdicao'))
const Unidades = lazy(() => import('@/components/pages/ATS/Unidades'))
const UnidadeEdicao = lazy(() => import('@/components/pages/ATS/UnidadeEdicao'))
const FluxoEtapas = lazy(() => import('@/components/pages/ATS/FluxoEtapas'))
const ModelosMensagens = lazy(() => import('@/components/pages/ATS/ModelosMensagens'))
const ModeloMensagemEdicao = lazy(() => import('@/components/pages/ATS/ModeloMensagemEdicao'))
const PaginaCarreiras = lazy(() => import('@/components/pages/ATS/PaginaCarreiras'))
const PortalVagas = lazy(() => import('@/components/pages/ATS/PortalVagas'))
const PortalVagasDetalhes = lazy(() => import('@/components/pages/ATS/PortalVagasDetalhes'))
const PortalVagasApply = lazy(() => import('@/components/pages/ATS/PortalVagasApply'))
const PortalEmpresas = lazy(() => import('@/components/pages/ATS/PortalEmpresas'))
const PortalCandidatoAuth = lazy(() => import('@/components/pages/ATS/PortalCandidatoAuth'))
const PortalCandidato = lazy(() => import('@/components/pages/ATS/PortalCandidato'))
const GerenciarAcessos = lazy(() => import('@/components/pages/ATS/GerenciarAcessos'))
const AcessoDetalhes = lazy(() => import('@/components/pages/ATS/AcessoDetalhes'))
const CopiarAcesso = lazy(() => import('@/components/pages/ATS/CopiarAcesso'))
const GerenciarPerfis = lazy(() => import('@/components/pages/ATS/GerenciarPerfis'))
const WhatsAppInstancias = lazy(() => import('@/components/pages/ATS/WhatsAppInstancias'))
const WhatsAppInstanciaEdicao = lazy(() => import('@/components/pages/ATS/WhatsAppInstanciaEdicao'))
const ProvasAvaliacoes = lazy(() => import('@/components/pages/ATS/ProvasAvaliacoes'))
const ProvaAvaliacaoEdicao = lazy(() => import('@/components/pages/ATS/ProvaAvaliacaoEdicao'))
const TesteDISCDashboard = lazy(() => import('@/components/pages/ATS/TesteDISCDashboard'))
const TermosDeUso = lazy(() => import('@/components/pages/TermosDeUso'))
const AvisoPrivacidade = lazy(() => import('@/components/pages/AvisoPrivacidade'))


// Componente de loading
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="text-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
      <p className="text-gray-500">Carregando página...</p>
    </div>
  </div>
)

function App() {
  return (
    <AuthProvider>
      <EmpresaProvider>
        <Router>
          <div className="min-h-screen bg-background">
            <Suspense fallback={<PageLoader />}>
              <Routes>
              <Route path="/sobre" element={<LandingPage />} />
              <Route path="/carreira" element={<PaginaCarreiras />} />
              <Route path="/vagas" element={<PortalVagas />} />
              <Route path="/vagas/:id" element={<PortalVagasDetalhes />} />
              <Route path="/vagas/:id/apply" element={<PortalVagasApply />} />
              <Route path="/para-empresas" element={<PortalEmpresas />} />
              <Route path="/termos-de-uso" element={<TermosDeUso />} />
              <Route path="/aviso-privacidade" element={<AvisoPrivacidade />} />
              <Route path="/portal-candidato/login" element={<PortalCandidatoAuth />} />
              <Route path="/portal-candidato/registro" element={<PortalCandidatoAuth />} />
              <Route path="/portal-candidato/*" element={<PortalCandidato />} />
              <Route path="/login" element={<Login />} />
              <Route path="/*" element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense fallback={<PageLoader />}>
                      <Routes>
                        <Route path="/" element={<DashboardATS />} />
                        <Route path="/design-system" element={<DesignSystemExample />} />
                        
                        {/* ===== SISTEMA TERAPÊUTICO (ORIGINAL) ===== */}
                        
                        {/* ADMIN - Gestão de Usuários */}
                        <Route path="/usuarios" element={
                          <ProtectedRoute requireRole={['ADMIN', 'PROFISSIONAL']}>
                            <Usuarios />
                          </ProtectedRoute>
                        } />
                        
                        {/* PROFISSIONAL + ADMIN - Pacientes e relacionados */}
                        <Route path="/pacientes" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN', 'RESPONSAVEL']}>
                            <Pacientes />
                          </ProtectedRoute>
                        } />
                        <Route path="/pacientes/:id" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN', 'RESPONSAVEL']}>
                            <PacienteDetalhes />
                          </ProtectedRoute>
                        } />
                        
                        {/* PROFISSIONAL + ADMIN - Profissionais */}
                        <Route path="/profissionais" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN']}>
                            <Profissionais />
                          </ProtectedRoute>
                        } />
                        
                        {/* PROFISSIONAL + ADMIN - Planos e Metas */}
                        <Route path="/planos-terapeuticos" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN']}>
                            <PlanosTerapeuticos />
                          </ProtectedRoute>
                        } />
                        <Route path="/metas-terapeuticas" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN']}>
                            <MetasTerapeuticas />
                          </ProtectedRoute>
                        } />
                        
                        {/* PROFISSIONAL + ADMIN - Registro Diário */}
                        <Route path="/registro-diario" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN']}>
                            <RegistroDiarioGrid />
                          </ProtectedRoute>
                        } />
                        <Route path="/registro-diario/edit/:id" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN']}>
                            <RegistroDiarioEdit />
                          </ProtectedRoute>
                        } />
                        <Route path="/registro-diario/descritivo/:id" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN']}>
                            <RegistroDiarioDescritivo />
                          </ProtectedRoute>
                        } />
                        <Route path="/registro-diario/export-import" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN']}>
                            <RegistroDiarioExportImport />
                          </ProtectedRoute>
                        } />
                        
                        {/* PROFISSIONAL + ADMIN - Protocolos */}
                        <Route path="/Protocolo" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN']}>
                            <Formulario />
                          </ProtectedRoute>
                        } />
                        <Route path="/Protocolo/novo" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN']}>
                            <FormularioEditor />
                          </ProtectedRoute>
                        } />
                        <Route path="/Protocolo/:id" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN']}>
                            <FormularioEditor />
                          </ProtectedRoute>
                        } />
                        
                        {/* PROFISSIONAL + ADMIN - Perguntas e Respostas */}
                        <Route path="/pergunta" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN']}>
                            <Pergunta />
                          </ProtectedRoute>
                        } />
                        <Route path="/resposta" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN']}>
                            <Resposta />
                          </ProtectedRoute>
                        } />
                        
                        {/* PROFISSIONAL + ADMIN - Tarefas */}
                        <Route path="/tarefas" element={
                          <ProtectedRoute requireRole={['PROFISSIONAL', 'ADMIN', 'RESPONSAVEL']}>
                            <Tarefas />
                          </ProtectedRoute>
                        } />
                        
                        {/* SUPERADMIN - Relatórios */}
                        <Route path="/relatorios" element={
                          <ProtectedRoute requireRole={['SUPERADMIN']}>
                            <Relatorios />
                          </ProtectedRoute>
                        } />
                        
                        {/* ADMIN - Gestão de Empresas */}
                        <Route path="/empresas" element={
                          <ProtectedRoute requireRole={['ADMIN']}>
                            <EmpresasTerap />
                          </ProtectedRoute>
                        } />

                        {/* ===== SISTEMA ATS (RECRUTAMENTO) ===== */}
                        
                        {/* Dashboard e Perfil */}
                        <Route path="/ats/dashboard" element={
                          <ProtectedRoute requirePermission="dashboard.visualizar">
                            <DashboardATS />
                          </ProtectedRoute>
                        } />
                        

                        
                        {/* Empresas */}
                        <Route path="/ats/empresas" element={
                          <ProtectedRoute requirePermission="empresas.visualizar">
                            <Empresas />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/empresas/nova" element={
                          <ProtectedRoute requirePermission={["empresas.criar", "empresas.editar"]}>
                            <EmpresaEdicao />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/empresas/:id/editar" element={
                          <ProtectedRoute requirePermission="empresas.editar">
                            <EmpresaEdicao />
                          </ProtectedRoute>
                        } />

                        {/* Unidades */}
                        <Route path="/ats/unidades" element={
                          <ProtectedRoute requirePermission="unidades.visualizar">
                            <Unidades />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/unidades/nova" element={
                          <ProtectedRoute requirePermission={["unidades.criar", "unidades.editar"]}>
                            <UnidadeEdicao />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/unidades/:id/editar" element={
                          <ProtectedRoute requirePermission="unidades.editar">
                            <UnidadeEdicao />
                          </ProtectedRoute>
                        } />

                        {/* Modelos de Mensagens */}
                        <Route path="/ats/modelos-mensagens" element={
                          <ProtectedRoute requirePermission="modelos_mensagens.visualizar">
                            <ModelosMensagens />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/modelos-mensagens/novo" element={
                          <ProtectedRoute requirePermission={["modelos_mensagens.criar", "modelos_mensagens.editar"]}>
                            <ModeloMensagemEdicao />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/modelos-mensagens/:id/editar" element={
                          <ProtectedRoute requirePermission="modelos_mensagens.editar">
                            <ModeloMensagemEdicao />
                          </ProtectedRoute>
                        } />
                        
                        {/* Gestão de Vagas */}
                        <Route path="/ats/vagas" element={
                          <ProtectedRoute requirePermission="vagas.visualizar">
                            <Vagas />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/tags" element={
                          <ProtectedRoute requirePermission="tags.visualizar">
                            <TagsPage />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/vagas/nova" element={
                          <ProtectedRoute requirePermission={["vagas.criar", "vagas.editar"]}>
                            <CriarVaga />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/vagas/:id/editar" element={
                          <ProtectedRoute requirePermission="vagas.editar">
                            <CriarVaga />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/vagas/:id" element={
                          <ProtectedRoute requirePermission="vagas.visualizar">
                            <VagaDetalhes />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/vagas/:id/kanban" element={
                          <ProtectedRoute requirePermission="vagas.visualizar">
                            <VagaKanban />
                          </ProtectedRoute>
                        } />
                        
                        {/* Gestão de Candidatos */}
                        <Route path="/ats/candidatos" element={
                          <ProtectedRoute requirePermission="candidatos.visualizar">
                            <Candidatos />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/candidatos/novo" element={
                          <ProtectedRoute requirePermission={["candidatos.criar", "candidatos.editar"]}>
                            <CandidatoDetalhes />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/candidatos/:id" element={
                          <ProtectedRoute requirePermission="candidatos.visualizar">
                            <CandidatoDetalhes />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/candidatos/:id/disc" element={
                          <ProtectedRoute requirePermission="candidatos.visualizar">
                            <TesteDISCDashboard />
                          </ProtectedRoute>
                        } />
                        
                        {/* Entrevistas */}
                        <Route path="/ats/entrevistas" element={
                          <ProtectedRoute requirePermission="candidatos.visualizar">
                            <Entrevistas />
                          </ProtectedRoute>
                        } />
                        
                        {/* Avaliações */}
                        <Route path="/ats/avaliacoes" element={
                          <ProtectedRoute requirePermission="avaliacoes.visualizar">
                            <Avaliacoes />
                          </ProtectedRoute>
                        } />

                        {/* Provas e Avaliacoes */}
                        <Route path="/ats/provas" element={
                          <ProtectedRoute requirePermission="avaliacoes.visualizar">
                            <ProvasAvaliacoes />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/provas/novo" element={
                          <ProtectedRoute requirePermission="avaliacoes.editar">
                            <ProvaAvaliacaoEdicao />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/provas/:id/editar" element={
                          <ProtectedRoute requirePermission="avaliacoes.editar">
                            <ProvaAvaliacaoEdicao />
                          </ProtectedRoute>
                        } />
                        
                        {/* Fluxo de Etapas */}
                        <Route path="/ats/fluxos" element={
                          <ProtectedRoute requirePermission="fluxo_etapas.visualizar">
                            <FluxoEtapas />
                          </ProtectedRoute>
                        } />

                        {/* Gerenciamento de Perfis e Acessos */}
                        <Route path="/ats/perfis" element={
                          <ProtectedRoute requirePermission="acessos.gerenciar">
                            <GerenciarPerfis />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/acessos" element={
                          <ProtectedRoute requirePermission="acessos.gerenciar">
                            <GerenciarAcessos />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/acessos/:id" element={
                          <ProtectedRoute requirePermission="acessos.gerenciar">
                            <AcessoDetalhes />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/acessos/:id/copiar" element={
                          <ProtectedRoute requirePermission="acessos.gerenciar">
                            <CopiarAcesso />
                          </ProtectedRoute>
                        } />

                        {/* WhatsApp */}
                        <Route path="/ats/whatsapp" element={
                          <ProtectedRoute requirePermission={['whatsapp.visualizar', 'whatsapp.gerenciar']}>
                            <WhatsAppInstancias />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/whatsapp/nova" element={
                          <ProtectedRoute requirePermission="whatsapp.gerenciar">
                            <WhatsAppInstanciaEdicao />
                          </ProtectedRoute>
                        } />
                        <Route path="/ats/whatsapp/:instanceName/editar" element={
                          <ProtectedRoute requirePermission="whatsapp.gerenciar">
                            <WhatsAppInstanciaEdicao />
                          </ProtectedRoute>
                        } />
                        
                      </Routes>
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              } />
            </Routes>
          </Suspense>
          <Toaster />
          <SonnerToaster richColors position="top-right" />
        </div>
      </Router>
    </EmpresaProvider>
  </AuthProvider>
  )
}

export default App
