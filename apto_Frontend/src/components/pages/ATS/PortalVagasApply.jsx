import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { usePublicVagas } from '@/hooks/usePublicVagas';
import {
    ArrowLeft, Loader2, Building2, MapPin, LogIn, UserPlus, CheckCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import ModalCompletarPerfil from './ModalCompletarPerfil';
import { getAnyAccessToken } from '@/lib/tokenStorage';

const PortalVagasApply = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { jobs, recruiterProfile, loading } = usePublicVagas();

    const [isAuth, setIsAuth] = useState(false);
    const [isApplying, setIsApplying] = useState(false);
    const [applyError, setApplyError] = useState(null);
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [missingFields, setMissingFields] = useState([]);

    useEffect(() => {
        const token = getAnyAccessToken();
        if (token) {
            setIsAuth(true);
        }
    }, []);

    // Find job by id or slug
    const job = jobs.find(j => {
        if (!j) return false;
        if (j.id?.toString() === id?.toString()) return true;
        if (j.slug && j.slug === id) return true;
        const idFromSlug = id?.split('-').pop();
        return idFromSlug && j.id?.toString() === idFromSlug;
    });

    if (loading) {
        return <div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin" /></div>;
    }

    if (!job && jobs.length > 0) {
        return <div className="p-10 text-center">Vaga não encontrada.</div>;
    }

    if (!job) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin" /></div>;

    const handleAuthRedirect = (mode) => {
        // Store job info in session storage for automatic application after login/registration
        sessionStorage.setItem('vaga_selecionada', JSON.stringify(job));

        if (mode === 'login') {
            navigate('/portal-candidato/login');
        } else {
            navigate('/portal-candidato/registro');
        }
    };

    const handleApply = async (dadosExtras = null) => {
        try {
            setIsApplying(true);
            setApplyError(null);
            await api.candidatarVagaAutenticado(job.id, job.empresa_id || 1, dadosExtras);
            if (showProfileModal) setShowProfileModal(false);
            navigate('/portal-candidato'); // redirect to dashboard on success
        } catch (err) {
            console.error('Erro ao candidatar:', err);
            const status = err?.status;
            const mensagem = String(err?.message || '').toLowerCase();
            if (err?.data?.status === 'dados_incompletos') {
                setMissingFields(err.data.campos_faltantes || []);
                setShowProfileModal(true);
            } else if (status === 409 || mensagem.includes('você já se inscreveu') || mensagem.includes('já se candidatou')) {
                if (showProfileModal) setShowProfileModal(false);
                navigate(`/portal-candidato/candidaturas/${job.id}`);
            } else {
                setApplyError(err?.message || 'Erro ao realizar candidatura. Tente novamente.');
            }
        } finally {
            setIsApplying(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 font-sans py-12 px-4">
            <div className="max-w-2xl mx-auto">
                <Link to={`/vagas/${job.id}`} className="inline-flex items-center gap-2 text-slate-500 hover:text-[#5C7362] mb-8 transition font-medium group">
                    <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform" /> Voltar para Detalhes da Vaga
                </Link>

                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 text-center p-8 lg:p-12">
                    <div className="w-20 h-20 bg-slate-100 flex items-center justify-center rounded-full mx-auto mb-6 text-slate-400">
                        <Building2 size={32} />
                    </div>

                    <p className="font-semibold text-[#5C7362] mb-2">Você está se candidatando para</p>
                    <h1 className="text-3xl font-bold text-slate-900 mb-2">{job.title}</h1>
                    <div className="flex items-center justify-center gap-2 text-slate-500 mb-8">
                        <MapPin size={16} />
                        <span>{recruiterProfile?.company || 'Empresa Confidencial'} - {job.location}</span>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-6">
                        {isAuth ? (
                            <>
                                <p className="text-slate-600">Reconhecemos que você já está logado. Clique no botão abaixo para concluir sua candidatura usando seu perfil atual salvo na base.</p>
                                {applyError && (
                                    <div className="p-3 bg-red-100 text-red-700 rounded-md text-sm">
                                        {applyError}
                                    </div>
                                )}
                                <Button
                                    onClick={handleApply}
                                    disabled={isApplying}
                                    className="w-full py-6 text-lg bg-gradient-to-r from-[#5C7362] to-[#3D5C47] hover:from-[#6B8470] hover:to-[#4A6B54] text-white font-semibold rounded-lg transition-all shadow-md hover:shadow-lg gap-2"
                                >
                                    {isApplying ? <Loader2 className="animate-spin" size={20} /> : <CheckCircle size={20} />}
                                    {isApplying ? 'Processando...' : 'Confirmar Candidatura'}
                                </Button>
                            </>
                        ) : (
                            <>
                                <p className="text-slate-600">Para continuar, faça login ou crie sua conta de candidato. Seu progresso será salvo e você poderá gerenciar todas as suas candidaturas em um só lugar.</p>

                                <div className="flex flex-col gap-4">
                                    <Button
                                        onClick={() => handleAuthRedirect('login')}
                                        className="w-full py-6 text-lg bg-gradient-to-r from-[#5C7362] to-[#3D5C47] hover:from-[#6B8470] hover:to-[#4A6B54] text-white font-semibold rounded-lg transition-all shadow-md hover:shadow-lg gap-2"
                                    >
                                        <LogIn size={20} />
                                        Entrar para Candidatar-se
                                    </Button>
                                    <Button
                                        onClick={() => handleAuthRedirect('register')}
                                        variant="outline"
                                        className="w-full py-6 text-lg gap-2 border-[#5C7362] text-[#5C7362] hover:bg-[#5C7362]/10 font-bold rounded-lg"
                                    >
                                        <UserPlus size={20} />
                                        Criar Conta e Candidatar-se
                                    </Button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>

            <ModalCompletarPerfil
                isOpen={showProfileModal}
                onClose={() => setShowProfileModal(false)}
                missingFields={missingFields}
                onSubmit={handleApply}
                loading={isApplying}
            />
        </div>
    );
};

export default PortalVagasApply;
