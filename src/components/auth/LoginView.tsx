import React, { useState } from 'react';
import { supabaseService } from '../../lib/supabase';
import { PartnerProfile } from '../../types';

interface LoginViewProps {
  onSuccess: (profile: PartnerProfile) => void;
  onGoToRegister: () => void;
  onOpenSupabaseConfig?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onSuccess,
  onGoToRegister,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryStatus, setRecoveryStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Informe seu e-mail e senha.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await supabaseService.signIn(email.trim(), password);
      if (res.error) {
        const err = res.error.toLowerCase();
        if (
          err.includes('invalid') ||
          err.includes('credentials') ||
          err.includes('login') ||
          err.includes('not found') ||
          err.includes('password') ||
          err.includes('user') ||
          err.includes('incorret')
        ) {
          setErrorMsg('E-mail ou senha incorretos. Verifique suas credenciais e tente novamente.');
        } else {
          setErrorMsg(res.error);
        }
        setLoading(false);
        return;
      }

      if (res.profile) {
        onSuccess(res.profile);
      } else {
        // Fallback profile if profile row not yet created in table
        const fallbackProfile: PartnerProfile = {
          id: res.user.id,
          email: res.user.email,
          role: 'partner',
          company_name: 'Minha Empresa',
          trade_name: 'Minha Empresa',
          phone: '',
          street: 'Av. Paulista',
          number: '1000',
          neighborhood: 'Bela Vista',
          city: 'São Paulo',
        };
        onSuccess(fallbackProfile);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao realizar login.');
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryEmail.trim()) return;

    setRecoveryStatus('loading');
    const res = await supabaseService.resetPassword(recoveryEmail);
    if (res.success) {
      setRecoveryStatus('success');
    } else {
      setRecoveryStatus('error');
    }
  };

  return (
    <div className="min-h-screen bg-[#f9f9ff] flex flex-col justify-between max-w-md mx-auto px-6 pt-[max(env(safe-area-inset-top,0px),2.5rem)] pb-8">
      {/* Top Brand Logo */}
      <div className="pt-2 flex flex-col items-center text-center">
        <div className="flex items-center gap-2 mb-2">
          <img
            alt="Logo Ali"
            className="h-12 w-auto object-contain"
            src="/logo.png"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </div>
        <div className="inline-block bg-[#ff6a00]/10 text-[#ff6a00] font-bold text-xs uppercase px-3 py-1 rounded-full mb-3 tracking-wider">
          Portal do Parceiro
        </div>
        <h1 className="text-2xl font-bold text-[#151c27]">
          Acesse sua conta
        </h1>
        <p className="text-sm text-[#565e74] mt-1 max-w-xs">
          Solicite entregadores e acompanhe suas entregas em tempo real.
        </p>
      </div>

      {/* Main Login Card */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#e2e8f8] my-6">
        {errorMsg && (
          <div className="mb-4 p-3.5 bg-red-50 border border-red-300 text-red-700 text-xs font-semibold rounded-xl flex items-center gap-2.5 animate-in fade-in duration-150 shadow-2xs">
            <span className="material-symbols-outlined text-[20px] text-red-600 shrink-0">error</span>
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#151c27] mb-1">
              E-mail da empresa
            </label>
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-3 text-[20px] text-gray-400">
                mail
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="seu-email@empresa.com.br"
                className={`w-full h-12 pl-10 pr-3 rounded-xl border text-sm outline-none transition-all ${
                  errorMsg
                    ? 'border-red-300 bg-red-50/15 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                    : 'border-gray-200 focus:border-[#ff6a00] focus:ring-2 focus:ring-[#ff6a00]/20'
                }`}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-[#151c27]">
                Senha de acesso
              </label>
              <button
                type="button"
                onClick={() => setForgotPasswordOpen(true)}
                className="text-xs text-[#ff6a00] hover:underline font-medium"
              >
                Esqueci a senha
              </button>
            </div>
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-3 text-[20px] text-gray-400">
                lock
              </span>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="••••••••"
                className={`w-full h-12 pl-10 pr-11 rounded-xl border text-sm outline-none transition-all ${
                  errorMsg
                    ? 'border-red-300 bg-red-50/15 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                    : 'border-gray-200 focus:border-[#ff6a00] focus:ring-2 focus:ring-[#ff6a00]/20'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-gray-400 hover:text-gray-700 active:scale-90 transition-all p-0.5 cursor-pointer flex items-center justify-center"
                title={showPassword ? 'Ocultar senha' : 'Ver senha'}
              >
                <span className="material-symbols-outlined text-[20px]">
                  {showPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 bg-[#ff6a00] text-white font-semibold text-sm rounded-xl hover:bg-[#e05d00] active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-70 mt-2"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <span>Entrar no Logo Ali</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Footer Register Call to Action */}
      <div className="text-center space-y-4">
        <p className="text-sm text-[#565e74]">
          Ainda não tem cadastro?{' '}
          <button
            onClick={onGoToRegister}
            className="text-[#ff6a00] font-semibold hover:underline"
          >
            Cadastrar minha empresa
          </button>
        </p>
      </div>

      {/* Forgot Password Modal */}
      {forgotPasswordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white w-full max-w-sm rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#151c27]">
                Recuperação de Senha
              </h3>
              <button
                onClick={() => {
                  setForgotPasswordOpen(false);
                  setRecoveryStatus('idle');
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {recoveryStatus === 'success' ? (
              <div className="text-center py-4 space-y-3">
                <span className="material-symbols-outlined text-[48px] text-emerald-500">
                  check_circle
                </span>
                <p className="text-sm text-gray-700 font-medium">
                  E-mail de recuperação enviado com sucesso pelo Supabase! Verifique sua caixa de entrada.
                </p>
                <button
                  onClick={() => {
                    setForgotPasswordOpen(false);
                    setRecoveryStatus('idle');
                  }}
                  className="w-full h-10 bg-[#ff6a00] text-white rounded-xl text-sm font-semibold"
                >
                  OK, entendi
                </button>
              </div>
            ) : (
              <form onSubmit={handleRecoverPassword} className="space-y-3">
                <p className="text-xs text-gray-500">
                  Digite o e-mail cadastrado da sua empresa para receber as instruções do Supabase.
                </p>
                <input
                  type="email"
                  required
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="seu-email@empresa.com"
                  className="w-full h-11 px-3 rounded-xl border border-gray-300 text-sm focus:border-[#ff6a00] outline-none"
                />
                {recoveryStatus === 'error' && (
                  <p className="text-xs text-red-600">
                    Não foi possível enviar o e-mail. Verifique o endereço.
                  </p>
                )}
                <button
                  type="submit"
                  disabled={recoveryStatus === 'loading'}
                  className="w-full h-11 bg-[#ff6a00] text-white font-semibold text-sm rounded-xl hover:bg-[#e05d00] transition-colors"
                >
                  {recoveryStatus === 'loading' ? 'Enviando...' : 'Enviar link de recuperação'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
