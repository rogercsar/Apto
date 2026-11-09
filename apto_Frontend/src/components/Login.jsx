import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useAuth } from '@/contexts/AuthContext'
import { Loader2 } from 'lucide-react'

export default function Login() {
  const [formData, setFormData] = useState({
    email: '',
    senha: ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const { login, user } = useAuth()

  if (user) {
    return <Navigate to="/" replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    const result = await login(formData.email.trim().toLowerCase(), formData.senha)
    if (!result.success) {
      setError(result.error)
    }

    setLoading(false)
  }

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
  }

  return (
    <div className="min-h-screen flex overflow-hidden bg-white">
      {/* VERSÃO MOBILE - Cor sólida com logo */}
      <div className="lg:hidden w-full bg-gradient-to-br from-[#483434] to-[#483434] relative overflow-hidden flex flex-col min-h-screen">
        {/* Conteúdo Mobile */}
        <div className="relative z-10 flex flex-col justify-center h-full pt-8 pb-12 px-6">
          {/* Logo e Branding */}
          <div className="text-center mb-6 sm:mb-12">
            <div className="flex justify-center mb-1 sm:mb-3 -mt-6 sm:mt-0">
              <img
                src="/logo-white.png"
                alt="Apto"
                className="h-24 sm:h-28 w-auto max-w-[280px] sm:max-w-[320px] object-contain drop-shadow-xl"
              />
            </div>
          </div>

          {/* Protocolo Mobile - Sem card branco */}
          <div className="w-full max-w-sm mx-auto space-y-5">
            <div className="text-center mb-5">
              <h2 className="text-2xl font-bold text-[#FFF3E4] mb-0.5">Bem-vindo(a)</h2>
              <p className="text-[#FFF3E4]/70 text-xs">Acesse sua conta</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="bg-red-500/20 border border-red-400/50 rounded-lg p-3 flex gap-2">
                  <div className="text-red-300 mt-0.5">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-red-200">{error}</p>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email" className="block text-xs font-semibold text-[#FFF3E4]">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  placeholder="seu@email.com"
                  className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] placeholder-slate-300 focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="senha" className="block text-xs font-semibold text-[#FFF3E4]">Senha</Label>
                <Input
                  id="senha"
                  name="senha"
                  type="password"
                  value={formData.senha}
                  onChange={handleChange}
                  required
                  placeholder="Sua senha"
                  className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] placeholder-slate-300 focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-[#FFF3E4] hover:bg-[#FFF3E4] text-[#483434] font-semibold rounded-lg transition-all shadow-lg text-sm"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Entrando...
                  </>
                ) : (
                  <span>Entrar</span>
                )}
              </Button>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="w-3.5 h-3.5 rounded border-[#FFF3E4]/30 bg-[#FFF3E4]/10" />
                  <span className="text-[#FFF3E4]/80">Lembrar</span>
                </label>
                <a href="#" className="text-[#EED6C4] hover:text-[#FFF3E4] font-medium">Recuperar</a>
              </div>
            </form>

            <div className="text-center pt-4 border-t border-[#FFF3E4]/20">
              <p className="text-xs text-[#FFF3E4]/70">
                Não tem uma conta? <a href="#" className="text-[#EED6C4] hover:text-[#FFF3E4] font-semibold">Contate admin</a>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* LADO ESQUERDO - Desktop com cor sólida e logo */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#483434] via-[#483434] to-[#483434] relative overflow-hidden items-center justify-center">
        {/* Conteúdo do lado esquerdo - Apenas o sol grande */}
        <div className="relative z-10 p-6 flex items-center justify-center">
          <img
            src="/logo-white.png"
            alt="Apto"
            className="h-44 md:h-52 lg:h-56 w-auto max-w-[420px] object-contain drop-shadow-2xl"
          />
        </div>
      </div>

      {/* LADO DIREITO - Protocolo de Login Desktop */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-center px-6 sm:px-12 lg:px-16 bg-white">
        {/* Protocolo Desktop */}
        <div className="max-w-sm w-full mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Bem-vindo(a)</h2>
            {/* <p className="text-gray-600 text-sm">Acesse sua conta para continuar acompanhando o progresso</p> */}
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 sm:p-10">
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex gap-3">
                  <div className="text-red-600 mt-0.5">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-red-900">{error}</p>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email" className="block text-sm font-semibold text-gray-700">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  placeholder="seu@email.com"
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-[#483434] focus:ring-2 focus:ring-[#483434]/10 transition-all"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="senha" className="block text-sm font-semibold text-gray-700">Senha</Label>
                <Input
                  id="senha"
                  name="senha"
                  type="password"
                  value={formData.senha}
                  onChange={handleChange}
                  required
                  placeholder="Sua senha"
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-[#483434] focus:ring-2 focus:ring-[#483434]/10 transition-all"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-[#483434] to-[#6B4F4F] hover:from-[#483434] hover:to-[#6B4F4F] text-white font-semibold rounded-lg transition-all shadow-md hover:shadow-lg"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Entrando...
                  </>
                ) : (
                  <span>Entrar</span>
                )}
              </Button>

              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
                  <span className="text-gray-600">Lembrar minha conta</span>
                </label>
                <a href="#" className="text-[#483434] hover:text-[#483434] font-medium">Recuperar senha</a>
              </div>
            </form>
          </div>

          <div className="mt-8 text-center">
            <p className="text-sm text-gray-600">
              Não tem uma conta?{' '}
              <a href="#" className="text-[#483434] hover:text-[#483434] font-semibold">Entre em contato com o administrador</a>
            </p>
          </div>

          {/* <div className="mt-8 pt-6 border-t border-gray-200">
            <p className="text-xs text-center text-gray-500">
              🌍 Especializado em TEA, TDAH e desenvolvimento infantil<br />
              💚 Sistema seguro e confiável para profissionais de saúde
            </p>
          </div> */}

        </div>
      </div>

      <style>{`
        @media (max-width: 1024px) {
          /* Responsive styles for mobile */
        }
      `}</style>
    </div>
  )
}