import React, { useState, useEffect } from 'react';
import { PartnerProfile, Delivery } from '../../types';
import { formatCurrency } from '../../lib/cep';
import { supabaseService } from '../../lib/supabase';

interface DashboardViewProps {
  profile: PartnerProfile;
  deliveries: Delivery[];
  onRequestDelivery: () => void;
  onSelectDelivery: (delivery: Delivery) => void;
  onOpenSqlModal: () => void;
  onOpenHelp?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  deliveries,
  onRequestDelivery,
  onSelectDelivery,
  onOpenSqlModal,
  onOpenHelp,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'searching' | 'transit'>('all');
  const [onlineDriversCount, setOnlineDriversCount] = useState<number>(0);

  useEffect(() => {
    supabaseService.getOnlineDriversCount().then(setOnlineDriversCount);
    const interval = setInterval(() => {
      supabaseService.getOnlineDriversCount().then(setOnlineDriversCount);
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  // Compute real metrics from Supabase
  const activeDeliveries = deliveries.filter((d) => {
    const s = (d.status || '').toLowerCase().trim();
    return s !== '' && !['delivered', 'completed', 'cancelled', 'canceled'].includes(s);
  });

  const inTransitCount = deliveries.filter((d) => {
    const s = (d.status || '').toLowerCase().trim();
    return ['to_pickup', 'arrived_pickup', 'in_transit', 'accepted', 'picked_up', 'collected', 'delivering', 'in_progress'].includes(s);
  }).length;

  const searchingCount = deliveries.filter((d) => {
    const s = (d.status || '').toLowerCase().trim();
    return ['pending', 'searching_driver', 'offered'].includes(s);
  }).length;

  const completedTodayCount = deliveries.filter(
    (d) => ['delivered', 'completed'].includes((d.status || '').toLowerCase().trim())
  ).length;

  // Filter active list
  const filteredActive = activeDeliveries.filter((d) => {
    const s = (d.status || '').toLowerCase().trim();
    const isSearching = ['pending', 'searching_driver', 'offered'].includes(s);
    if (filterType === 'searching') return isSearching;
    if (filterType === 'transit') return !isSearching;
    return true;
  });

  const todayFormatted = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  }).format(new Date());

  const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  return (
    <div className="flex flex-col w-full px-4 pt-3 pb-24 max-w-lg mx-auto gap-4">
      {/* Top Greeting & Operational Status */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="text-xl sm:text-2xl font-black text-[#151c27] truncate tracking-tight">
              Olá, {profile.trade_name || profile.company_name || 'Parceiro'}
            </h1>
            <span
              className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#ff6a00]/15 text-[#ff6a00] shrink-0"
              title="Empresa Verificada no Supabase"
            >
              <span className="material-symbols-outlined text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                verified
              </span>
            </span>
          </div>
          <p className="text-xs text-[#565e74] mt-0.5">
            Visão geral do dia &bull; {capitalize(todayFormatted)}
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200/60 px-2.5 py-1 rounded-full shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[11px] font-semibold text-emerald-800">
            Operando
          </span>
        </div>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-2.5 w-full">
        {/* Card 1: Em andamento */}
        <div className="flex flex-col p-3 bg-white rounded-xl shadow-xs border border-[#e2e8f8] justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium text-[#565e74] truncate">
              Em andamento
            </span>
            <span className="flex h-2 w-2 relative shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0053db] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0053db]" />
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-auto">
            <span className="text-2xl font-black text-[#151c27] tabular-nums">
              {inTransitCount}
            </span>
            <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-full bg-[#dae2fd] text-[#0053db] text-[10px] font-bold">
              Ativas
            </span>
          </div>
        </div>

        {/* Card 2: Aguardando */}
        <div className="flex flex-col p-3 bg-white rounded-xl shadow-xs border border-[#e2e8f8] justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium text-[#565e74] truncate">
              Aguardando
            </span>
            <span className="material-symbols-outlined text-[15px] text-[#ff6a00] shrink-0">
              hourglass_top
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-auto">
            <span className="text-2xl font-black text-[#151c27] tabular-nums">
              {searchingCount}
            </span>
            <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-full bg-[#ffdbcc] text-[#7b2f00] text-[10px] font-bold">
              Fila
            </span>
          </div>
        </div>

        {/* Card 3: Concluídas hoje */}
        <div className="flex flex-col p-3 bg-white rounded-xl shadow-xs border border-[#e2e8f8] justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium text-[#565e74] truncate">
              Concluídas
            </span>
            <span
              className="material-symbols-outlined text-[15px] text-emerald-600 shrink-0"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              check_circle
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-auto">
            <span className="text-2xl font-black text-[#151c27] tabular-nums">
              {completedTodayCount}
            </span>
            <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
              Total
            </span>
          </div>
        </div>
      </div>

      {/* Hero Button: + SOLICITAR ENTREGA */}
      <div className="w-full">
        <button
          onClick={onRequestDelivery}
          className="w-full h-14 bg-[#ff6a00] hover:bg-[#e05d00] text-white font-black text-base tracking-wide rounded-xl shadow-md flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all duration-150"
          id="btn-solicitar"
        >
          <span className="material-symbols-outlined text-[26px]">two_wheeler</span>
          <span>+ SOLICITAR ENTREGA</span>
        </button>
      </div>

      {/* Entregas Ativas Section */}
      <div className="flex flex-col gap-2.5 w-full mt-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[#151c27]">
              Entregas ativas
            </h2>
            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-[#dae2fd] text-[#131b2e] text-xs font-bold tabular-nums">
              {activeDeliveries.length}
            </span>
          </div>

          <div className="flex items-center gap-1 text-xs">
            <button
              onClick={() =>
                setFilterType(
                  filterType === 'all'
                    ? 'searching'
                    : filterType === 'searching'
                    ? 'transit'
                    : 'all'
                )
              }
              className="text-[#ff6a00] font-semibold flex items-center gap-1 hover:underline py-1 px-2 rounded-lg"
            >
              <span>
                {filterType === 'all'
                  ? 'Filtrar'
                  : filterType === 'searching'
                  ? 'Fila'
                  : 'Trânsito'}
              </span>
              <span className="material-symbols-outlined text-[16px]">tune</span>
            </button>
          </div>
        </div>

        {/* Deliveries List */}
        {filteredActive.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-gray-200 p-8 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-full bg-[#ff6a00]/10 text-[#ff6a00] flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-[24px]">local_shipping</span>
            </div>
            <p className="text-sm font-semibold text-gray-800">
              Nenhuma entrega ativa no momento
            </p>
            <p className="text-xs text-[#565e74] max-w-xs mx-auto">
              Clique no botão laranja acima para solicitar um entregador!
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {filteredActive.map((delivery) => {
              const s = (delivery.status || '').toLowerCase().trim();
              const isSearching = ['pending', 'searching_driver', 'offered'].includes(s);
              const isInTransit = ['in_transit', 'picked_up', 'collected', 'delivering', 'in_progress', 'arrived_pickup'].includes(s);

              const getStatusText = () => {
                if (isSearching) return 'Procurando entregador...';
                if (['picked_up', 'collected'].includes(s)) return 'Pedido coletado - Em rota';
                if (['in_transit', 'delivering', 'in_progress'].includes(s)) return 'A caminho da entrega';
                if (s === 'arrived_pickup') return 'Chegou no estabelecimento';
                if (['accepted', 'to_pickup', 'assigned'].includes(s)) return 'A caminho da coleta';
                return 'Em andamento';
              };

              return (
                <div
                  key={delivery.id}
                  onClick={() => onSelectDelivery(delivery)}
                  className="flex flex-col p-4 bg-white rounded-xl shadow-xs border border-[#e2e8f8] gap-2.5 cursor-pointer hover:border-[#ff6a00]/40 transition-all active:scale-[0.99]"
                >
                  {/* Card Header: Order # + Client + Value */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-sm text-[#151c27]">
                        #{delivery.delivery_number || delivery.order_number}
                      </span>
                      <span className="text-gray-400">&bull;</span>
                      <span className="text-sm font-medium text-[#151c27] truncate">
                        {delivery.customer_name_snapshot || delivery.client_name}
                      </span>
                    </div>
                    <span className="font-bold text-sm text-[#151c27] shrink-0 tabular-nums">
                      {formatCurrency(delivery.delivery_fee)}
                    </span>
                  </div>

                  {/* Status Banner */}
                  <div
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg ${
                      isSearching
                        ? 'bg-amber-50/80 border border-amber-200/60'
                        : 'bg-[#f0f3ff]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isSearching ? (
                        <>
                          <span className="material-symbols-outlined text-[16px] text-[#ff6a00] animate-spin">
                            hourglass_top
                          </span>
                          <span className="text-xs font-bold text-amber-900 truncate">
                            Procurando entregador...
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="flex h-2.5 w-2.5 relative shrink-0">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0053db] opacity-75" />
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0053db]" />
                          </span>
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="text-xs font-bold text-[#0053db] truncate">
                              {getStatusText()}
                            </span>
                            {delivery.driver_name && (
                              <>
                                <span className="text-gray-400 text-xs">&bull;</span>
                                <span className="text-xs text-[#565e74] truncate">
                                  {delivery.driver_name}
                                </span>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        isSearching
                          ? 'bg-amber-100 text-amber-800'
                          : isInTransit
                          ? 'bg-[#e2e8f8] text-[#565e74]'
                          : 'bg-[#dbe1ff] text-[#002a78]'
                      }`}
                    >
                      {isSearching
                        ? 'Fila'
                        : delivery.driver_eta_minutes
                        ? `${delivery.driver_eta_minutes} min`
                        : isInTransit
                        ? 'Em trânsito'
                        : 'Aceita'}
                    </span>
                  </div>

                  {/* Confirmation Code Pill if available in state */}
                  {delivery.confirmation_code && (
                    <div className="flex items-center justify-between px-2.5 py-1 bg-[#fff6ed] border border-[#ff6a00]/30 rounded-lg text-xs">
                      <span className="text-[#b84a00] font-semibold text-[11px] flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">pin</span>
                        Código de confirmação:
                      </span>
                      <span className="font-mono font-black text-sm text-[#151c27] tracking-wider">
                        {delivery.confirmation_code}
                      </span>
                    </div>
                  )}

                  {/* Card Bottom: Address + Quick Action */}
                  <div className="flex items-center justify-between pt-0.5">
                    <div className="flex items-center gap-1.5 text-[#565e74] text-xs">
                      <span className="material-symbols-outlined text-[16px] shrink-0 text-[#ff6a00]">
                        {isInTransit ? 'pin_drop' : 'location_on'}
                      </span>
                      <span className="truncate max-w-[210px] sm:max-w-[260px]">
                        {delivery.delivery_address_snapshot || delivery.delivery_address}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {delivery.driver_phone && (
                        <a
                          href={`tel:${delivery.driver_phone}`}
                          onClick={(e) => e.stopPropagation()}
                          className="w-8 h-8 rounded-full bg-[#f0f3ff] hover:bg-[#e2e8f8] flex items-center justify-center text-[#0053db] shrink-0"
                          title="Ligar para o entregador"
                        >
                          <span className="material-symbols-outlined text-[16px]">phone</span>
                        </a>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectDelivery(delivery);
                        }}
                        className="w-8 h-8 rounded-full bg-[#f9f9ff] border border-gray-200 flex items-center justify-center text-gray-500 hover:text-[#151c27] shrink-0"
                        title="Ver detalhes da corrida"
                      >
                        <span className="material-symbols-outlined text-[16px]">near_me</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Fleet availability status card */}
      <div className="flex flex-col bg-[#f0f3ff] border border-[#dbe1ff]/60 p-4 rounded-xl gap-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[#ff6a00] text-[20px]">
              electric_moped
            </span>
            <span className="font-bold text-sm text-[#151c27]">
              Frota conectada na região
            </span>
          </div>
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
            onlineDriversCount > 0
              ? 'text-emerald-800 bg-emerald-100'
              : 'text-amber-800 bg-amber-100'
          }`}>
            {onlineDriversCount > 0 ? `${onlineDriversCount} Entregador(es) online` : 'Aguardando entregadores'}
          </span>
        </div>
        <p className="text-xs text-[#565e74]">
          {onlineDriversCount > 0
            ? 'Entregadores ativos na rede prontos para receber sua solicitação em tempo real.'
            : 'As solicitações ficam na fila do Supabase até um entregador ficar online no App do Entregador.'}
        </p>
      </div>

      {/* Help Center Button */}
      {onOpenHelp && (
        <div className="pt-1">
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
    </div>
  );
};
