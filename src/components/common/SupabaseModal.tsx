import React, { useState } from 'react';
import { supabaseService } from '../../lib/supabase';

interface SupabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCredentialsSaved: () => void;
}

export const SupabaseModal: React.FC<SupabaseModalProps> = ({
  isOpen,
  onClose,
  onCredentialsSaved,
}) => {
  const currentStatus = supabaseService.getStatus();
  const [url, setUrl] = useState(currentStatus.url || '');
  const [anonKey, setAnonKey] = useState('');
  const [copied, setCopied] = useState(false);
  const [showSql, setShowSql] = useState(true);
  const [saveSuccess, setSaveSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || !anonKey.trim()) {
      alert('Por favor informe a URL e a Anon Key do seu projeto Supabase.');
      return;
    }
    supabaseService.updateCredentials(url, anonKey);
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      onCredentialsSaved();
      onClose();
    }, 1200);
  };

  const copySql = () => {
    navigator.clipboard.writeText(supabaseService.getSupabaseSqlSchema());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-[#f9f9ff]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#0053db]/10 flex items-center justify-center text-[#0053db]">
              <span className="material-symbols-outlined text-[20px]">database</span>
            </div>
            <div>
              <h3 className="font-bold text-[#151c27] text-base leading-tight">
                Banco de Dados Supabase Conectado
              </h3>
              <p className="text-xs text-[#565e74]">
                Projeto: <span className="font-mono text-[11px] text-gray-800">{supabaseService.url.replace('https://', '')}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Status Banner */}
          <div className="p-3 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-900 flex items-start gap-3">
            <span className="w-3 h-3 rounded-full mt-0.5 shrink-0 bg-emerald-500 animate-pulse" />
            <div className="text-xs space-y-1">
              <p className="font-bold text-sm">
                Conexão Ativa com o Supabase
              </p>
              <p className="text-emerald-800">
                O aplicativo está conectado diretamente ao mesmo banco do <strong>App do Entregador Logo Ali</strong>. As tabelas detectadas são:
              </p>
              <div className="flex flex-wrap gap-1 pt-1 font-mono text-[10px]">
                <span className="bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">profiles</span>
                <span className="bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">drivers</span>
                <span className="bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">partners</span>
                <span className="bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">deliveries</span>
                <span className="bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">delivery_requests</span>
                <span className="bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">partner_addresses</span>
              </div>
            </div>
          </div>

          {/* SQL Script Accordion */}
          <div className="space-y-2 border border-blue-100 bg-[#f0f3ff] rounded-xl p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0053db] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px]">terminal</span>
                Patch de Banco Supabase (Idempotente)
              </span>
              <button
                type="button"
                onClick={() => setShowSql(!showSql)}
                className="text-xs text-gray-500 font-semibold"
              >
                {showSql ? 'Ocultar' : 'Exibir'}
              </button>
            </div>

            <p className="text-[11px] text-[#565e74]">
              Ajuste de search_path para o código de confirmação (digest) e habilitação de Realtime para motoristas. Execute no <strong>SQL Editor</strong> do Supabase:
            </p>

            {showSql && (
              <div className="relative mt-2">
                <pre className="bg-gray-900 text-gray-100 text-[10px] p-3 rounded-xl max-h-48 overflow-y-auto font-mono whitespace-pre-wrap">
                  {supabaseService.getSupabaseSqlSchema()}
                </pre>
                <button
                  onClick={copySql}
                  className="absolute top-2 right-2 px-3 py-1.5 bg-[#ff6a00] hover:bg-[#e05d00] text-white rounded-lg text-[11px] font-bold shadow-xs flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    {copied ? 'check' : 'content_copy'}
                  </span>
                  {copied ? 'Copiado!' : 'Copiar SQL'}
                </button>
              </div>
            )}
          </div>

          {/* Optional Form to update keys */}
          <form onSubmit={handleSave} className="space-y-3 pt-1 border-t border-gray-100">
            <h4 className="text-xs font-bold text-gray-700">
              Credenciais do Projeto
            </h4>

            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                Project URL
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-gray-300 text-xs font-mono outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                Anon Public Key
              </label>
              <input
                type="password"
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="Insira para alterar a chave padrão"
                className="w-full h-10 px-3 rounded-lg border border-gray-300 text-xs font-mono outline-none"
              />
            </div>

            {saveSuccess && (
              <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-medium text-center">
                ✓ Credenciais atualizadas com sucesso!
              </div>
            )}

            <button
              type="submit"
              className="w-full h-10 bg-gray-900 text-white font-semibold text-xs rounded-xl hover:bg-black transition-colors"
            >
              Salvar Alterações
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
