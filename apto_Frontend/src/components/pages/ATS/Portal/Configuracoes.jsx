import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import api from '@/lib/api'
import { Lock, LogOut, ShieldCheck, ShieldAlert, FileText, ExternalLink, Trash2, AlertTriangle } from 'lucide-react'

function Configuracoes({
  candidato,
  salvando = false,
  onLogout = () => { }
}) {
  const { toast } = useToast()
  const [changeOpen, setChangeOpen] = useState(false)
  const [senhaAtual, setSenhaAtual] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [passwordError, setPasswordError] = useState('')

  // Estado para exclusão de conta (LGPD)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [senhaExclusao, setSenhaExclusao] = useState('')
  const [motivoExclusao, setMotivoExclusao] = useState('')
  const [confirmacaoTexto, setConfirmacaoTexto] = useState('')
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const resetForm = () => {
    setSenhaAtual('')
    setNovaSenha('')
    setConfirmarSenha('')
    setPasswordError('')
  }

  const handleAlterarSenhaClick = () => {
    setChangeOpen((current) => !current)
    setPasswordError('')
  }

  const handleChangePassword = async (event) => {
    event.preventDefault()
    setPasswordError('')

    if (!senhaAtual || !novaSenha || !confirmarSenha) {
      setPasswordError('Preencha todos os campos.')
      return
    }

    if (novaSenha.length < 6) {
      setPasswordError('A nova senha deve ter pelo menos 6 caracteres.')
      return
    }

    if (novaSenha !== confirmarSenha) {
      setPasswordError('A nova senha e a confirmação não coincidem.')
      return
    }

    setSubmitting(true)
    try {
      await api.alterarSenhaCandidato({
        senha_atual: senhaAtual,
        nova_senha: novaSenha,
        confirmar_senha: confirmarSenha,
      })

      toast({
        title: 'Senha alterada',
        description: 'Sua senha foi atualizada com sucesso.',
      })
      resetForm()
      setChangeOpen(false)
    } catch (error) {
      toast({
        title: 'Erro ao alterar senha',
        description: error.message || 'Não foi possível atualizar sua senha.',
        variant: 'destructive',
      })
      setPasswordError(error.message || 'Não foi possível atualizar sua senha.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleExcluirConta = async (e) => {
    e.preventDefault()
    setDeleteError('')

    if (confirmacaoTexto.trim().toUpperCase() !== 'EXCLUIR') {
      setDeleteError('Digite a palavra EXCLUIR para confirmar a ação.')
      return
    }

    setDeletingAccount(true)
    try {
      await api.excluirContaCandidato({
        senha: senhaExclusao,
        motivo: motivoExclusao || 'Solicitação direta do titular via painel de configurações'
      })

      toast({
        title: 'Conta Excluída com Sucesso',
        description: 'Seus dados foram permanentemente anonimizados conforme a LGPD. Agradecemos pelo tempo conosco.',
      })

      setDeleteModalOpen(false)
      // Executa logout e redireciona
      onLogout()
    } catch (error) {
      console.error('Erro na exclusão de conta:', error)
      setDeleteError(error.message || 'Falha ao processar exclusão de conta. Verifique sua senha atual.')
    } finally {
      setDeletingAccount(false)
    }
  }

  return (
    <div className="w-full space-y-6">
      {/* Seção: Privacidade e Segurança */}
      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
              <Lock className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <CardTitle>Privacidade e Segurança</CardTitle>
              <p className="text-xs text-slate-500 font-medium mt-1">Controle sua privacidade e credenciais de acesso</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          {/* Alterar Senha */}
          <div className="space-y-4 p-4 bg-slate-50 rounded-2xl hover:bg-slate-100 transition-colors">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-slate-800">Alterar Senha</h3>
                <p className="text-sm text-slate-600 mt-1">Atualize sua senha de forma rápida e segura</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleAlterarSenhaClick}
                className="border-blue-600 text-blue-600 hover:bg-blue-50 rounded-lg font-bold"
              >
                {changeOpen ? 'Fechar' : 'Alterar'}
              </Button>
            </div>
            {changeOpen && (
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="senha-atual">Senha Atual</Label>
                    <Input
                      id="senha-atual"
                      type="password"
                      value={senhaAtual}
                      onChange={(event) => setSenhaAtual(event.target.value)}
                      placeholder="Digite sua senha atual"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nova-senha">Nova Senha</Label>
                    <Input
                      id="nova-senha"
                      type="password"
                      value={novaSenha}
                      onChange={(event) => setNovaSenha(event.target.value)}
                      placeholder="Digite a nova senha"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmar-senha">Confirmar Senha</Label>
                    <Input
                      id="confirmar-senha"
                      type="password"
                      value={confirmarSenha}
                      onChange={(event) => setConfirmarSenha(event.target.value)}
                      placeholder="Confirme a nova senha"
                    />
                  </div>
                </div>
                {passwordError && (
                  <p className="text-sm text-destructive">{passwordError}</p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" disabled={submitting} className="rounded-lg font-bold">
                    {submitting ? 'Salvando...' : 'Salvar nova senha'}
                  </Button>
                  <Button
                    variant="secondary"
                    type="button"
                    onClick={() => {
                      resetForm()
                      setChangeOpen(false)
                    }}
                    className="rounded-lg"
                  >
                    Cancelar
                  </Button>
                </div>
              </form>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Seção: LGPD e Termos Legais */}
      <Card className="border-slate-200 shadow-lg">
        <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle>Proteção de Dados & LGPD</CardTitle>
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 text-xs font-semibold">
                  Lei 13.709/2018
                </Badge>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-1">
                Transparência sobre o tratamento e exercício dos seus direitos como titular
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            Seus dados cadastrais, profissionais e acadêmicos são tratados com segurança e confidencialidade, 
            exclusivamente para conectar seu perfil às oportunidades de emprego e processos seletivos gerenciados pela SkillSet R&S.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <Link
              to="/termos-de-uso"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-4 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-slate-800 text-sm group-hover:text-blue-600 transition-colors">
                    Termos de Uso
                  </h4>
                  <p className="text-xs text-slate-500">Versão 1.0 (Vigência 01/07/2026)</p>
                </div>
              </div>
              <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-blue-600" />
            </Link>

            <Link
              to="/aviso-privacidade"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-4 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-slate-800 text-sm group-hover:text-emerald-600 transition-colors">
                    Aviso de Privacidade
                  </h4>
                  <p className="text-xs text-slate-500">Versão 1.0 (Vigência 01/07/2026)</p>
                </div>
              </div>
              <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
            </Link>
          </div>

          <div className="p-4 bg-blue-50/60 border border-blue-100 rounded-xl text-xs text-blue-900 leading-relaxed">
            <strong>Canal do Titular / DPO:</strong> Para exercer seus direitos de confirmação, correção, revogação de consentimento ou esclarecimento de dúvidas sobre seus dados, 
            você também pode contatar diretamente nosso Encarregado de Proteção de Dados (DPO) através das orientações presentes no Aviso de Privacidade.
          </div>
        </CardContent>
      </Card>

      {/* Seção: Zona de Exclusão e Término (LGPD Art. 18, VI) */}
      <Card className="border-red-200 shadow-lg bg-red-50/30">
        <CardHeader className="flex flex-row items-center justify-between border-b border-red-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <CardTitle className="text-red-900">Exclusão de Conta e Anonimização (LGPD)</CardTitle>
              <p className="text-xs text-red-700 font-medium mt-1">Direito à eliminação dos dados pessoais (Art. 18, VI da LGPD)</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            Caso não deseje mais manter seu perfil na plataforma SkillSet R&S, você pode solicitar a qualquer momento a 
            <strong> eliminação e anonimização permanente</strong> de todos os seus dados cadastrais, currículo e histórico de candidaturas.
          </p>

          <div className="flex items-center justify-between p-4 bg-white border border-red-200 rounded-2xl shadow-xs">
            <div>
              <h3 className="font-bold text-slate-900">Excluir Perfil e Dados Pessoais</h3>
              <p className="text-xs text-slate-600 mt-1">
                Cancela suas candidaturas ativas e descaracteriza seus dados pessoais de forma irreversível.
              </p>
            </div>
            <Button
              variant="destructive"
              onClick={() => {
                setDeleteError('')
                setSenhaExclusao('')
                setMotivoExclusao('')
                setConfirmacaoTexto('')
                setDeleteModalOpen(true)
              }}
              className="bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold gap-2 shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              Solicitar Exclusão
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Seção: Sair da Conta */}
      <Card className="border-slate-200 shadow-md">
        <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center">
              <LogOut className="w-5 h-5 text-slate-600" />
            </div>
            <div>
              <CardTitle className="text-slate-800">Sair da Sessão</CardTitle>
              <p className="text-xs text-slate-500 font-medium mt-1">Encerre sua sessão atual no dispositivo</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <p className="text-sm text-slate-600 mb-4">
            Você será desconectado e redirecionado para a página de login. Seus dados permanecerão salvos com total segurança.
          </p>
          <Button
            onClick={onLogout}
            disabled={salvando}
            variant="outline"
            className="border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl h-11 px-8 font-bold gap-2"
          >
            <LogOut className="w-4 h-4" />
            {salvando ? 'Saindo...' : 'Sair da Conta'}
          </Button>
        </CardContent>
      </Card>

      {/* Modal de Confirmação de Exclusão de Conta (LGPD) */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="max-w-lg bg-white rounded-2xl p-6">
          <DialogHeader className="text-left space-y-2">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-1">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <DialogTitle className="text-xl font-black text-slate-900">
              Confirmar Exclusão e Anonimização de Dados
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600 leading-relaxed">
              Você está prestes a exercer o seu direito de eliminação de dados (Art. 18, VI da LGPD e Cláusula 10.3 dos Termos de Uso).
            </DialogDescription>
          </DialogHeader>

          <div className="my-2 space-y-3">
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900 space-y-2">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                Avisos Importantes sobre a Exclusão:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-red-800">
                <li><strong>Ação Irreversível:</strong> Seu currículo, histórico e candidaturas ativas serão cancelados e descaracterizados.</li>
                <li><strong>Bloqueio de 10 dias (Cláusula 10.4):</strong> Por razões de segurança, integridade e prevenção a fraudes, um novo cadastro com o mesmo CPF ou e-mail estará bloqueado pelos próximos 10 dias.</li>
              </ul>
            </div>

            <form onSubmit={handleExcluirConta} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="motivo-exclusao" className="text-xs font-semibold text-slate-700">
                  Motivo da exclusão (opcional)
                </Label>
                <Input
                  id="motivo-exclusao"
                  type="text"
                  placeholder="Ex: Não busco mais oportunidades, etc."
                  value={motivoExclusao}
                  onChange={(e) => setMotivoExclusao(e.target.value)}
                  className="text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="senha-exclusao" className="text-xs font-semibold text-slate-700">
                  Senha Atual (confirmação de segurança)
                </Label>
                <Input
                  id="senha-exclusao"
                  type="password"
                  placeholder="Digite sua senha de acesso"
                  value={senhaExclusao}
                  onChange={(e) => setSenhaExclusao(e.target.value)}
                  required
                  className="text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmacao-texto" className="text-xs font-semibold text-slate-700">
                  Digite a palavra <span className="font-mono text-red-600 font-bold">EXCLUIR</span> para confirmar:
                </Label>
                <Input
                  id="confirmacao-texto"
                  type="text"
                  placeholder="EXCLUIR"
                  value={confirmacaoTexto}
                  onChange={(e) => setConfirmacaoTexto(e.target.value)}
                  required
                  className="text-sm font-semibold tracking-wider uppercase"
                />
              </div>

              {deleteError && (
                <div className="p-3 bg-red-100 border border-red-300 text-red-800 text-xs rounded-lg font-medium">
                  {deleteError}
                </div>
              )}

              <DialogFooter className="pt-2 gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDeleteModalOpen(false)}
                  disabled={deletingAccount}
                  className="rounded-lg"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={deletingAccount || confirmacaoTexto.trim().toUpperCase() !== 'EXCLUIR'}
                  className="bg-red-600 hover:bg-red-700 font-bold rounded-lg gap-2"
                >
                  {deletingAccount ? 'Processando exclusão...' : 'Confirmar e Anonimizar Dados'}
                </Button>
              </DialogFooter>
            </form>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default Configuracoes
