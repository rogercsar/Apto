import React, { useState } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import { toDateInputValue } from '@/utils/dateUtils';

const ModalCompletarPerfil = ({
    isOpen,
    onClose,
    missingFields,
    onSubmit,
    loading,
    title = "Complete seu Perfil",
    description = "Para avaliarmos sua candidatura da melhor forma, precisamos que você forneça os seguintes dados que estão faltando no seu perfil:",
    buttonText = "Salvar e Candidatar",
    isMandatory = false
}) => {
    const [formData, setFormData] = useState({});

    if (!isOpen) return null;

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const cleanedData = { ...formData };
        if (cleanedData.data_nascimento) {
            cleanedData.data_nascimento = toDateInputValue(cleanedData.data_nascimento);
        }
        onSubmit(cleanedData);
    };

    const needsField = (field) => missingFields?.includes(field);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200">
                <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                        <AlertCircle className="text-amber-500" size={24} />
                        {title}
                    </h2>
                    {!isMandatory && (
                        <button
                            onClick={onClose}
                            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                            <X size={20} />
                        </button>
                    )}
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    {needsField('nome') && (
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Nome Completo *</label>
                            <input
                                type="text"
                                name="nome"
                                required
                                value={formData.nome || ''}
                                onChange={handleChange}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#483434] focus:border-[#483434] outline-none text-slate-700"
                                placeholder="Seu nome completo"
                            />
                        </div>
                    )}

                    {needsField('cpf') && (
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">CPF *</label>
                            <input
                                type="text"
                                name="cpf"
                                required
                                value={formData.cpf || ''}
                                onChange={handleChange}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#483434] focus:border-[#483434] outline-none text-slate-700"
                                placeholder="000.000.000-00"
                            />
                        </div>
                    )}

                    {needsField('telefone') && (
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Telefone / Celular *</label>
                            <input
                                type="text"
                                name="telefone"
                                required
                                value={formData.telefone || ''}
                                onChange={handleChange}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#483434] focus:border-[#483434] outline-none text-slate-700"
                                placeholder="(00) 00000-0000"
                            />
                        </div>
                    )}

                    {needsField('data_nascimento') && (
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Data de Nascimento *</label>
                            <input
                                type="date"
                                name="data_nascimento"
                                required
                                value={formData.data_nascimento || ''}
                                onChange={handleChange}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#483434] focus:border-[#483434] outline-none text-slate-700"
                            />
                        </div>
                    )}

                    {needsField('escolaridade') && (
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Escolaridade *</label>
                            <select
                                name="escolaridade"
                                required
                                value={formData.escolaridade || ''}
                                onChange={handleChange}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#483434] focus:border-[#483434] outline-none text-slate-700"
                            >
                                <option value="">Selecione sua escolaridade</option>
                                <option value="ENSINO_MEDIO">Ensino Médio</option>
                                <option value="TECNICO">Técnico</option>
                                <option value="SUPERIOR_INCOMPLETO">Superior Incompleto</option>
                                <option value="SUPERIOR_COMPLETO">Superior Completo</option>
                                <option value="POS_GRADUACAO">Pós-Graduação</option>
                                <option value="MESTRADO">Mestrado</option>
                                <option value="DOUTORADO">Doutorado</option>
                            </select>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        {needsField('cidade') && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Cidade *</label>
                                <input
                                    type="text"
                                    name="cidade"
                                    required
                                    value={formData.cidade || ''}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#483434] focus:border-[#483434] outline-none text-slate-700"
                                    placeholder="Ex: São Paulo"
                                />
                            </div>
                        )}

                        {needsField('estado') && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Estado (UF) *</label>
                                <input
                                    type="text"
                                    name="estado"
                                    required
                                    maxLength={2}
                                    value={formData.estado || ''}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#483434] focus:border-[#483434] outline-none text-slate-700 uppercase"
                                    placeholder="SP"
                                />
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        {needsField('anos_experiencia') && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Meses de Experiência *</label>
                                <input
                                    type="number"
                                    min="0"
                                    name="anos_experiencia"
                                    required
                                    value={formData.anos_experiencia || ''}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#483434] focus:border-[#483434] outline-none text-slate-700"
                                    placeholder="Ex: 24"
                                />
                            </div>
                        )}

                        {needsField('pretensao_salarial') && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Pretensão Salarial *</label>
                                <input
                                    type="number"
                                    min="0"
                                    step="100"
                                    name="pretensao_salarial"
                                    required
                                    value={formData.pretensao_salarial || ''}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#483434] focus:border-[#483434] outline-none text-slate-700"
                                    placeholder="R$"
                                />
                            </div>
                        )}
                    </div>

                    {needsField('modalidade_trabalho') && (
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Modalidade Preferida *</label>
                            <select
                                name="modalidade_trabalho"
                                required
                                value={formData.modalidade_trabalho || ''}
                                onChange={handleChange}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#483434] focus:border-[#483434] outline-none text-slate-700"
                            >
                                <option value="">Selecione a modalidade</option>
                                <option value="PRESENCIAL">Presencial</option>
                                <option value="HIBRIDO">Híbrido</option>
                                <option value="HOME_OFFICE">Home Office</option>
                            </select>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        {needsField('cnh') && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">CNH *</label>
                                <select
                                    name="cnh"
                                    required
                                    value={formData.cnh || ''}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#483434] focus:border-[#483434] outline-none text-slate-700"
                                >
                                    <option value="">Selecione</option>
                                    <option value="NÃO POSSUI">Não possui</option>
                                    <option value="A">A</option>
                                    <option value="B">B</option>
                                    <option value="AB">AB</option>
                                    <option value="C">C</option>
                                    <option value="D">D</option>
                                    <option value="E">E</option>
                                </select>
                            </div>
                        )}

                        {needsField('disponibilidade_inicio') && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Disponibilidade *</label>
                                <input
                                    type="text"
                                    name="disponibilidade_inicio"
                                    required
                                    value={formData.disponibilidade_inicio || ''}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#483434] focus:border-[#483434] outline-none text-slate-700"
                                    placeholder="Ex: Imediata"
                                />
                            </div>
                        )}
                    </div>

                    {needsField('teste_comportamental') && (
                        <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex items-start gap-3 animate-pulse">
                            <AlertCircle className="text-amber-600 shrink-0" size={20} />
                            <div className="flex-1">
                                <p className="text-sm font-black text-amber-900">Teste Comportamental Pendente</p>
                                <p className="text-xs text-amber-800 font-medium leading-relaxed">
                                    É obrigatório concluir o teste comportamental DISC para se candidatar. Este teste leva cerca de 5 minutos.
                                </p>
                                <a
                                    href="/portal-candidato/curriculo"
                                    className="inline-block text-xs font-black text-[#483434] hover:text-[#3A2828] underline mt-2 uppercase tracking-wider"
                                >
                                    Realizar Teste Agora →
                                </a>
                            </div>
                        </div>
                    )}

                    <div className="pt-4 mt-6 border-t border-slate-100 flex justify-end gap-3">
                        {!isMandatory && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-5 py-2.5 text-slate-600 font-medium hover:bg-slate-100 rounded-xl transition-colors"
                            >
                                Cancelar
                            </button>
                        )}
                        <button
                            type="submit"
                            disabled={loading}
                            className={`px-6 py-2.5 bg-[#483434] text-white font-bold rounded-xl hover:bg-[#483434]/90 transition-colors flex items-center gap-2 disabled:opacity-70 ${isMandatory ? 'w-full justify-center' : ''}`}
                        >
                            {loading ? 'Salvando...' : (
                                <>
                                    <Save size={18} /> {buttonText}
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ModalCompletarPerfil;
