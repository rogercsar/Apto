import { Button } from '@/components/ui/button'
import { Link } from 'react-router-dom'
import { Home, UserCircle, FileCheck, Settings, Download, LogOut, Briefcase } from 'lucide-react'

function Sidebar({ isOpen, currentPage, onPageChange, onSidebarToggle, candidato, onLogout }) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'candidaturas', label: 'Candidaturas', icon: FileCheck },
    { id: 'vagas', label: 'Explorar Vagas', icon: Briefcase, external: true },
    { id: 'perfil', label: 'Meu Perfil', icon: UserCircle },
    { id: 'configuracoes', label: 'Configurações', icon: Settings },
  ]

  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/50 lg:hidden z-40" onClick={onSidebarToggle} />}

      <aside className={`${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      } fixed lg:sticky lg:top-0 lg:translate-x-0 z-50 w-64 h-screen shrink-0 bg-card border-r transition-transform duration-300 flex flex-col [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden`}>
        
        <div className="px-4 py-4 lg:px-5 lg:py-5 border-b flex flex-col items-center justify-center text-center gap-2 bg-gradient-to-br from-[#483434] to-[#483434] text-white shrink-0">
          <img src="/logo-white.png" alt="Apto" className="w-32 h-10 object-contain mx-auto" />
          <div className="w-full">
            <p className="text-sm font-bold truncate">{candidato?.nome || 'Portal do Candidato'}</p>
            <p className="text-xs text-white/80 font-medium truncate">Área do Candidato</p>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {menuItems.map(item => {
            const Icon = item.icon
            const isActive = currentPage === item.id
            const path = item.external ? '/vagas' : `/portal-candidato${item.id === 'dashboard' ? '' : '/' + item.id}`
            
            return (
              <Link
                key={item.id}
                to={path}
                onClick={() => {
                  if (window.innerWidth < 1024) onSidebarToggle()
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-[#483434] text-white shadow-lg shadow-[#483434]/20 translate-x-1'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="font-medium">{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <div className="p-4 border-t space-y-2">
          <Button variant="outline" className="w-full justify-start gap-2 text-xs" size="sm">
            <Download className="w-4 h-4" />
            Baixar Currículo
          </Button>
          <Button 
            variant="destructive" 
            className="w-full justify-start gap-2 text-xs" 
            size="sm"
            onClick={onLogout}
          >
            <LogOut className="w-4 h-4" />
            Sair
          </Button>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
