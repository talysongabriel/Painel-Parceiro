import React, { useState } from 'react';
import { Delivery } from '../../types';
import { formatCurrency } from '../../lib/cep';

interface HistoryViewProps {
  deliveries: Delivery[];
  onSelectDelivery: (delivery: Delivery) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  deliveries,
  onSelectDelivery,
}) => {
  const [filter, setFilter] = useState<'all' | 'delivered' | 'active' | 'cancelled'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const filtered = deliveries.filter((d) => {
    // Tab filter
    if (filter === 'delivered' && d.status !== 'delivered') return false;
    if (filter === 'active' && ['delivered', 'cancelled'].includes(d.status)) return false;
    if (filter === 'cancelled' && d.status !== 'cancelled') return false;

    // Search filter
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const numStr = String(d.delivery_number || '');
      const matchOrder = numStr.includes(q) || (d.order_number || '').toLowerCase().includes(q);
      const matchClient = (d.customer_name_snapshot || d.client_name || '').toLowerCase().includes(q);
      const matchAddress = (d.delivery_address_snapshot || d.delivery_address || '').toLowerCase().includes(q);
      const matchDriver = (d.driver_name || '').toLowerCase().includes(q);
      return matchOrder || matchClient || matchAddress || matchDriver;
    }

    return true;
  });

  const getStatusBadge = (status: Delivery['status']) => {
    switch (status) {
      case 'delivered':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">check</span>
            Concluída
          </span>
        );
      case 'pending':
      case 'searching_driver':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">hourglass_top</span>
            Procurando
          </span>
        );
      case 'cancelled':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-100 text-red-800">
            Cancelada
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#dae2fd] text-[#0053db] flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0053db] animate-pulse" />
            Em Andamento
          </span>
        );
    }
  };

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
    } catch {
      return '';
    }
  };

  return (
    <div className="flex flex-col w-full px-4 pt-3 pb-24 max-w-lg mx-auto gap-4">
      {/* Title */}
      <div>
        <h1 className="text-xl font-black text-[#151c27]">
          Histórico de Entregas
        </h1>
        <p className="text-xs text-[#565e74]">
          Consultando tabela <code className="bg-gray-100 px-1 py-0.5 rounded font-mono">deliveries</code> no Supabase
        </p>
      </div>

      {/* Search Input */}
      <div className="relative">
        <span className="material-symbols-outlined absolute left-3 top-3 text-[20px] text-gray-400">
          search
        </span>
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Buscar por cliente, pedido ou endereço..."
          className="w-full h-11 pl-10 pr-3 rounded-xl border border-gray-200 bg-white text-xs focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm('')}
            className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'all', label: `Todas (${deliveries.length})` },
          { id: 'delivered', label: 'Concluídas' },
          { id: 'active', label: 'Em Andamento' },
          { id: 'cancelled', label: 'Canceladas' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id as any)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
              filter === tab.id
                ? 'bg-[#ff6a00] text-white shadow-xs'
                : 'bg-white border border-[#e2e8f8] text-[#565e74] hover:bg-gray-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* History Items */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-xs text-gray-500">
          Nenhuma entrega encontrada no Supabase para o filtro selecionado.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              onClick={() => onSelectDelivery(item)}
              className="bg-white rounded-xl border border-[#e2e8f8] p-4 shadow-xs hover:border-[#ff6a00]/40 transition-all cursor-pointer space-y-2.5 active:scale-[0.99]"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-[#151c27]">
                    #{item.delivery_number || item.order_number}
                  </span>
                  <span className="text-gray-300">&bull;</span>
                  <span className="text-xs text-gray-500">
                    {formatDate(item.created_at)}
                  </span>
                </div>
                {getStatusBadge(item.status)}
              </div>

              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-semibold text-sm text-[#151c27]">
                    {item.customer_name_snapshot || item.client_name}
                  </h4>
                  <p className="text-xs text-[#565e74] truncate max-w-[220px]">
                    {item.delivery_address_snapshot || item.delivery_address}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-gray-400 block">Valor</span>
                  <span className="font-bold text-sm text-[#151c27] tabular-nums">
                    {formatCurrency(item.delivery_fee)}
                  </span>
                </div>
              </div>

              {item.driver_name && (
                <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-gray-400">
                      two_wheeler
                    </span>
                    <span>Entregador: <strong className="text-gray-700">{item.driver_name}</strong></span>
                  </div>
                  <span className="text-[#ff6a00] font-semibold text-[11px]">
                    Acompanhar &rarr;
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
