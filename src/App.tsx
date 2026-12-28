/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { PartnerProfile, Delivery } from './types';
import { supabaseService } from './lib/supabase';
import { Header } from './components/common/Header';
import { BottomNav } from './components/common/BottomNav';
import { SupabaseModal } from './components/common/SupabaseModal';
import { NotificationsModal } from './components/common/NotificationsModal';
import { LoginView } from './components/auth/LoginView';
import { RegisterView } from './components/auth/RegisterView';
import { DashboardView } from './components/dashboard/DashboardView';
import { ActiveDeliveriesView } from './components/delivery/ActiveDeliveriesView';
import { HistoryView } from './components/history/HistoryView';
import { ProfileView } from './components/profile/ProfileView';
import { RequestDeliveryModal } from './components/delivery/RequestDeliveryModal';
import { DeliveryTrackingModal } from './components/delivery/DeliveryTrackingModal';
import { HelpModal } from './components/common/HelpModal';

export default function App() {
  const [profile, setProfile] = useState<PartnerProfile | null>(null);
  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  const [currentTab, setCurrentTab] = useState<string>('inicio');
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [supabaseConnected, setSupabaseConnected] = useState<boolean>(true);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);

  // Modals
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [trackingDelivery, setTrackingDelivery] = useState<Delivery | null>(null);

  // Check auth session from Supabase on mount
  useEffect(() => {
    const status = supabaseService.getStatus();
    setSupabaseConnected(status.isConfigured);

    async function checkAuth() {
      setIsInitializing(true);
      try {
        const session = await supabaseService.getSession();
        if (session && session.user) {
          const currentProfile = await supabaseService.getCurrentProfile();
          if (currentProfile) {
            setProfile(currentProfile);
          } else {
            // Minimal profile from session user
            setProfile({
              id: session.user.id,
              email: session.user.email || '',
              role: (session.user.user_metadata?.role || 'partner') as any,
              trade_name: session.user.user_metadata?.trade_name || 'Minha Empresa',
              company_name: session.user.user_metadata?.company_name || 'Minha Empresa LTDA',
              phone: session.user.user_metadata?.phone || '',
              street: session.user.user_metadata?.street || 'Av. Paulista',
              number: session.user.user_metadata?.number || '1000',
              neighborhood: session.user.user_metadata?.neighborhood || 'Bela Vista',
              city: session.user.user_metadata?.city || 'São Paulo',
            });
          }
        }
      } catch (err) {
        console.error('Session check error:', err);
      } finally {
        setIsInitializing(false);
      }
    }

    checkAuth();
  }, []);

  // Subscribe to real deliveries in Supabase
  useEffect(() => {
    if (!profile) return;

    // Load real deliveries from Supabase and merge in-memory confirmation codes
    const unsubscribe = supabaseService.subscribeDeliveries(profile.id, (list) => {
      setDeliveries((prev) => {
        const codeMap = new Map<string, string>();
        prev.forEach((d) => {
          if (d.confirmation_code) codeMap.set(d.id, d.confirmation_code);
        });

        return list.map((item) => {
          const existingCode = codeMap.get(item.id);
          return existingCode ? { ...item, confirmation_code: existingCode } : item;
        });
      });

      // Keep tracking modal delivery in sync if open, preserving confirmation code in state
      setTrackingDelivery((prev) => {
        if (!prev) return null;
        const found = list.find((item) => item.id === prev.id);
        if (found) {
          return {
            ...found,
            confirmation_code: prev.confirmation_code || found.confirmation_code,
          };
        }
        return prev;
      });
    });

    // 1. Re-sync immediately when user returns to app (unlocking phone, coming back from another app)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        supabaseService.refreshDeliveries(profile.id);
      }
    };
    const handleWindowFocus = () => {
      supabaseService.refreshDeliveries(profile.id);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocus);

    // 2. Fallback polling: polls every 6s while there are active deliveries or while app is in foreground
    const syncInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        supabaseService.refreshDeliveries(profile.id);
      }
    }, 6000);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowFocus);
      clearInterval(syncInterval);
    };
  }, [profile]);

  const handleCredentialsSaved = () => {
    const status = supabaseService.getStatus();
    setSupabaseConnected(status.isConfigured);
    if (profile) {
      supabaseService.getDeliveries(profile.id).then((list) => {
        setDeliveries((prev) => {
          const codeMap = new Map<string, string>();
          prev.forEach((d) => {
            if (d.confirmation_code) codeMap.set(d.id, d.confirmation_code);
          });
          return list.map((item) => {
            const existingCode = codeMap.get(item.id);
            return existingCode ? { ...item, confirmation_code: existingCode } : item;
          });
        });
      });
    }
  };

  const handleLogout = async () => {
    await supabaseService.signOut();
    setProfile(null);
    setDeliveries([]);
    setAuthView('login');
  };

  const handleDeliveryCreated = (newDelivery: Delivery) => {
    // Add to list and open tracking modal immediately with its confirmation_code
    setDeliveries((prev) => [newDelivery, ...prev.filter((d) => d.id !== newDelivery.id)]);
    setTrackingDelivery(newDelivery);
  };

  const handleDeliveryUpdated = (updated: Delivery) => {
    setDeliveries((prev) =>
      prev.map((d) => (d.id === updated.id ? { ...d, ...updated } : d))
    );
    setTrackingDelivery(updated);
  };

  const activeCount = deliveries.filter((d) => {
    const s = (d.status || '').toLowerCase().trim();
    return s !== '' && !['delivered', 'completed', 'cancelled', 'canceled'].includes(s);
  }).length;

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-[#f9f9ff] flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <img
            alt="Logo Ali"
            className="h-10 w-auto object-contain animate-pulse"
            src="/logo.png"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <span className="text-xs text-[#565e74] font-medium flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#ff6a00] animate-ping" />
            Conectando ao banco de dados Supabase...
          </span>
        </div>
      </div>
    );
  }

  // Not authenticated view - Real Login/Signup
  if (!profile) {
    if (authView === 'register') {
      return (
        <>
          <RegisterView
            onSuccess={(p) => setProfile(p)}
            onGoToLogin={() => setAuthView('login')}
          />
          <SupabaseModal
            isOpen={isSupabaseModalOpen}
            onClose={() => setIsSupabaseModalOpen(false)}
            onCredentialsSaved={handleCredentialsSaved}
          />
        </>
      );
    }
    return (
      <>
        <LoginView
          onSuccess={(p) => setProfile(p)}
          onGoToRegister={() => setAuthView('register')}
          onOpenSupabaseConfig={() => setIsSupabaseModalOpen(true)}
        />
        <SupabaseModal
          isOpen={isSupabaseModalOpen}
          onClose={() => setIsSupabaseModalOpen(false)}
          onCredentialsSaved={handleCredentialsSaved}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#f9f9ff] text-[#151c27] flex flex-col antialiased selection:bg-[#ff6a00] selection:text-white">
      {/* Top Header */}
      <Header
        currentTab={currentTab}
        profile={profile}
        supabaseConnected={supabaseConnected}
        onOpenSupabaseConfig={() => setIsSupabaseModalOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        unreadCount={activeCount}
        onOpenProfile={() => setCurrentTab('perfil')}
      />

      {/* Main Content Area */}
      <main className="flex-1 w-full">
        {currentTab === 'inicio' && (
          <DashboardView
            profile={profile}
            deliveries={deliveries}
            onRequestDelivery={() => setIsRequestModalOpen(true)}
            onSelectDelivery={(delivery) => setTrackingDelivery(delivery)}
            onOpenSqlModal={() => setIsSupabaseModalOpen(true)}
            onOpenHelp={() => setIsHelpOpen(true)}
          />
        )}

        {currentTab === 'entregas' && (
          <ActiveDeliveriesView
            deliveries={deliveries}
            onRequestDelivery={() => setIsRequestModalOpen(true)}
            onSelectDelivery={(delivery) => setTrackingDelivery(delivery)}
          />
        )}

        {currentTab === 'historico' && (
          <HistoryView
            deliveries={deliveries}
            onSelectDelivery={(delivery) => setTrackingDelivery(delivery)}
          />
        )}

        {currentTab === 'perfil' && (
          <ProfileView
            profile={profile}
            supabaseConnected={supabaseConnected}
            onOpenSupabaseConfig={() => setIsSupabaseModalOpen(true)}
            onLogout={handleLogout}
            onUpdateProfile={(updated) => setProfile(updated)}
            onOpenHelp={() => setIsHelpOpen(true)}
          />
        )}
      </main>

      {/* Bottom Navigation */}
      <BottomNav
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        activeDeliveriesCount={activeCount}
      />

      {/* Request Delivery Modal */}
      <RequestDeliveryModal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        partnerProfile={profile}
        onDeliveryCreated={handleDeliveryCreated}
        onOpenSqlModal={() => setIsSupabaseModalOpen(true)}
      />

      {/* Realtime Delivery Tracking Modal */}
      <DeliveryTrackingModal
        delivery={trackingDelivery}
        isOpen={!!trackingDelivery}
        onClose={() => setTrackingDelivery(null)}
        onDeliveryUpdated={handleDeliveryUpdated}
      />

      {/* Supabase Config & Schema Modal */}
      <SupabaseModal
        isOpen={isSupabaseModalOpen}
        onClose={() => setIsSupabaseModalOpen(false)}
        onCredentialsSaved={handleCredentialsSaved}
      />

      {/* Notifications Drawer */}
      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        deliveries={deliveries}
        onSelectDelivery={(delivery) => setTrackingDelivery(delivery)}
      />

      {/* Help & Support Modal */}
      <HelpModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
      />
    </div>
  );
}
