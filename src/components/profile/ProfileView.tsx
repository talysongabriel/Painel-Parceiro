import React, { useState, useEffect, useRef } from 'react';
import { PartnerProfile } from '../../types';
import { supabaseService } from '../../lib/supabase';
import { formatCep, formatPhone } from '../../lib/cep';

interface ProfileViewProps {
  profile: PartnerProfile;
  supabaseConnected: boolean;
  onOpenSupabaseConfig: () => void;
  onLogout: () => void;
  onUpdateProfile: (updated: PartnerProfile) => void;
  onOpenHelp?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  supabaseConnected,
  onOpenSupabaseConfig,
  onLogout,
  onUpdateProfile,
  onOpenHelp,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Logo state
  const [logoSignedUrl, setLogoSignedUrl] = useState<string | null>(profile.logo_signed_url || null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoMsg, setLogoMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Synchronize signed url when profile changes or refresh from Supabase Storage
  useEffect(() => {
    if (profile.logo_signed_url) {
      setLogoSignedUrl(profile.logo_signed_url);
    } else if (profile.logo_url) {
      supabaseService.getPartnerLogoSignedUrl(profile.logo_url).then((url) => {
        if (url) {
          setLogoSignedUrl(url);
          onUpdateProfile({ ...profile, logo_signed_url: url });
        }
      });
    } else {
      setLogoSignedUrl(null);
    }
  }, [profile.logo_url, profile.logo_signed_url]);

  // Edit fields
  const [tradeName, setTradeName] = useState(profile.trade_name || profile.full_name || '');
  const [responsibleName, setResponsibleName] = useState(profile.responsible_name || profile.full_name || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [street, setStreet] = useState(profile.street || '');
  const [number, setNumber] = useState(profile.number || '');
  const [complement, setComplement] = useState(profile.complement || '');
  const [neighborhood, setNeighborhood] = useState(profile.neighborhood || '');
  const [city, setCity] = useState(profile.city || '');
  const [cep, setCep] = useState(profile.cep || '');

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input so selecting the same file again triggers change event
    e.target.value = '';

    setUploadingLogo(true);
    setLogoMsg(null);

    const res = await supabaseService.uploadPartnerLogo(file, profile.logo_url);
    if (res.success && res.path) {
      const freshSignedUrl = res.signedUrl || null;
      setLogoSignedUrl(freshSignedUrl);
      setLogoMsg({ type: 'success', text: 'Logo atualizada com sucesso.' });

      const updated: PartnerProfile = {
        ...profile,
        logo_url: res.path,
        logo_signed_url: freshSignedUrl || undefined,
      };
      onUpdateProfile(updated);
      setTimeout(() => setLogoMsg(null), 4000);
    } else {
      setLogoMsg({
        type: 'error',
        text: res.error || 'Não foi possível enviar a logo.',
      });
    }
    setUploadingLogo(false);
  };

  const handleRemoveLogo = async () => {
    if (!profile.logo_url) return;
    if (!confirm('Deseja realmente remover a logo do estabelecimento?')) return;

    setUploadingLogo(true);
    setLogoMsg(null);

    const res = await supabaseService.removePartnerLogo(profile.logo_url);
    if (res.success) {
      setLogoSignedUrl(null);
      setLogoMsg({ type: 'success', text: 'Logo removida com sucesso.' });

      const updated: PartnerProfile = {
        ...profile,
        logo_url: undefined,
        logo_signed_url: undefined,
      };
      onUpdateProfile(updated);
      setTimeout(() => setLogoMsg(null), 3000);
    } else {
      setLogoMsg({
        type: 'error',
        text: res.error || 'Não foi possível remover a logo.',
      });
    }
    setUploadingLogo(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const updated: PartnerProfile = {
      ...profile,
      trade_name: tradeName,
      responsible_name: responsibleName,
      phone,
      street,
      number,
      complement,
      neighborhood,
      city,
      cep,
      updated_at: new Date().toISOString(),
    };

    // Update in Supabase profiles if possible
    if (supabaseService.client) {
      try {
        await supabaseService.client.from('profiles').update({
          full_name: responsibleName || tradeName,
          phone: phone.replace(/\D/g, ''),
          updated_at: new Date().toISOString(),
        }).eq('id', profile.id);

        await supabaseService.client.from('partners').update({
          trade_name: tradeName,
          phone: phone.replace(/\D/g, ''),
          updated_at: new Date().toISOString(),
        }).eq('id', profile.id);
      } catch (err) {
        console.warn('Profile save warning:', err);
      }
    }

    onUpdateProfile(updated);
    setSaving(false);
    setIsEditing(false);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  return (
    <div className="flex flex-col w-full px-4 pt-3 pb-24 max-w-lg mx-auto gap-4">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-[#151c27]">
            Perfil da Empresa
          </h1>
          <p className="text-xs text-[#565e74]">
            Dados cadastrais no Supabase e endereço de coleta
          </p>
        </div>
        <button
          onClick={() => setIsEditing(!isEditing)}
          className={`h-9 px-3.5 rounded-xl text-xs font-bold transition-colors ${
            isEditing
              ? 'bg-gray-200 text-gray-800'
              : 'bg-[#ff6a00]/10 text-[#ff6a00] hover:bg-[#ff6a00]/20'
          }`}
        >
          {isEditing ? 'Cancelar' : 'Editar Dados'}
        </button>
      </div>

      {saveSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>Dados atualizados com sucesso no Supabase!</span>
        </div>
      )}

      {/* Main Profile Summary Header */}
      <div className="bg-white rounded-2xl border border-[#e2e8f8] p-5 shadow-xs flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-white border border-[#e2e8f8] flex items-center justify-center font-black text-2xl shadow-sm shrink-0 overflow-hidden relative">
          {logoSignedUrl ? (
            <img
              src={logoSignedUrl}
              alt={profile.trade_name || 'Logo'}
              className="w-full h-full object-contain p-1"
            />
          ) : (
            <div className="w-full h-full bg-[#ff6a00] text-white flex items-center justify-center">
              {(profile.trade_name || profile.company_name || profile.full_name || 'E').substring(0, 2).toUpperCase()}
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h2 className="font-bold text-base text-[#151c27] truncate">
              {profile.trade_name || profile.company_name || profile.full_name}
            </h2>
            <span className="material-symbols-outlined text-[16px] text-[#ff6a00]" style={{ fontVariationSettings: "'FILL' 1" }}>
              verified
            </span>
          </div>
          <p className="text-xs text-[#565e74] truncate">
            {profile.company_name || profile.email}
          </p>
          <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#f0f3ff] text-[#0053db] text-[10px] font-bold">
            Perfil Parceiro (Role: {profile.role})
          </span>
        </div>
      </div>

      {/* Establishment Logo Management Card */}
      <div className="bg-white rounded-2xl border border-[#e2e8f8] p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-[#ff6a00]">
              storefront
            </span>
            <h3 className="font-bold text-sm text-[#151c27]">
              Logo do estabelecimento
            </h3>
          </div>
          <span className="text-[10px] font-bold text-[#565e74] bg-[#f0f3ff] px-2 py-0.5 rounded-full">
            Bucket Privado (partner-logos)
          </span>
        </div>

        {/* Feedback Alert */}
        {logoMsg && (
          <div
            className={`p-3 rounded-xl text-xs flex items-center gap-2 transition-all ${
              logoMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {logoMsg.type === 'success' ? 'check_circle' : 'error'}
            </span>
            <span className="font-semibold">{logoMsg.text}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
          {/* Logo preview or Placeholder */}
          <div className="relative group shrink-0">
            <div className="w-24 h-24 rounded-2xl border-2 border-dashed border-[#dbe1ff] bg-[#f9f9ff] flex items-center justify-center overflow-hidden shadow-xs">
              {logoSignedUrl ? (
                <img
                  src={logoSignedUrl}
                  alt={profile.trade_name || 'Logo do estabelecimento'}
                  className="w-full h-full object-contain p-1.5"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center p-2 text-gray-400">
                  <span className="material-symbols-outlined text-[32px] text-gray-300">
                    add_photo_alternate
                  </span>
                  <span className="text-[10px] font-medium text-gray-400 mt-0.5">
                    Sem logo
                  </span>
                </div>
              )}
            </div>

            {uploadingLogo && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-xs rounded-2xl flex flex-col items-center justify-center text-white">
                <span className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin mb-1" />
                <span className="text-[10px] font-bold">Enviando logo...</span>
              </div>
            )}
          </div>

          {/* Details & Actions */}
          <div className="flex-1 space-y-2 text-center sm:text-left">
            <p className="text-xs text-[#565e74]">
              Envie a imagem do seu comércio para ser exibida nas solicitações e identificação do parceiro.
            </p>
            <p className="text-[11px] text-gray-400">
              Formatos aceitos: <strong>JPG, PNG, WEBP ou SVG</strong> (máximo de <strong>5 MB</strong>).
            </p>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                onChange={handleLogoChange}
                disabled={uploadingLogo}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingLogo}
                className="h-9 px-3.5 bg-[#ff6a00] hover:bg-[#e05d00] active:scale-95 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-all disabled:opacity-60 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">
                  {logoSignedUrl ? 'sync' : 'upload'}
                </span>
                <span>{uploadingLogo ? 'Enviando logo...' : logoSignedUrl ? 'Alterar logo' : 'Enviar logo'}</span>
              </button>

              {logoSignedUrl && !uploadingLogo && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="h-9 px-3 bg-gray-100 hover:bg-red-50 text-gray-600 hover:text-red-600 active:scale-95 font-semibold text-xs rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
                  title="Remover logo atual"
                >
                  <span className="material-symbols-outlined text-[16px]">delete</span>
                  <span>Remover</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Form or Read Cards */}
      {isEditing ? (
        <form onSubmit={handleSave} className="bg-white rounded-2xl border border-[#e2e8f8] p-5 space-y-4 shadow-xs">
          <h3 className="font-bold text-sm text-[#151c27]">
            Editar Informações da Empresa
          </h3>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Nome Fantasia
            </label>
            <input
              type="text"
              required
              value={tradeName}
              onChange={(e) => setTradeName(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Nome do Responsável
            </label>
            <input
              type="text"
              required
              value={responsibleName}
              onChange={(e) => setResponsibleName(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Telefone / WhatsApp
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(formatPhone(e.target.value))}
              className="w-full h-11 px-3 rounded-xl border border-gray-200 text-sm focus:border-[#ff6a00] outline-none"
            />
          </div>

          <div className="pt-2 border-t border-gray-100">
            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
              Endereço Padrão de Coleta
            </h4>

            <div className="grid grid-cols-3 gap-2 mb-2">
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Rua</label>
                <input
                  type="text"
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-gray-200 text-xs focus:border-[#ff6a00] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Número</label>
                <input
                  type="text"
                  required
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-gray-200 text-xs focus:border-[#ff6a00] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-2">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Complemento</label>
                <input
                  type="text"
                  value={complement}
                  onChange={(e) => setComplement(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-gray-200 text-xs focus:border-[#ff6a00] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Bairro</label>
                <input
                  type="text"
                  required
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-gray-200 text-xs focus:border-[#ff6a00] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Cidade</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-gray-200 text-xs focus:border-[#ff6a00] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">CEP</label>
                <input
                  type="text"
                  required
                  value={cep}
                  onChange={(e) => setCep(formatCep(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border border-gray-200 text-xs focus:border-[#ff6a00] outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="w-1/3 h-11 border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 bg-[#ff6a00] text-white text-xs font-bold rounded-xl hover:bg-[#e05d00] transition-colors flex items-center justify-center gap-1.5 shadow-xs"
            >
              {saving ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          {/* Card: Dados da Empresa */}
          <div className="bg-white rounded-2xl border border-[#e2e8f8] p-4 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-bold text-[#151c27]">
              <span className="material-symbols-outlined text-[18px] text-[#ff6a00]">
                business
              </span>
              <span>DADOS DA CONTA NO SUPABASE</span>
            </div>

            <div className="space-y-2 text-xs divide-y divide-gray-100">
              <div className="flex justify-between pt-1">
                <span className="text-[#565e74]">ID do Usuário:</span>
                <span className="font-mono text-[10px] text-gray-600 truncate max-w-[180px]">{profile.id}</span>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-[#565e74]">Nome / Responsável:</span>
                <span className="font-semibold text-gray-900">{profile.full_name || profile.responsible_name}</span>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-[#565e74]">Nome Fantasia:</span>
                <span className="font-semibold text-gray-900">{profile.trade_name || 'Não informado'}</span>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-[#565e74]">Telefone:</span>
                <span className="font-semibold text-gray-900">{profile.phone || 'Não informado'}</span>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-[#565e74]">E-mail de Login:</span>
                <span className="font-semibold text-gray-900">{profile.email}</span>
              </div>
            </div>
          </div>

          {/* Card: Endereço da Empresa / Ponto de Coleta */}
          <div className="bg-white rounded-2xl border border-[#e2e8f8] p-4 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-bold text-[#151c27]">
              <span className="material-symbols-outlined text-[18px] text-[#ff6a00]">
                store
              </span>
              <span>ENDEREÇO DE COLETA PADRÃO</span>
            </div>

            <div className="bg-[#f9f9ff] p-3 rounded-xl border border-gray-100 text-xs space-y-1">
              <p className="font-semibold text-gray-900 text-sm">
                {profile.street || 'Av. Paulista'}, {profile.number || '1000'} {profile.complement ? `(${profile.complement})` : ''}
              </p>
              <p className="text-gray-600">
                {profile.neighborhood || 'Centro'} &bull; {profile.city || 'São Paulo'} - {profile.state || 'SP'}
              </p>
              {profile.cep && (
                <p className="text-gray-400 font-mono text-[11px]">
                  CEP: {profile.cep}
                </p>
              )}
            </div>
            <p className="text-[11px] text-gray-500 italic">
              Este endereço é enviado aos entregadores no App do Entregador como ponto de partida da corrida.
            </p>
          </div>
        </div>
      )}

      {/* Help Center Button */}
      {onOpenHelp && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onOpenHelp}
            className="w-full h-11 bg-white hover:bg-gray-50 active:scale-[0.99] text-gray-700 border border-[#e2e8f8] rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-[#ff6a00]">
              help_outline
            </span>
            <span>Central de Ajuda</span>
          </button>
        </div>
      )}

      {/* Logout Button */}
      <div className="pt-1">
        <button
          onClick={onLogout}
          className="w-full h-11 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors border border-red-200"
        >
          <span className="material-symbols-outlined text-[18px]">logout</span>
          <span>Sair da Conta ({profile.email})</span>
        </button>
      </div>
    </div>
  );
};
