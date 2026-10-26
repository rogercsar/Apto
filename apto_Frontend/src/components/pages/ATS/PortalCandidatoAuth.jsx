import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2, Check } from 'lucide-react'
import api from '@/lib/api'
import { getCandidatoAccessToken, setCandidatoAccessToken, setCandidatoId, setCandidatoRefreshToken } from '@/lib/tokenStorage'
import { calculateAge, toDateInputValue } from '@/utils/dateUtils'

const initialLogin = {
  email_login: '',
  senha: '',
}

const initialRegistro = {
  nome: '',
  email_login: '',
  telefone: '',
  data_nascimento: '',
  cpf: '',
  senha: '',
  confirmar_senha: '',
  aceite_termos: false,
}

export default function PortalCandidatoAuth() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('login')
  const [loginData, setLoginData] = useState(initialLogin)
  const [registroData, setRegistroData] = useState(initialRegistro)
  
  // Forgot Password States
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotCode, setForgotCode] = useState('')
  const [forgotNovaSenha, setForgotNovaSenha] = useState('')
  const [forgotConfirmarSenha, setForgotConfirmarSenha] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const navigateAndApply = async () => {
    const vagaSelecionada = sessionStorage.getItem('vaga_selecionada')

    if (vagaSelecionada) {
      const vaga = JSON.parse(vagaSelecionada)
      sessionStorage.removeItem('vaga_selecionada')
      sessionStorage.removeItem('candidato_just_registered')
      sessionStorage.removeItem('candidato_just_logged_in')
      navigate(`/vagas/${vaga.id}?apply=true`);
      return;
    }

    const justRegistered = sessionStorage.getItem('candidato_just_registered') === 'true'
    if (justRegistered) {
      navigate('/portal-candidato')
      return
    }
    navigate('/portal-candidato')
  }

  useEffect(() => {
    const token = getCandidatoAccessToken()
    if (token) {
      navigate('/portal-candidato')
    }
  }, [navigate])

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const payload = {
        ...loginData,
        email_login: loginData.email_login ? loginData.email_login.trim().toUpperCase() : ''
      }
      const result = await api.loginCandidato(payload)
      if (result && result.tokens) {
        setCandidatoAccessToken(result.tokens.acesso)
        setCandidatoRefreshToken(result.tokens.refresh)
        setCandidatoId(result.tokens.candidato?.id || '')

        sessionStorage.setItem('candidato_just_logged_in', 'true')
        navigateAndApply()
      } else {
        setError(result?.erro || 'Resposta inesperada do servidor')
      }
    } catch (err) {
      setError(err.message || 'Erro ao fazer login')
    } finally {
      setLoading(false)
    }
  }

  const handleRegistro = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    if (registroData.senha !== registroData.confirmar_senha) {
      setError('As senhas não correspondem')
      setLoading(false)
      return
    }

    if (calculateAge(registroData.data_nascimento) < 14) {
      setError('É necessário ter pelo menos 14 anos para se cadastrar no portal.')
      setLoading(false)
      return
    }

    if (!registroData.aceite_termos) {
      setError('É necessário ler e aceitar os Termos de Uso e o Aviso de Privacidade para criar sua conta.')
      setLoading(false)
      return
    }

    try {
      const isoDate = toDateInputValue(registroData.data_nascimento);

      const payload = {
        nome: registroData.nome,
        email_login: registroData.email_login ? registroData.email_login.trim().toUpperCase() : '',
        email_contato: registroData.email_login ? registroData.email_login.trim().toUpperCase() : '',
        telefone: registroData.telefone,
        data_nascimento: isoDate,
        cpf: registroData.cpf,
        senha: registroData.senha,
        confirmar_senha: registroData.confirmar_senha,
        consentimento_lgpd: true,
        versao_termos: '1.0',
        versao_aviso_privacidade: '1.0',
      }

      const result = await api.registrarCandidato(payload)
      if (result && result.tokens) {
        setCandidatoAccessToken(result.tokens.acesso)
        setCandidatoRefreshToken(result.tokens.refresh)
        setCandidatoId(result.candidato?.id || '')

        sessionStorage.setItem('candidato_just_registered', 'true')
        navigateAndApply()
      } else {
        setError(result?.erro || 'Resposta inesperada do servidor')
      }
    } catch (err) {
      setError(err.message || 'Erro ao registrar candidato')
    } finally {
      setLoading(false)
    }
  }

  const handleForgotEmail = async (e) => {
    e.preventDefault()
    setError('')
    setSuccessMessage('')
    setLoading(true)
    try {
      const result = await api.solicitarResetSenhaCandidato(forgotEmail ? forgotEmail.trim().toUpperCase() : '')
      if (result.erro) throw new Error(result.erro)
      setTab('forgot-code')
    } catch(err) {
      setError(err.message || 'Erro ao solicitar reset')
    } finally {
      setLoading(false)
    }
  }

  const handleForgotCode = async (e) => {
    e.preventDefault()
    setError('')
    setSuccessMessage('')
    setLoading(true)
    try {
      const result = await api.validarCodigoSenha(forgotEmail ? forgotEmail.trim().toUpperCase() : '', forgotCode)
      if (result.erro) throw new Error(result.erro)
      if (result.valido) {
         setTab('forgot-password-reset')
      } else {
         setError('Código inválido')
      }
    } catch(err) {
      setError(err.message || 'Erro ao validar código')
    } finally {
      setLoading(false)
    }
  }

  const handleForgotReset = async (e) => {
    e.preventDefault()
    setError('')
    setSuccessMessage('')
    if (forgotNovaSenha !== forgotConfirmarSenha) {
       setError('As senhas não correspondem')
       return
    }
    setLoading(true)
    try {
      const result = await api.resetSenhaCandidato({
         email_login: forgotEmail ? forgotEmail.trim().toUpperCase() : '',
         token: forgotCode,
         nova_senha: forgotNovaSenha,
         confirmar_senha: forgotConfirmarSenha
      })
      if (result.erro) throw new Error(result.erro)
      setTab('login')
      setSuccessMessage('Senha redefinida com sucesso. Faça login.')
    } catch(err) {
      setError(err.message || 'Erro ao redefinir senha')
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (setter) => (e) => {
    const { name, value } = e.target
    setter(prev => ({ ...prev, [name]: value }))
  }

  const handleDateMask = (e) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 2) value = value.slice(0, 2) + '/' + value.slice(2);
    if (value.length > 5) value = value.slice(0, 5) + '/' + value.slice(5, 9);
    setRegistroData(prev => ({ ...prev, data_nascimento: value }));
  }

  const handleCalendarChange = (e) => {
    const value = e.target.value; // YYYY-MM-DD
    if (!value) return;
    const parts = value.split('-');
    if (parts.length === 3) {
      setRegistroData(prev => ({ ...prev, data_nascimento: `${parts[2]}/${parts[1]}/${parts[0]}` }));
    }
  }

  const isLoginTab = tab === 'login'

  return (
    <div className="min-h-screen flex overflow-x-hidden bg-white">
      <div className="lg:hidden w-full bg-gradient-to-br from-[#483434] to-[#483434] relative flex flex-col min-h-screen overflow-y-auto">
        <div className="relative z-10 flex flex-col justify-center min-h-screen pt-8 pb-12 px-6">
          <div className="text-center mb-6 sm:mb-12">

            <div className="flex justify-center mb-1 sm:mb-3 -mt-6 sm:mt-0">
              <img
                src="/logo-white.png"
                alt="Apto"
                className="h-24 sm:h-28 w-auto max-w-[280px] sm:max-w-[320px] object-contain drop-shadow-xl"
              />
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold mb-1 tracking-tight text-[#FFF3E4]">Portal Candidato</h1>
          </div>

          <div className="w-full max-w-sm mx-auto space-y-5">
            <div className="text-center mb-5">
              <h2 className="text-2xl font-bold text-[#FFF3E4] mb-0.5">{
                tab === 'login' ? 'Entrar' : 
                tab === 'register' ? 'Criar Conta' : 
                'Recuperar Senha'
              }</h2>
            </div>

            {successMessage && (
              <div className="bg-green-500/20 border border-green-400/50 rounded-lg p-3 flex gap-2">
                <div className="text-green-300 mt-0.5">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                </div>
                <div>
                  <p className="text-xs font-medium text-green-200">{successMessage}</p>
                </div>
              </div>
            )}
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

            <form 
              onSubmit={
                tab === 'login' ? handleLogin : 
                tab === 'register' ? handleRegistro : 
                tab === 'forgot-email' ? handleForgotEmail :
                tab === 'forgot-code' ? handleForgotCode :
                handleForgotReset
              } 
              className="space-y-4"
            >
              {tab === 'forgot-email' && (
                <div className="space-y-2">
                  <p className="text-sm text-[#FFF3E4] mb-4">Informe seu e-mail de login para receber um código de verificação.</p>
                  <Label htmlFor="forgot_email_m" className="block text-xs font-semibold text-[#FFF3E4]">Email Login</Label>
                  <Input
                    id="forgot_email_m"
                    name="email_login"
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                  />
                </div>
              )}
              
              {tab === 'forgot-code' && (
                <div className="space-y-2">
                  <p className="text-sm text-[#FFF3E4] mb-4">Enviamos um código para <strong>{forgotEmail.replace(/(.{2})(.*)(?=@)/, (gp1, gp2, gp3) => gp2 + '*'.repeat(gp3.length))}</strong></p>
                  <Label htmlFor="forgot_code_m" className="block text-xs font-semibold text-[#FFF3E4]">Código de Verificação (6 dígitos)</Label>
                  <Input
                    id="forgot_code_m"
                    name="codigo"
                    type="text"
                    maxLength={6}
                    value={forgotCode}
                    onChange={(e) => setForgotCode(e.target.value.replace(/\D/g, ''))}
                    required
                    className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm tracking-widest text-center"
                  />
                </div>
              )}

              {tab === 'forgot-password-reset' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="forgot_senha_m" className="block text-xs font-semibold text-[#FFF3E4]">Nova Senha</Label>
                    <Input
                      id="forgot_senha_m"
                      name="senha"
                      type="password"
                      value={forgotNovaSenha}
                      onChange={(e) => setForgotNovaSenha(e.target.value)}
                      required
                      className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="forgot_confirmar_m" className="block text-xs font-semibold text-[#FFF3E4]">Confirmar Nova Senha</Label>
                    <Input
                      id="forgot_confirmar_m"
                      name="confirmar_senha"
                      type="password"
                      value={forgotConfirmarSenha}
                      onChange={(e) => setForgotConfirmarSenha(e.target.value)}
                      required
                      className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                    />
                  </div>
                </>
              )}

              {tab === 'login' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="email_login" className="block text-xs font-semibold text-[#FFF3E4]">Email Login</Label>
                    <Input
                      id="email_login"
                      name="email_login"
                      type="email"
                      value={loginData.email_login}
                      onChange={handleChange(setLoginData)}
                      required
                      className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="senha" className="block text-xs font-semibold text-[#FFF3E4]">Senha</Label>
                    <Input
                      id="senha"
                      name="senha"
                      type="password"
                      value={loginData.senha}
                      onChange={handleChange(setLoginData)}
                      required
                      className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button type="button" onClick={() => setTab('forgot-email')} className="text-xs text-[#EED6C4] hover:text-[#FFF3E4]">Esqueci minha senha</button>
                  </div>
                </>
              )}
              {tab === 'register' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="nome" className="block text-xs font-semibold text-[#FFF3E4]">Nome</Label>
                    <Input
                      id="nome"
                      name="nome"
                      value={registroData.nome}
                      onChange={handleChange(setRegistroData)}
                      required
                      className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email_login" className="block text-xs font-semibold text-[#FFF3E4]">Email Login</Label>
                    <Input
                      id="email_login"
                      name="email_login"
                      type="email"
                      value={registroData.email_login}
                      onChange={handleChange(setRegistroData)}
                      required
                      className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="telefone" className="block text-xs font-semibold text-[#FFF3E4]">Celular</Label>
                      <Input
                        id="telefone"
                        name="telefone"
                        value={registroData.telefone}
                        onChange={handleChange(setRegistroData)}
                        required
                        className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                      />
                    </div>
                    <div>
                      <Label htmlFor="data_nascimento" className="block text-xs font-semibold text-[#FFF3E4]">Data de Nascimento</Label>
                      <div className="relative flex items-center">
                        <Input
                          id="data_nascimento"
                          name="data_nascimento"
                          type="text"
                          placeholder="DD/MM/AAAA"
                          maxLength={10}
                          value={registroData.data_nascimento}
                          onChange={handleDateMask}
                          required
                          className="w-full pr-10 px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                        />
                      </div>
                      <p className="text-[10px] text-[#FFF3E4]/60 mt-1">Mínimo 14 anos</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cpf" className="block text-xs font-semibold text-[#FFF3E4]">CPF</Label>
                    <Input
                      id="cpf"
                      name="cpf"
                      value={registroData.cpf}
                      onChange={handleChange(setRegistroData)}
                      required
                      className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="senha" className="block text-xs font-semibold text-[#FFF3E4]">Senha</Label>
                      <Input
                        id="senha"
                        name="senha"
                        type="password"
                        value={registroData.senha}
                        onChange={handleChange(setRegistroData)}
                        required
                        className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="confirmar_senha" className="block text-xs font-semibold text-[#FFF3E4]">Confirmar Senha</Label>
                      <Input
                        id="confirmar_senha"
                        name="confirmar_senha"
                        type="password"
                        value={registroData.confirmar_senha}
                        onChange={handleChange(setRegistroData)}
                        required
                        className="w-full px-4 py-2.5 rounded-lg bg-[#FFF3E4]/10 border border-[#FFF3E4]/30 text-[#FFF3E4] focus:border-[#EED6C4] focus:ring-2 focus:ring-[#EED6C4]/20 transition-all text-sm"
                      />
                    </div>

                    <div 
                      onClick={() => setRegistroData(prev => ({ ...prev, aceite_termos: !prev.aceite_termos }))}
                      className="flex items-start gap-3 p-3.5 rounded-xl border border-white/20 bg-black/20 hover:bg-black/30 transition-all cursor-pointer select-none mt-4"
                    >
                      <div className="pt-0.5">
                        <div 
                          className={`w-6 h-6 min-w-[24px] rounded border-2 flex items-center justify-center transition-all ${
                            registroData.aceite_termos 
                              ? 'bg-blue-600 border-blue-600 text-white shadow-sm ring-2 ring-blue-300' 
                              : 'border-white/60 bg-white/10 hover:border-blue-400'
                          }`}
                        >
                          {registroData.aceite_termos && (
                            <Check className="w-4 h-4 text-white stroke-[3]" />
                          )}
                        </div>
                        <input
                          type="checkbox"
                          id="aceite_termos_m"
                          name="aceite_termos"
                          checked={registroData.aceite_termos}
                          onChange={(e) => {
                            e.stopPropagation();
                            setRegistroData(prev => ({ ...prev, aceite_termos: e.target.checked }));
                          }}
                          className="sr-only"
                          required
                        />
                      </div>
                      <label 
                        htmlFor="aceite_termos_m" 
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs text-[#FFF3E4] leading-relaxed cursor-pointer"
                      >
                        Declaro que li, compreendi e aceito os{' '}
                        <a href="/termos-de-uso" target="_blank" rel="noopener noreferrer" className="font-bold text-[#EED6C4] underline hover:text-white" onClick={(e) => e.stopPropagation()}>
                          Termos de Uso
                        </a>{' '}
                        e o{' '}
                        <a href="/aviso-privacidade" target="_blank" rel="noopener noreferrer" className="font-bold text-[#EED6C4] underline hover:text-white" onClick={(e) => e.stopPropagation()}>
                          Aviso de Privacidade
                        </a>{' '}
                        da Plataforma Apto (LGPD).
                      </label>
                    </div>
                  </div>
                </>
              )}

              <Button 
                type="submit" 
                disabled={loading || (tab === 'register' && !registroData.aceite_termos)} 
                className={`w-full py-2.5 bg-[#FFF3E4] hover:bg-[#FFF3E4] text-[#483434] font-semibold rounded-lg transition-all shadow-lg text-sm ${(tab === 'register' && !registroData.aceite_termos) ? 'opacity-50 cursor-not-allowed hover:bg-[#FFF3E4]' : ''}`}
                title={tab === 'register' && !registroData.aceite_termos ? "Marque a caixa de aceite dos termos para habilitar a criação da conta" : ""}
              >
                {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Aguarde...</> : (tab === 'login' ? 'Entrar' : tab === 'register' ? 'Criar Conta' : 'Continuar')}
              </Button>
              {tab === 'register' && !registroData.aceite_termos && (
                <p className="text-[11px] text-[#FFF3E4]/90 text-center font-medium mt-1">
                  * É obrigatório aceitar os Termos e Aviso de Privacidade para criar sua conta.
                </p>
              )}
            </form>

            <div className="text-center pt-4 border-t border-[#FFF3E4]/20">
              <p className="text-xs text-[#FFF3E4]/70">
                {tab === 'login' ? 'Não tem uma conta?' : tab === 'register' ? 'Já tem uma conta?' : 'Lembrou a senha?'}{' '}
                <button
                  onClick={() => {setTab(tab === 'login' ? 'register' : 'login'); setError(''); setSuccessMessage('');}}
                  className="text-[#EED6C4] hover:text-[#FFF3E4] font-semibold"
                >
                  {tab === 'login' ? 'Criar Conta' : 'Voltar para o Login'}
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#483434] via-[#483434] to-[#483434] relative overflow-hidden items-center justify-center">
        <div className="relative z-10 p-6 flex items-center justify-center">
          <img
            src="/logo-white.png"
            alt="Apto"
            className="h-44 md:h-52 lg:h-56 w-auto max-w-[420px] object-contain drop-shadow-2xl"
          />
        </div>
      </div>

      <div className="hidden lg:flex lg:w-1/2 flex-col justify-start py-8 sm:py-12 px-6 sm:px-12 lg:px-16 bg-white h-screen overflow-y-auto">
        <div className="w-full max-w-4xl mx-auto my-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">{
              tab === 'login' ? 'Acesso Portal do Candidato' : 
              tab === 'register' ? 'Registro de Candidato' : 
              'Recuperação de Senha'
            }</h2>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 sm:p-12">
            <form 
              onSubmit={
                tab === 'login' ? handleLogin : 
                tab === 'register' ? handleRegistro : 
                tab === 'forgot-email' ? handleForgotEmail :
                tab === 'forgot-code' ? handleForgotCode :
                handleForgotReset
              } 
              className="space-y-6"
            >
              {successMessage && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex gap-3">
                  <div className="text-green-600 mt-0.5">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-green-900">{successMessage}</p>
                  </div>
                </div>
              )}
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

              {tab === 'forgot-email' && (
                <div className="space-y-3">
                  <p className="text-base text-gray-600 mb-4">Informe seu e-mail de login para receber um código de verificação.</p>
                  <Label htmlFor="forgot_email_d" className="block text-base font-semibold text-gray-700">Email Login</Label>
                  <Input
                    id="forgot_email_d"
                    name="email_login"
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                    className="w-full py-3 text-base"
                  />
                </div>
              )}
              
              {tab === 'forgot-code' && (
                <div className="space-y-3">
                  <p className="text-base text-gray-600 mb-4">Enviamos um código para <strong>{forgotEmail.replace(/(.{2})(.*)(?=@)/, (gp1, gp2, gp3) => gp2 + '*'.repeat(gp3.length))}</strong></p>
                  <Label htmlFor="forgot_code_d" className="block text-base font-semibold text-gray-700">Código de Verificação (6 dígitos)</Label>
                  <Input
                    id="forgot_code_d"
                    name="codigo"
                    type="text"
                    maxLength={6}
                    value={forgotCode}
                    onChange={(e) => setForgotCode(e.target.value.replace(/\D/g, ''))}
                    required
                    className="w-full py-3 text-base tracking-widest text-center"
                  />
                </div>
              )}

              {tab === 'forgot-password-reset' && (
                <>
                  <div className="space-y-3">
                    <Label htmlFor="forgot_senha_d" className="block text-base font-semibold text-gray-700">Nova Senha</Label>
                    <Input
                      id="forgot_senha_d"
                      name="senha"
                      type="password"
                      value={forgotNovaSenha}
                      onChange={(e) => setForgotNovaSenha(e.target.value)}
                      required
                      className="w-full py-3 text-base"
                    />
                  </div>
                  <div className="space-y-3">
                    <Label htmlFor="forgot_confirmar_d" className="block text-base font-semibold text-gray-700">Confirmar Nova Senha</Label>
                    <Input
                      id="forgot_confirmar_d"
                      name="confirmar_senha"
                      type="password"
                      value={forgotConfirmarSenha}
                      onChange={(e) => setForgotConfirmarSenha(e.target.value)}
                      required
                      className="w-full py-3 text-base"
                    />
                  </div>
                </>
              )}

              {tab === 'login' && (
                <>
                  <div className="space-y-3">
                    <Label htmlFor="email_login" className="block text-base font-semibold text-gray-700">Email Login</Label>
                    <Input
                      id="email_login"
                      name="email_login"
                      type="email"
                      value={loginData.email_login}
                      onChange={handleChange(setLoginData)}
                      required
                      className="w-full py-3 text-base"
                    />
                  </div>
                  <div className="space-y-3">
                    <Label htmlFor="senha" className="block text-base font-semibold text-gray-700">Senha</Label>
                    <Input
                      id="senha"
                      name="senha"
                      type="password"
                      value={loginData.senha}
                      onChange={handleChange(setLoginData)}
                      required
                      className="w-full py-3 text-base"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button type="button" onClick={() => setTab('forgot-email')} className="text-sm text-[#483434] hover:text-[#483434] font-medium">Esqueci minha senha</button>
                  </div>
                </>
              )}
              {tab === 'register' && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="nome" className="block text-base font-semibold text-gray-700 mb-2">Nome</Label>
                      <Input
                        id="nome"
                        name="nome"
                        value={registroData.nome}
                        onChange={handleChange(setRegistroData)}
                        required
                        className="w-full py-3 text-base"
                      />
                    </div>
                    <div>
                      <Label htmlFor="cpf" className="block text-base font-semibold text-gray-700 mb-2">CPF</Label>
                      <Input
                        id="cpf"
                        name="cpf"
                        value={registroData.cpf}
                        onChange={handleChange(setRegistroData)}
                        required
                        className="w-full py-3 text-base"
                      />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <Label htmlFor="email_login" className="block text-base font-semibold text-gray-700">Email Login</Label>
                    <Input
                      id="email_login"
                      name="email_login"
                      type="email"
                      value={registroData.email_login}
                      onChange={handleChange(setRegistroData)}
                      required
                      className="w-full py-3 text-base"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="telefone" className="block text-base font-semibold text-gray-700 mb-2">Celular</Label>
                      <Input
                        id="telefone"
                        name="telefone"
                        value={registroData.telefone}
                        onChange={handleChange(setRegistroData)}
                        required
                        className="w-full py-3 text-base"
                      />
                    </div>
                    <div>
                      <Label htmlFor="data_nascimento" className="block text-base font-semibold text-gray-700 mb-2">Data de Nascimento</Label>
                      <div className="relative flex items-center">
                        <Input
                          id="data_nascimento_desktop"
                          name="data_nascimento"
                          type="text"
                          placeholder="DD/MM/AAAA"
                          maxLength={10}
                          value={registroData.data_nascimento}
                          onChange={handleDateMask}
                          required
                          className="w-full py-3 text-base pr-10"
                        />
                      </div>
                      <p className="text-xs text-slate-500 mt-1">É necessário ter pelo menos 14 anos para se cadastrar.</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <Label htmlFor="senha" className="block text-base font-semibold text-gray-700">Senha</Label>
                      <Input
                        id="senha"
                        name="senha"
                        type="password"
                        value={registroData.senha}
                        onChange={handleChange(setRegistroData)}
                        required
                        className="w-full py-3 text-base"
                      />
                    </div>
                    <div className="space-y-3">
                      <Label htmlFor="confirmar_senha" className="block text-base font-semibold text-gray-700">Confirmar Senha</Label>
                      <Input
                        id="confirmar_senha"
                        name="confirmar_senha"
                        type="password"
                        value={registroData.confirmar_senha}
                        onChange={handleChange(setRegistroData)}
                        required
                        className="w-full py-3 text-base"
                      />
                    </div>
                  </div>

                  <div 
                    onClick={() => setRegistroData(prev => ({ ...prev, aceite_termos: !prev.aceite_termos }))}
                    className="flex items-start gap-3.5 p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100/70 transition-all cursor-pointer select-none mt-4"
                  >
                    <div className="pt-0.5">
                      <div 
                        className={`w-6 h-6 min-w-[24px] rounded border-2 flex items-center justify-center transition-all ${
                          registroData.aceite_termos 
                            ? 'bg-blue-600 border-blue-600 text-white shadow-sm ring-2 ring-blue-300' 
                            : 'border-slate-400 bg-white hover:border-blue-500'
                        }`}
                      >
                        {registroData.aceite_termos && (
                          <Check className="w-4 h-4 text-white stroke-[3]" />
                        )}
                      </div>
                      <input
                        type="checkbox"
                        id="aceite_termos_desktop"
                        name="aceite_termos"
                        checked={registroData.aceite_termos}
                        onChange={(e) => {
                          e.stopPropagation();
                          setRegistroData(prev => ({ ...prev, aceite_termos: e.target.checked }));
                        }}
                        className="sr-only"
                        required
                      />
                    </div>
                    <label 
                      htmlFor="aceite_termos_desktop" 
                      onClick={(e) => e.stopPropagation()}
                      className="text-xs sm:text-sm text-slate-700 leading-relaxed cursor-pointer"
                    >
                      Declaro que li, compreendi e aceito os{' '}
                      <a href="/termos-de-uso" target="_blank" rel="noopener noreferrer" className="font-bold text-blue-600 underline hover:text-blue-800" onClick={(e) => e.stopPropagation()}>
                        Termos de Uso
                      </a>{' '}
                      e o{' '}
                      <a href="/aviso-privacidade" target="_blank" rel="noopener noreferrer" className="font-bold text-blue-600 underline hover:text-blue-800" onClick={(e) => e.stopPropagation()}>
                        Aviso de Privacidade
                      </a>{' '}
                      da Plataforma Apto (LGPD).
                    </label>
                  </div>
                </>
              )}

              <Button 
                type="submit" 
                disabled={loading || (tab === 'register' && !registroData.aceite_termos)} 
                className={`w-full py-4 text-lg bg-gradient-to-r from-[#483434] to-[#6B4F4F] hover:from-[#483434] hover:to-[#6B4F4F] text-white font-semibold rounded-lg transition-all shadow-md hover:shadow-lg ${(tab === 'register' && !registroData.aceite_termos) ? 'opacity-50 cursor-not-allowed hover:from-[#483434] hover:to-[#6B4F4F]' : ''}`}
                title={tab === 'register' && !registroData.aceite_termos ? "Marque a caixa de aceite dos termos para habilitar a criação da conta" : ""}
              >
                {loading ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Aguarde...</> : (tab === 'login' ? 'Entrar' : tab === 'register' ? 'Criar Conta' : 'Continuar')}
              </Button>
              {tab === 'register' && !registroData.aceite_termos && (
                <p className="text-xs text-amber-700 font-medium text-center">
                  * É obrigatório aceitar os Termos de Uso e o Aviso de Privacidade para habilitar a criação da conta.
                </p>
              )}

              <div className="flex items-center justify-between text-sm">
                <p>{tab === 'login' ? 'Ainda não tem conta?' : tab === 'register' ? 'Já tem conta?' : 'Lembrou a senha?'}</p>
                <button type="button" onClick={() => {setTab(tab === 'login' ? 'register' : 'login'); setError(''); setSuccessMessage('');}} className="text-[#483434] hover:text-[#483434] font-medium">
                  {tab === 'login' ? 'Criar Conta' : 'Voltar para o Login'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
