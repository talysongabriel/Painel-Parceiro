import React from 'react';
import { PartnerProfile } from '../../types';

interface HeaderProps {
  currentTab: string;
  profile: PartnerProfile | null;
  supabaseConnected: boolean;
  onOpenSupabaseConfig: () => void;
  onOpenNotifications: () => void;
  unreadCount?: number;
  onOpenProfile: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  profile,
  supabaseConnected,
  onOpenSupabaseConfig,
  onOpenNotifications,
  unreadCount = 0,
  onOpenProfile,
}) => {
  const getTabTitle = () => {
    switch (currentTab) {
      case 'inicio': return 'Início';
      case 'entregas': return 'Entregas Ativas';
      case 'historico': return 'Histórico';
      case 'perfil': return 'Perfil da Empresa';
      default: return 'Início';
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#f9f9ff]/95 backdrop-blur-md shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-[#e2e8f8]/60 pt-[max(env(safe-area-inset-top,0px),16px)]">
      <div className="h-16 max-w-lg mx-auto px-4 flex items-center justify-between gap-2">
        {/* Brand & Tab Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            alt="Logo Ali"
            className="h-8 w-auto object-contain shrink-0"
            src="/logo.png"
            onError={(e) => {
              // Hide image gracefully if /logo.png is not yet provided by the user
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="flex flex-col min-w-0">
            <span className="text-[11px] font-bold text-[#ff6a00] tracking-wider uppercase leading-none">
              Parceiro
            </span>
            <span className="text-[15px] font-semibold text-[#151c27] truncate leading-tight mt-0.5">
              {getTabTitle()}
            </span>
          </div>
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Notifications */}
          <button
            onClick={onOpenNotifications}
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#565e74] hover:text-[#151c27] hover:bg-[#e7eefe]/50 transition-colors relative"
            title="Notificações"
          >
            <span className="material-symbols-outlined text-[22px]">notifications</span>
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#ff6a00]" />
            )}
          </button>

          {/* Profile Shortcut */}
          <button
            onClick={onOpenProfile}
            className="w-8 h-8 rounded-full bg-[#ff6a00] text-white flex items-center justify-center shrink-0 shadow-sm active:scale-95 transition-transform font-bold text-xs overflow-hidden border border-white"
            title={profile?.trade_name || 'Perfil'}
          >
            {profile?.logo_signed_url ? (
              <img
                src={profile.logo_signed_url}
                alt={profile.trade_name || 'Logo'}
                className="w-full h-full object-cover"
              />
            ) : profile?.trade_name ? (
              profile.trade_name.substring(0, 1).toUpperCase()
            ) : (
              <span className="material-symbols-outlined text-[18px]">person</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
