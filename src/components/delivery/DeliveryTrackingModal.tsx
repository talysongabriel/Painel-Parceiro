import React, { useState } from 'react';
import { Delivery } from '../../types';
import { formatCurrency } from '../../lib/cep';
import { supabaseService } from '../../lib/supabase';

interface DeliveryTrackingModalProps {
  delivery: Delivery | null;
  isOpen: boolean;
  onClose: () => void;
  onDeliveryUpdated?: (updated: Delivery) => void;
}

export const DeliveryTrackingModal: React.FC<DeliveryTrackingModalProps> = ({
  delivery,
  isOpen,
  onClose,
  onDeliveryUpdated,
}) => {
  const [cancelling, setCancelling] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const [completing, setCompleting] = useState(false);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [generatingCode, setGeneratingCode] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);

  if (!isOpen || !delivery) return null;

  const handleForceComplete = async () => {
    setCompleting(true);
    setCompleteError(null);
    try {
      const res = await supabaseService.completeDelivery(delivery.id);
      if (res.success) {
        if (onDeliveryUpdated) {
          onDeliveryUpdated({ ...delivery, status: 'delivered' });
        }
        setShowCompleteConfirm(false);
      } else {
        setCompleteError(res.error || 'Erro ao finalizar entrega.');
      }
    } catch (err: any) {
      setCompleteError(err.message || 'Erro ao finalizar entrega.');
    } finally {
      setCompleting(false);
    }
  };

  const handleCancelDelivery = async () => {
    const curStatus = (delivery.status || '').toLowerCase().trim();
    const alreadyCollected = ['picked_up', 'collected', 'in_transit', 'delivering', 'in_progress'].includes(curStatus) || !!delivery.picked_up_at;
    if (alreadyCollected) {
      setCancelError('O pedido já foi coletado pelo entregador e não pode mais ser cancelado.');
      return;
    }

    setCancelling(true);
    setCancelError(null);
    try {
      const res = await supabaseService.cancelDelivery(delivery.id);
      if (res.success) {
        if (onDeliveryUpdated) {
          onDeliveryUpdated({ ...delivery, status: 'cancelled' });
        }
        setShowCancelConfirm(false);
        onClose();
      } else {
        setCancelError(res.error || 'Não foi possível cancelar a solicitação.');
      }
    } catch (err: any) {
      setCancelError(err.message || 'Erro ao cancelar a solicitação.');
    } finally {
      setCancelling(false);
    }
  };

  const handleCopyCode = () => {
    if (!delivery.confirmation_code) return;
    navigator.clipboard.writeText(delivery.confirmation_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExplicitGenerateCode = async () => {
    if (delivery.confirmation_code) {
      if (!window.confirm('Atenção: Gerar um novo código de confirmação invalidará o código anterior. Deseja continuar?')) {
        return;
      }
    }
    setGeneratingCode(true);
    setCodeError(null);
    const res = await supabaseService.generateConfirmationCode(delivery.id);
    if (res.error) {
      setCodeError(res.error);
    } else if (res.code && onDeliveryUpdated) {
      onDeliveryUpdated({ ...delivery, confirmation_code: res.code });
    }
    setGeneratingCode(false);
  };

  const st = (delivery.status || '').toLowerCase().trim();
  const isSearching = ['pending', 'searching_driver', 'offered'].includes(st);
  const isDelivered = ['delivered', 'completed'].includes(st);
  const isCancelled = ['cancelled', 'canceled'].includes(st);
  const isAcceptedOrActive = !isSearching && !isDelivered && !isCancelled;
  const isActiveOrPending = !isDelivered && !isCancelled;

  // Delimitação da etapa de coleta:
  // Se o entregador já coletou a ordem (picked_up, collected, in_transit, etc.),
  // o parceiro não consegue mais realizar o cancelamento.
  const isCollected = ['picked_up', 'collected', 'in_transit', 'delivering', 'in_progress'].includes(st) || !!delivery.picked_up_at;
  const canCancel = !isCollected && !isDelivered && !isCancelled;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Modal Top Bar */}
        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-[#f9f9ff]">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#151c27] text-base">
              Pedido #{delivery.delivery_number || delivery.order_number}
            </span>
            <span className="text-xs text-gray-400">&bull;</span>
            <span className="text-xs font-semibold text-[#ff6a00] tabular-nums">
              {formatCurrency(delivery.delivery_fee)}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 active:scale-95"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* PROMINENT CONFIRMATION CODE SECTION (Visible while active/pending) */}
          {isActiveOrPending && (
            <div className="bg-gradient-to-br from-[#fff6ed] to-[#fff1e5] border-2 border-[#ff6a00]/30 rounded-2xl p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#b84a00] uppercase tracking-wider">
                  <span className="material-symbols-outlined text-[18px]">verified_user</span>
                  <span>Código de confirmação</span>
                </div>
                <span className="text-[10px] font-semibold text-[#b84a00] bg-[#ff6a00]/15 px-2 py-0.5 rounded-full">
                  4 dígitos
                </span>
              </div>

              {delivery.confirmation_code ? (
                <div className="flex items-center justify-between pt-1">
                  <div className="font-mono text-3xl sm:text-4xl font-black text-[#151c27] tracking-[0.25em] pl-1">
                    {delivery.confirmation_code}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="h-10 px-3.5 bg-white border border-[#ff6a00]/40 hover:bg-[#ff6a00] hover:text-white text-[#ff6a00] font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 active:scale-95 transition-all"
                    title="Copiar código para a área de transferência"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      {copied ? 'check' : 'content_copy'}
                    </span>
                    <span>{copied ? 'Copiado!' : 'Copiar'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2 pt-1">
                  <p className="text-xs text-[#565e74]">
                    O código foi gerado na solicitação da entrega.
                  </p>
                  <button
                    type="button"
                    onClick={handleExplicitGenerateCode}
                    disabled={generatingCode}
                    className="w-full h-10 bg-white border border-[#ff6a00] text-[#ff6a00] hover:bg-[#ff6a00] hover:text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 shadow-xs"
                  >
                    {generatingCode ? (
                      <span className="w-4 h-4 border-2 border-[#ff6a00] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[16px]">refresh</span>
                        <span>Gerar Novo Código de 4 Dígitos</span>
                      </>
                    )}
                  </button>
                  {codeError && (
                    <p className="text-[11px] text-red-600">{codeError}</p>
                  )}
                </div>
              )}

              <p className="text-xs text-[#7b2f00] font-medium pt-1">
                Informe este código ao entregador para confirmar a entrega.
              </p>
            </div>
          )}

          {/* 1. STATE: SEARCHING DRIVER */}
          {isSearching && (
            <div className="text-center py-4 space-y-3">
              {/* Radar pulse animation */}
              <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                <span className="absolute w-24 h-24 rounded-full bg-[#ff6a00]/15 animate-ping" />
                <span className="absolute w-16 h-16 rounded-full bg-[#ff6a00]/25 animate-pulse" />
                <div className="relative w-12 h-12 rounded-full bg-[#ff6a00] text-white flex items-center justify-center shadow-lg">
                  <span className="material-symbols-outlined text-[24px] animate-bounce">
                    two_wheeler
                  </span>
                </div>
              </div>

              <div>
                <h2 className="text-lg font-bold text-[#151c27]">
                  Procurando entregador...
                </h2>
                <p className="text-xs text-[#565e74] mt-0.5 max-w-xs mx-auto">
                  A corrida está salva no Supabase. Notificando os entregadores com o App do Entregador Logo Ali aberto.
                </p>
              </div>

              {/* Status pill */}
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <span>Aguardando aceite de entregador no app</span>
              </div>

              <div className="pt-2">
                {cancelError && (
                  <p className="text-xs text-red-600 font-medium mb-2">
                    {cancelError}
                  </p>
                )}

                {!showCancelConfirm ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCancelError(null);
                      setShowCancelConfirm(true);
                    }}
                    disabled={cancelling}
                    className="text-xs text-red-600 hover:text-red-700 font-semibold hover:underline cursor-pointer flex items-center justify-center gap-1 mx-auto"
                  >
                    <span className="material-symbols-outlined text-[16px]">cancel</span>
                    <span>Cancelar solicitação</span>
                  </button>
                ) : (
                  <div className="bg-red-50 border border-red-200 rounded-xl p-3 space-y-2 max-w-xs mx-auto text-left">
                    <p className="text-xs font-semibold text-red-900">
                      Deseja realmente cancelar esta solicitação de entrega?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCancelDelivery}
                        disabled={cancelling}
                        className="flex-1 h-8 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1"
                      >
                        {cancelling ? (
                          <>
                            <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Cancelando...</span>
                          </>
                        ) : (
                          'Sim, cancelar'
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCancelConfirm(false)}
                        disabled={cancelling}
                        className="px-3 h-8 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                      >
                        Voltar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. STATE: DRIVER FOUND & IN TRANSIT */}
          {isAcceptedOrActive && (
            <div className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-emerald-600 text-[20px]">
                    check_circle
                  </span>
                  <div>
                    <h3 className="font-bold text-emerald-950 text-sm">
                      Entregador encontrado!
                    </h3>
                    <p className="text-[11px] text-emerald-800">
                      {['accepted', 'to_pickup', 'assigned'].includes(st)
                        ? 'A caminho do seu estabelecimento para coleta'
                        : st === 'arrived_pickup'
                        ? 'Chegou no seu estabelecimento'
                        : ['picked_up', 'collected'].includes(st)
                        ? 'Pedido coletado - Em rota para o cliente'
                        : 'Pedido em rota de entrega para o cliente'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Driver Card */}
              <div className="bg-[#f9f9ff] border border-[#e2e8f8] rounded-xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src={
                      delivery.driver_avatar ||
                      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'
                    }
                    alt={delivery.driver_name || 'Entregador'}
                    className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-xs"
                  />
                  <div>
                    <h4 className="font-bold text-sm text-[#151c27]">
                      {delivery.driver_name || 'Entregador Logo Ali'}
                    </h4>
                    <p className="text-xs text-[#565e74]">
                      {delivery.driver_vehicle || 'Moto'} {delivery.driver_plate ? `• Placa ${delivery.driver_plate}` : ''}
                    </p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span className="text-[11px] text-amber-500 font-bold">★ 5.0</span>
                      <span className="text-[11px] text-gray-400">&bull; Entregador Oficial Logo Ali</span>
                    </div>
                  </div>
                </div>

                {delivery.driver_phone && (
                  <a
                    href={`tel:${delivery.driver_phone}`}
                    className="w-10 h-10 rounded-full bg-[#0053db] text-white flex items-center justify-center hover:bg-[#003ea8] shadow-xs shrink-0"
                    title="Ligar para o entregador"
                  >
                    <span className="material-symbols-outlined text-[18px]">phone</span>
                  </a>
                )}
              </div>

              {/* Timeline Status Stepper */}
              <div className="bg-white border border-gray-100 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Progresso da Corrida em Tempo Real
                </h4>
                <div className="space-y-3">
                  {/* Step 1: Pedido Criado */}
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs font-bold shrink-0">
                      ✓
                    </span>
                    <div className="text-xs">
                      <p className="font-semibold text-gray-800">Corrida Solicitada</p>
                      <p className="text-gray-400 text-[10px]">Registrada no Supabase</p>
                    </div>
                  </div>

                  {/* Step 2: A caminho da coleta */}
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        ['accepted', 'to_pickup', 'arrived_pickup', 'assigned'].includes(st)
                          ? 'bg-[#ff6a00] text-white animate-pulse'
                          : 'bg-emerald-500 text-white'
                      }`}
                    >
                      {['accepted', 'to_pickup', 'arrived_pickup', 'assigned'].includes(st) ? '2' : '✓'}
                    </span>
                    <div className="text-xs">
                      <p className="font-semibold text-gray-800">
                        {st === 'arrived_pickup' ? 'Chegou na Loja' : 'A caminho da coleta'}
                      </p>
                      <p className="text-gray-400 text-[10px]">
                        {st === 'arrived_pickup' ? 'Entregador no estabelecimento aguardando pacote' : 'Entregador em deslocamento para seu estabelecimento'}
                      </p>
                    </div>
                  </div>

                  {/* Step 3: Em trânsito */}
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        ['in_transit', 'picked_up', 'collected', 'delivering', 'in_progress'].includes(st)
                          ? 'bg-[#0053db] text-white animate-pulse'
                          : isDelivered
                          ? 'bg-emerald-500 text-white'
                          : 'bg-gray-200 text-gray-500'
                      }`}
                    >
                      {isDelivered ? '✓' : '3'}
                    </span>
                    <div className="text-xs">
                      <p className="font-semibold text-gray-800">
                        {['picked_up', 'collected'].includes(st) ? 'Coletado - Em trânsito para o cliente' : 'Em trânsito para o cliente'}
                      </p>
                      <p className="text-gray-400 text-[10px]">
                        Destino: {delivery.delivery_address_snapshot || delivery.delivery_address}
                      </p>
                    </div>
                  </div>

                  {/* Step 4: Concluído */}
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        delivery.status === 'delivered'
                          ? 'bg-emerald-500 text-white'
                          : 'bg-gray-200 text-gray-500'
                      }`}
                    >
                      4
                    </span>
                    <div className="text-xs">
                      <p className="font-semibold text-gray-800">Entrega Concluída com Código</p>
                      <p className="text-gray-400 text-[10px]">Validada pelo entregador via código de 4 dígitos</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Force Complete / Cancel actions if delivery gets stuck */}
              <div className="pt-1 flex flex-col items-center gap-2">
                {completeError && (
                  <p className="text-xs text-red-600 font-medium">{completeError}</p>
                )}
                {cancelError && (
                  <p className="text-xs text-red-600 font-medium">{cancelError}</p>
                )}

                {!showCompleteConfirm && !showCancelConfirm && (
                  <div className="flex items-center justify-between w-full pt-1 px-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setShowCompleteConfirm(true)}
                      disabled={completing || cancelling}
                      className="px-3.5 py-2 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
                    >
                      <span className="material-symbols-outlined text-[16px]">check_circle</span>
                      <span>Forçar Finalização</span>
                    </button>
                    {canCancel ? (
                      <button
                        type="button"
                        onClick={() => setShowCancelConfirm(true)}
                        disabled={completing || cancelling}
                        className="px-2 py-1 text-red-500 hover:text-red-700 font-medium hover:underline cursor-pointer"
                      >
                        Cancelar entrega
                      </button>
                    ) : (
                      <span className="text-[11px] text-gray-400 font-medium italic">
                        Pedido coletado (cancelamento bloqueado)
                      </span>
                    )}
                  </div>
                )}

                {showCompleteConfirm && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-2 w-full text-left animate-in fade-in">
                    <p className="text-xs font-semibold text-emerald-950">
                      Deseja forçar a finalização desta entrega como concluída?
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      Isto marcará a corrida #{delivery.delivery_number} como entregue e liberará a fila de entregas.
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleForceComplete}
                        disabled={completing}
                        className="flex-1 h-9 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        {completing ? (
                          <>
                            <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Finalizando...</span>
                          </>
                        ) : (
                          'Sim, finalizar entrega'
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCompleteConfirm(false)}
                        disabled={completing}
                        className="px-3.5 h-9 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                      >
                        Voltar
                      </button>
                    </div>
                  </div>
                )}

                {showCancelConfirm && (
                  <div className="bg-red-50 border border-red-200 rounded-xl p-3 space-y-2 w-full text-left animate-in fade-in">
                    <p className="text-xs font-semibold text-red-900">
                      Deseja realmente cancelar esta corrida?
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleCancelDelivery}
                        disabled={cancelling}
                        className="flex-1 h-9 bg-red-600 hover:bg-red-700 active:scale-95 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        {cancelling ? (
                          <>
                            <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Cancelando...</span>
                          </>
                        ) : (
                          'Sim, cancelar'
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCancelConfirm(false)}
                        disabled={cancelling}
                        className="px-3.5 h-9 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                      >
                        Voltar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. STATE: DELIVERED */}
          {isDelivered && (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
                <span className="material-symbols-outlined text-[36px]">check_circle</span>
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900">
                  Entrega Concluída!
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  O pedido #{delivery.delivery_number} foi entregue e confirmado com sucesso pelo entregador!
                </p>
              </div>

              <div className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-3.5 text-xs text-gray-700 space-y-1.5 text-left">
                <div className="flex justify-between">
                  <span className="text-gray-500">Status:</span>
                  <span className="text-emerald-800 font-bold flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px]">verified</span>
                    Código validado com sucesso
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Entregador:</span>
                  <strong className="text-gray-900">{delivery.driver_name || 'Entregador Logo Ali'}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Valor da Corrida:</span>
                  <strong className="text-emerald-700 font-bold">{formatCurrency(delivery.delivery_fee)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Destino:</span>
                  <span className="text-right truncate max-w-[180px]">{delivery.delivery_address_snapshot}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full h-11 bg-[#ff6a00] text-white font-semibold text-sm rounded-xl hover:bg-[#e05d00] transition-colors shadow-sm"
              >
                Fechar Detalhes
              </button>
            </div>
          )}

          {/* 4. STATE: CANCELLED */}
          {isCancelled && (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-[36px]">cancel</span>
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900">
                  Corrida Cancelada
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  Esta solicitação de entregador foi cancelada no banco de dados.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full h-11 bg-gray-900 text-white font-semibold text-sm rounded-xl hover:bg-gray-800 transition-colors"
              >
                Voltar ao Início
              </button>
            </div>
          )}

          {/* Order Details Accordion */}
          <div className="border-t border-gray-100 pt-3 space-y-2 text-xs text-gray-600">
            <div className="flex justify-between">
              <span className="text-gray-400">Cliente:</span>
              <span className="font-medium text-gray-800">
                {delivery.customer_name_snapshot || delivery.client_name} ({delivery.customer_phone_snapshot || delivery.client_phone})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Destino:</span>
              <span className="font-medium text-gray-800 text-right truncate max-w-[200px]">
                {delivery.delivery_address_snapshot || delivery.delivery_address}
              </span>
            </div>
            {delivery.notes && (
              <div className="flex justify-between">
                <span className="text-gray-400">Obs:</span>
                <span className="font-medium text-gray-800 text-right">{delivery.notes}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
