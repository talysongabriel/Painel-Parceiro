import React from 'react';
import { Delivery } from '../../types';
import { formatCurrency } from '../../lib/cep';

interface ActiveDeliveriesViewProps {
  deliveries: Delivery[];
  onRequestDelivery: () => void;
  onSelectDelivery: (delivery: Delivery) => void;
}

export const ActiveDeliveriesView: React.FC<ActiveDeliveriesViewProps> = ({
  deliveries,
  onRequestDelivery,
  onSelectDelivery,
}) => {
  // All active deliveries that are not completed or cancelled
  const activeList = deliveries.filter((d) => {
    const s = (d.status || '').toLowerCase().trim();
    return s !== '' && !['delivered', 'completed', 'cancelled', 'canceled'].includes(s);
  });

  return (
    <div className="flex flex-col w-full px-4 pt-3 pb-24 max-w-lg mx-auto gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-[#151c27]">
            Entregas em Andamento
          </h1>
          <p className="text-xs text-[#565e74]">
            Monitoramento em tempo real
          </p>
        </div>
        <button
          onClick={onRequestDelivery}
          className="h-10 px-3.5 bg-[#ff6a00] hover:bg-[#e05d00] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>Nova Entrega</span>
        </button>
      </div>

      {activeList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-8 text-center space-y-3 mt-4">
          <div className="w-16 h-16 rounded-full bg-[#f0f3ff] text-[#0053db] flex items-center justify-center mx-auto">
            <span className="material-symbols-outlined text-[32px]">two_wheeler</span>
          </div>
          <h3 className="font-bold text-base text-gray-800">
            Nenhuma corrida ativa no momento
          </h3>
          <p className="text-xs text-gray-500 max-w-xs mx-auto">
            Todas as corridas foram concluídas ou você ainda não solicitou uma entrega hoje.
          </p>
          <button
            onClick={onRequestDelivery}
            className="mt-2 h-11 px-5 bg-[#ff6a00] text-white font-bold text-xs rounded-xl hover:bg-[#e05d00] transition-colors shadow-sm"
          >
            + Solicitar Entregador Agora
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {activeList.map((delivery) => {
            const s = (delivery.status || '').toLowerCase().trim();
            const isSearching = ['pending', 'searching_driver', 'offered'].includes(s);
            const isInTransit = ['in_transit', 'picked_up', 'collected', 'delivering', 'in_progress', 'arrived_pickup'].includes(s);

            const getStatusLabel = () => {
              if (isSearching) return 'Procurando entregador...';
              if (['picked_up', 'collected'].includes(s)) return 'Pedido coletado - Em rota';
              if (['in_transit', 'delivering', 'in_progress'].includes(s)) return 'Em trânsito para o cliente';
              if (s === 'arrived_pickup') return 'Chegou no estabelecimento';
              if (['accepted', 'to_pickup', 'assigned'].includes(s)) return 'A caminho da coleta';
              return 'Em andamento';
            };

            return (
              <div
                key={delivery.id}
                onClick={() => onSelectDelivery(delivery)}
                className="bg-white rounded-xl border border-[#e2e8f8] p-4 space-y-3 shadow-xs hover:border-[#ff6a00]/50 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-base text-[#151c27]">
                      #{delivery.delivery_number || delivery.order_number}
                    </span>
                    <span className="text-gray-300">&bull;</span>
                    <span className="text-sm font-semibold text-gray-700">
                      {delivery.customer_name_snapshot || delivery.client_name}
                    </span>
                  </div>
                  <span className="font-bold text-sm text-[#151c27] tabular-nums">
                    {formatCurrency(delivery.delivery_fee)}
                  </span>
                </div>

                {/* Status Indicator */}
                <div
                  className={`p-2.5 rounded-lg flex items-center justify-between ${
                    isSearching ? 'bg-amber-50 border border-amber-200 text-amber-900' : 'bg-[#f0f3ff]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {isSearching ? (
                      <span className="material-symbols-outlined text-[18px] text-[#ff6a00] animate-spin">
                        hourglass_top
                      </span>
                    ) : (
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0053db] opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0053db]" />
                      </span>
                    )}
                    <span className="text-xs font-bold">
                      {getStatusLabel()}
                    </span>
                  </div>

                  <span className="text-[11px] font-bold text-gray-600">
                    {delivery.driver_name ? `Entregador: ${delivery.driver_name}` : isSearching ? 'Aguardando' : 'Em andamento'}
                  </span>
                </div>

                {/* Confirmation Code Pill if available in state */}
                {delivery.confirmation_code && (
                  <div className="flex items-center justify-between px-2.5 py-1.5 bg-[#fff6ed] border border-[#ff6a00]/30 rounded-lg text-xs">
                    <span className="text-[#b84a00] font-semibold text-[11px] flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">pin</span>
                      Código de confirmação:
                    </span>
                    <span className="font-mono font-black text-sm text-[#151c27] tracking-wider">
                      {delivery.confirmation_code}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-gray-500 pt-1">
                  <div className="flex items-center gap-1 truncate max-w-[240px]">
                    <span className="material-symbols-outlined text-[16px] text-[#ff6a00]">
                      location_on
                    </span>
                    <span className="truncate">{delivery.delivery_address_snapshot || delivery.delivery_address}</span>
                  </div>
                  <span className="text-[#ff6a00] font-bold flex items-center gap-0.5">
                    Acompanhar &rarr;
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
