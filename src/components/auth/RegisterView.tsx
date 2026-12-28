import React, { useState } from 'react';
import { supabaseService } from '../../lib/supabase';
import { PartnerProfile } from '../../types';
import { fetchAddressByCep, formatCep, formatCnpj, formatPhone } from '../../lib/cep';

interface RegisterViewProps {
  onSuccess: (profile: PartnerProfile) => void;
  onGoToLogin: () => void;
}

export const RegisterView: React.FC<RegisterViewProps> = ({
  onSuccess,
  onGoToLogin,
}) => {
  const [step, setStep] = useState<1 | 2>(1); // Step 1: Empresa & Responsável, Step 2: Endereço & Senha
  const [loading, setLoading] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form State
  const [cnpj, setCnpj] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [tradeName, setTradeName] = useState('');
  const [responsibleName, setResponsibleName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Address
  const [cep, setCep] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');

  // Auto CEP search
  const handleCepChange = async (value: string) => {
    const formatted = formatCep(value);
    setCep(formatted);

    const clean = formatted.replace(/\D/g, '');
    if (clean.length === 8) {
      setCepLoading(true);
      const res = await fetchAddressByCep(clean);
      setCepLoading(false);
      if (res) {
        if (res.street) setStreet(res.street);
        if (res.neighborhood) setNeighborhood(res.neighborhood);
        if (res.city) setCity(res.city);
      }
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cnpj.trim() || !companyName.trim() || !tradeName.trim() || !responsibleName.trim() || !phone.trim()) {
      setErrorMsg('Preencha todos os campos obrigatórios da empresa.');
      return;
    }
    setErrorMsg('');
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim() || !cep.trim() || !street.trim() || !number.trim() || !neighborhood.trim() || !city.trim()) {
      setErrorMsg('Preencha todos os campos de endereço e credenciais.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('A senha deve conter no mínimo 6 caracteres.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await supabaseService.signUpPartner({
        email,
        password,
        company_name: companyName,
        trade_name: tradeName,
        cnpj,
        responsible_name: responsibleName,
        phone,
        cep,
        street,
        number,
        complement,
        neighborhood,
        city,
      });

      if (res.error) {
        setErrorMsg(res.error);
        setLoading(false);
        return;
      }

      if (res.profile) {
        onSuccess(res.profile);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao cadastrar parceiro.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f9f9ff] flex flex-col justify-between max-w-md mx-auto px-5 pt-[max(env(safe-area-inset-top,0px),1.75rem)] pb-6">
      {/* Top Header */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={step === 2 ? () => setStep(1) : onGoToLogin}
            className="w-10 h-10 rounded-full bg-white border border-[#e2e8f8] flex items-center justify-center text-[#151c27] shadow-xs active:scale-95 transition-transform"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          </button>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#565e74]">
            <span className={step === 1 ? 'text-[#ff6a00] font-bold' : ''}>1. Dados</span>
            <span>&bull;</span>
            <span className={step === 2 ? 'text-[#ff6a00] font-bold' : ''}>2. Endereço e Acesso</span>
          </div>
        </div>

        <div className="mb-4">
          <h1 className="text-2xl font-bold text-[#151c27]">
            Cadastro de Parceiro
          </h1>
          <p className="text-xs text-[#565e74] mt-0.5">
            {step === 1
              ? 'Informe os dados da sua empresa e do responsável'
              : 'Endereço comercial onde os entregadores farão a coleta'}
          </p>
        </div>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-[#e2e8f8] mb-4">
        {errorMsg && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{errorMsg}</span>
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleNextStep} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#151c27] mb-1">
                CNPJ *
              </label>
              <input
                type="text"
                required
                value={cnpj}
                onChange={(e) => setCnpj(formatCnpj(e.target.value))}
                placeholder="00.000.000/0001-00"
                maxLength={18}
                className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#151c27] mb-1">
                Razão Social *
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Ex: Restaurante Bom Sabor LTDA"
                className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#151c27] mb-1">
                Nome Fantasia (Como aparece no App) *
              </label>
              <input
                type="text"
                required
                value={tradeName}
                onChange={(e) => setTradeName(e.target.value)}
                placeholder="Ex: Restaurante Bom Sabor"
                className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#151c27] mb-1">
                Nome do Responsável *
              </label>
              <input
                type="text"
                required
                value={responsibleName}
                onChange={(e) => setResponsibleName(e.target.value)}
                placeholder="Ex: Carlos Oliveira"
                className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#151c27] mb-1">
                Telefone / WhatsApp Comercial *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                placeholder="(11) 98765-4321"
                maxLength={15}
                className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full h-12 bg-[#ff6a00] text-white font-semibold text-sm rounded-xl hover:bg-[#e05d00] active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-sm mt-4"
            >
              <span>Continuar para Endereço</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-[#151c27] mb-1">
                  CEP de Coleta *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={cep}
                    onChange={(e) => handleCepChange(e.target.value)}
                    placeholder="00000-000"
                    maxLength={9}
                    className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
                  />
                  {cepLoading && (
                    <span className="absolute right-3 top-3 w-4 h-4 border-2 border-[#ff6a00] border-t-transparent rounded-full animate-spin" />
                  )}
                </div>
              </div>
              <div className="col-span-1 flex items-end">
                <span className="text-[10px] text-gray-500 pb-2">
                  Preenchimento automático
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-[#151c27] mb-1">
                  Rua / Avenida *
                </label>
                <input
                  type="text"
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Rua das Flores"
                  className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
                />
              </div>
              <div className="col-span-1">
                <label className="block text-xs font-semibold text-[#151c27] mb-1">
                  Número *
                </label>
                <input
                  type="text"
                  required
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  placeholder="123"
                  className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[#151c27] mb-1">
                  Complemento
                </label>
                <input
                  type="text"
                  value={complement}
                  onChange={(e) => setComplement(e.target.value)}
                  placeholder="Sala 4, Bloco B"
                  className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#151c27] mb-1">
                  Bairro *
                </label>
                <input
                  type="text"
                  required
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Centro"
                  className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#151c27] mb-1">
                Cidade *
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="São Paulo"
                className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
              />
            </div>

            <div className="pt-2 border-t border-gray-100">
              <label className="block text-xs font-semibold text-[#151c27] mb-1">
                E-mail para Login *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contato@empresa.com"
                className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#151c27] mb-1">
                Senha de Acesso * (mínimo 6 dígitos)
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-1/3 h-12 border border-gray-300 text-gray-700 font-semibold text-sm rounded-xl hover:bg-gray-50"
              >
                Voltar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 h-12 bg-[#ff6a00] text-white font-semibold text-sm rounded-xl hover:bg-[#e05d00] active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-70"
              >
                {loading ? (
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Concluir Cadastro</span>
                    <span className="material-symbols-outlined text-[18px]">check</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Footer */}
      <div className="text-center py-2">
        <p className="text-sm text-[#565e74]">
          Já possui conta?{' '}
          <button
            onClick={onGoToLogin}
            className="text-[#ff6a00] font-semibold hover:underline"
          >
            Fazer login
          </button>
        </p>
      </div>
    </div>
  );
};
