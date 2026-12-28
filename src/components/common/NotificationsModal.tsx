import React from 'react';
import { Delivery } from '../../types';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  deliveries: Delivery[];
  onSelectDelivery: (delivery: Delivery) => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  deliveries,
  onSelectDelivery,
}) => {
  if (!isOpen) return null;

  // Build notifications from active and recently completed deliveries
  const notifications = deliveries.slice(0, 6).map((d) => {
    let title = '';
    let message = '';
    let icon = 'notifications';
    let iconBg = 'bg-[#f0f3ff] text-[#0053db]';

    if (d.status === 'searching_driver') {
      title = `Buscando entregador para pedido ${d.order_number}`;
      message = `Destino: ${d.client_name} - ${d.delivery_address}`;
      icon = 'hourglass_top';
      iconBg = 'bg-amber-100 text-amber-700';
    } else if (d.status === 'to_pickup') {
      title = `${d.driver_name || 'Entregador'} aceitou o pedido ${d.order_number}`;
      message = `A caminho para retirar em sua loja em ~${d.driver_eta_minutes || 3} min.`;
      icon = 'two_wheeler';
      iconBg = 'bg-[#dbe1ff] text-[#0053db]';
    } else if (d.status === 'in_transit') {
      title = `Pedido ${d.order_number} saiu para entrega`;
      message = `Entregador a caminho de ${d.client_name}.`;
      icon = 'local_shipping';
      iconBg = 'bg-blue-100 text-blue-700';
    } else if (d.status === 'delivered') {
      title = `Pedido ${d.order_number} entregue com sucesso!`;
      message = `Entrega finalizada com sucesso ao cliente.`;
      icon = 'check_circle';
      iconBg = 'bg-emerald-100 text-emerald-700';
    } else {
      title = `Atualização no pedido ${d.order_number}`;
      message = `Status: ${d.status}`;
    }

    return {
      id: d.id,
      delivery: d,
      title,
      message,
      icon,
      iconBg,
      time: d.updated_at || d.created_at,
    };
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-xl flex flex-col max-h-[85vh] overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-[#f9f9ff]">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-[#ff6a00]">
              notifications
            </span>
            <h3 className="font-bold text-sm text-[#151c27]">
              Notificações de Corridas
            </h3>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="p-4 overflow-y-auto divide-y divide-gray-100">
          {notifications.length === 0 ? (
            <p className="text-xs text-gray-500 text-center py-6">
              Nenhuma notificação recente.
            </p>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => {
                  onSelectDelivery(notif.delivery);
                  onClose();
                }}
                className="py-3 flex items-start gap-3 cursor-pointer hover:bg-gray-50 -mx-2 px-2 rounded-xl transition-colors"
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${notif.iconBg}`}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {notif.icon}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs font-bold text-[#151c27]">
                    {notif.title}
                  </h4>
                  <p className="text-[11px] text-[#565e74] truncate mt-0.5">
                    {notif.message}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
