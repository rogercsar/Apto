import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useAuth } from '@/contexts/AuthContext'
import SeletorEmpresa from '@/components/SeletorEmpresa'
import { 
  Menu, 
  X,
  Home, 
  Users, 
  UserCheck, 
  FileText, 
  Target, 
  Calendar, 
  BarChart3,
  Heart,
  LogOut,
  Settings,
  ChevronRight,
  Building2,
  Briefcase,
  UserPlus,
  Video,
  ClipboardCheck,
  LayoutDashboard,
  GitBranch,
  Key,
  Tags,
  MessageSquareText,
  MessageCircle,
  Sparkles
} from 'lucide-react'

const navigation = [
  // === SISTEMA ATS (RECRUTAMENTO) ===
  { name: 'Dashboard ATS', href: '/', icon: LayoutDashboard, requiredPermission: 'dashboard.visualizar' },
  { name: 'Vagas', href: '/ats/vagas', icon: Briefcase, requiredPermission: 'vagas.visualizar' },
  { name: 'Tags', href: '/ats/tags', icon: Tags, requiredPermission: 'tags.visualizar' },
  { name: 'Candidatos', href: '/ats/candidatos', icon: UserPlus, requiredPermission: 'candidatos.visualizar' },
  // { name: 'Entrevistas', href: '/ats/entrevistas', icon: Video, requiredPermission: 'candidatos.visualizar' },
  //{ name: 'Avaliações', href: '/ats/avaliacoes', icon: ClipboardCheck, requiredPermission: 'avaliacoes.visualizar' },
  { name: 'Provas e Avaliações', href: '/ats/provas', icon: FileText, requiredPermission: 'avaliacoes.visualizar' },
  { name: 'Fluxo de Etapas', href: '/ats/fluxos', icon: GitBranch, requiredPermission: 'fluxo_etapas.visualizar' },
  { name: 'Modelos de Mensagens', href: '/ats/modelos-mensagens', icon: MessageSquareText, requiredPermission: 'modelos_mensagens.visualizar' },
  { name: 'WhatsApp', href: '/ats/whatsapp', icon: MessageCircle, requiredPermission: 'whatsapp.visualizar' },
  { name: 'Empresas', href: '/ats/empresas', icon: Building2, requiredPermission: 'empresas.visualizar' },
  { name: 'Unidades', href: '/ats/unidades', icon: Building2, requiredPermission: 'unidades.visualizar' },
  { name: 'Perfis de Acesso', href: '/ats/perfis', icon: Key, requiredPermission: 'acessos.gerenciar' },
  { name: 'Usuários', href: '/usuarios', icon: UserCheck, requiredPermission: 'usuarios.visualizar' },

  // // === SISTEMA TERAPÊUTICO (ORIGINAL) ===
  // { name: 'Dashboard', href: '/', icon: Home, allowedFor: ['PROFISSIONAL', 'RESPONSAVEL'] },
  // { name: 'Pacientes', href: '/pacientes', icon: Users, allowedFor: ['PROFISSIONAL', 'RESPONSAVEL'] },
  // { name: 'Profissionais', href: '/profissionais', icon: UserCheck, allowedFor: ['PROFISSIONAL'] },
  // { name: 'Planos Terapêuticos', href: '/planos-terapeuticos', icon: FileText, allowedFor: ['PROFISSIONAL'] },
  // { name: 'Metas Terapêuticas', href: '/metas-terapeuticas', icon: Target, allowedFor: ['PROFISSIONAL'] },
  // { name: 'Registro Diário', href: '/registro-diario', icon: Calendar, allowedFor: ['PROFISSIONAL'] },
  // { name: 'Relatórios', href: '/relatorios', icon: BarChart3, allowedFor: ['SUPERADMIN'] },
  // { name: 'Protocolo', href: '/protocolo', icon: FileText, allowedFor: ['PROFISSIONAL', 'ADMIN'] },
  // { name: 'Empresas', href: '/empresas', icon: Building2, allowedFor: ['ADMIN'] },
]

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const location = useLocation()
  const { user, logout, hasPermission } = useAuth()

  const handleLogout = () => {
    logout()
  }

  const getInitials = (name) => {
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  const filteredNavigation = navigation.filter(item => {
    if (item.requiredPermission) {
      if (Array.isArray(item.requiredPermission)) {
        return item.requiredPermission.some((permission) => hasPermission(permission))
      }
      return hasPermission(item.requiredPermission)
    }
    if (item.allowedFor) {
      return item.allowedFor.includes(user?.tipo_usuario)
    }
    return true
  })

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Sidebar FIXA na lateral esquerda */}
      <aside className={`hidden md:flex md:flex-col sticky top-0 h-screen shrink-0 transition-all duration-300 ${
        sidebarCollapsed ? 'md:w-20' : 'md:w-64'
      } bg-white border-r border-slate-200 shadow-sm z-30`}>
        {/* Header do Sidebar */}
        <div className={`relative flex items-center justify-center h-20 px-4 border-b border-white/10 bg-[#483434] shrink-0 ${
          sidebarCollapsed ? 'flex-col gap-1 py-2' : ''
        }`}>
          <div className="flex items-center justify-center flex-1 w-full">
            <img 
              src="/logo-white.png" 
              alt="Apto" 
              className={`object-contain transition-all duration-300 ${sidebarCollapsed ? 'w-10 h-10' : 'w-32 h-10'}`} 
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className={`text-white/80 hover:text-white hover:bg-white/10 ${
              sidebarCollapsed
                ? 'h-6 w-6 mt-0.5 p-0'
                : 'absolute right-3 top-1/2 -translate-y-1/2 h-8 w-8 p-0'
            }`}
            title={sidebarCollapsed ? "Expandir menu" : "Recolher menu"}
          >
            <ChevronRight className={`h-4 w-4 transition-transform ${sidebarCollapsed ? '' : 'rotate-180'}`} />
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-2 py-6 space-y-1 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {filteredNavigation.map((item) => {
            const isActive = location.pathname === item.href
            return (
              <Link
                key={item.href}
                to={item.href}
                className={`flex items-center gap-3 px-3 py-3 rounded-xl mx-2 transition-all duration-200 ${
                  isActive
                    ? 'bg-[#483434] text-white shadow-md'
                    : 'text-slate-700 hover:bg-[#483434]/10 hover:text-[#483434]'
                }`}
                title={sidebarCollapsed ? item.name : ''}
              >
                <item.icon className={`h-5 w-5 flex-shrink-0 transition-colors ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-[#483434]'}`} />
                {!sidebarCollapsed && (
                  <span className="text-sm font-semibold tracking-wide">{item.name}</span>
                )}
              </Link>
            )
          })}
        </nav>

        {/* Footer do Sidebar */}
        <div className="border-t border-slate-100 p-4 text-center flex flex-col items-center justify-center bg-slate-50/50 shrink-0">
          <div className={`text-[10px] uppercase tracking-wider text-[#483434]/50 font-bold ${sidebarCollapsed ? 'hidden' : 'block'}`}>
            Conectado como
          </div>
          <div className={`text-xs font-bold text-[#483434] ${sidebarCollapsed ? 'hidden' : 'block'} truncate w-full`} title={user?.nome}>
            {user?.nome}
          </div>
        </div>
      </aside>

      {/* Conteúdo Principal */}
      <div className="flex flex-col flex-1 min-w-0 min-h-screen">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-white border-b border-gray-200 shadow-sm">
          <div className="flex items-center justify-between h-20 px-4 md:px-6">
            {/* Left side - Menu mobile + Logo */}
            <div className="flex items-center gap-4">
              {/* Menu mobile */}
              <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="sm" className="md:hidden h-10 w-10 p-0">
                    {sidebarOpen ? (
                      <X className="h-5 w-5" />
                    ) : (
                      <Menu className="h-5 w-5" />
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-64 p-0 bg-white border-r-0">
                  <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
                  <div className="flex flex-col h-full">
                    {/* Mobile Sidebar Header */}
                    <div className="flex items-center justify-center h-20 px-4 border-b border-white/10 bg-[#483434] shrink-0">
                      <img src="/logo-white.png" alt="Apto" className="w-32 h-10 object-contain" />
                    </div>

                    {/* Mobile Navigation */}
                    <nav className="flex-1 px-2 py-4 space-y-1">
                      {filteredNavigation.map((item) => {
                        const isActive = location.pathname === item.href
                        return (
                          <Link
                            key={item.href}
                            to={item.href}
                            onClick={() => setSidebarOpen(false)}
                            className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-all ${
                              isActive
                                ? 'bg-[#483434] text-white shadow-md'
                                : 'text-slate-700 hover:bg-[#483434]/5 hover:text-[#483434]'
                            }`}
                          >
                            <item.icon className={`h-5 w-5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                            <span className="text-sm font-semibold">{item.name}</span>
                          </Link>
                        )
                      })}
                    </nav>
                  </div>
                </SheetContent>
              </Sheet>

              {/* Logo Mobile */}
              <div className="flex md:hidden items-center gap-2 bg-[#483434] p-1.5 rounded-lg">
                <img src="/logo-white.png" alt="Apto" className="w-28 h-8 object-contain" />
              </div>
            </div>

            {/* Right side - User menu */}
            <div className="flex items-center gap-4">
              {/* Seletor de Empresa */}
              <div className="hidden md:flex">
                <SeletorEmpresa />
              </div>

              {/* User info desktop */}
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-sm font-medium text-gray-900">{user?.nome}</span>
                <span className="text-xs text-gray-500">{user?.tipo_usuario}</span>
              </div>

              {/* User dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="ghost" 
                    className="h-10 w-10 rounded-full p-0 bg-gradient-to-br from-[#483434] to-[#483434] hover:from-[#483434] hover:to-[#483434]"
                  >
                    <span className="text-sm font-medium text-white">
                      {user?.nome ? getInitials(user.nome) : 'U'}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end">
                  <DropdownMenuLabel>
                    <div className="flex flex-col space-y-2">
                      <p className="text-sm font-semibold text-gray-900">{user?.nome}</p>
                      <p className="text-xs text-gray-500">{user?.email}</p>
                      <div className="flex items-center gap-2 pt-2">
                        <span className="px-2 py-1 bg-[#FFF3E4] text-[#483434] text-xs rounded-full font-medium">
                          {user?.tipo_usuario}
                        </span>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem>
                    <Settings className="mr-2 h-4 w-4 text-gray-400" />
                    <span>Configurações</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-red-600">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sair</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        {/* Conteúdo da página */}
        <main className="flex-1 p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  )
}

