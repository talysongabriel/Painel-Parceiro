import React, { useState, useEffect } from 'react';
import { PartnerProfile, Delivery } from '../../types';
import { fetchAddressByCep, formatCep, formatPhone, formatCurrency } from '../../lib/cep';
import { supabaseService } from '../../lib/supabase';
import { calculateRouteDistance, calculateDeliveryPrice } from '../../lib/maps';

interface RequestDeliveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  partnerProfile: PartnerProfile;
  onDeliveryCreated: (delivery: Delivery) => void;
  onOpenSqlModal: () => void;
}

export const RequestDeliveryModal: React.FC<RequestDeliveryModalProps> = ({
  isOpen,
  onClose,
  partnerProfile,
  onDeliveryCreated,
  onOpenSqlModal,
}) => {
  const [currentStep, setCurrentStep] = useState<'form' | 'summary'>('form');
  const [loading, setLoading] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showSqlHelp, setShowSqlHelp] = useState(false);

  // 1. Cliente
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');

  // 2. Endereço de entrega
  const [dropoffCep, setDropoffCep] = useState('');
  const [dropoffStreet, setDropoffStreet] = useState('');
  const [dropoffNumber, setDropoffNumber] = useState('');
  const [dropoffComplement, setDropoffComplement] = useState('');
  const [dropoffNeighborhood, setDropoffNeighborhood] = useState('');
  const [dropoffCity, setDropoffCity] = useState(partnerProfile.city || 'Patos de Minas');
  const [dropoffReference, setDropoffReference] = useState('');

  // 3. Informações da entrega
  const [itemsCount, setItemsCount] = useState(1);
  const [notes, setNotes] = useState('');

  // Calculated Fee & Route from Google Maps and Supabase platform_settings
  const [fee, setFee] = useState(11.0);
  const [distanceKm, setDistanceKm] = useState(3.0);
  const [durationMinutes, setDurationMinutes] = useState(10);
  const [routeLoading, setRouteLoading] = useState(false);
  const [pricingSettings, setPricingSettings] = useState({ baseDeliveryFee: 5.0, pricePerKm: 2.0 });

  useEffect(() => {
    if (isOpen) {
      setCurrentStep('form');
      setErrorMsg('');
      setShowSqlHelp(false);
      // Fetch dynamic pricing settings from Supabase
      supabaseService.getPricingSettings().then((settings) => {
        setPricingSettings(settings);
      });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Auto lookup client CEP
  const handleCepChange = async (val: string) => {
    const formatted = formatCep(val);
    setDropoffCep(formatted);

    const clean = formatted.replace(/\D/g, '');
    if (clean.length === 8) {
      setCepLoading(true);
      const res = await fetchAddressByCep(clean);
      setCepLoading(false);
      if (res) {
        if (res.street) setDropoffStreet(res.street);
        if (res.neighborhood) setDropoffNeighborhood(res.neighborhood);
        if (res.city) setDropoffCity(res.city);
      }
    }
  };

  const handleGoToSummary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !clientPhone.trim()) {
      setErrorMsg('Informe o nome e telefone do cliente.');
      return;
    }
    if (!dropoffCep.trim() || !dropoffStreet.trim() || !dropoffNumber.trim() || !dropoffNeighborhood.trim() || !dropoffCity.trim()) {
      setErrorMsg('Preencha o endereço completo de entrega.');
      return;
    }
    setErrorMsg('');
    setRouteLoading(true);

    const pickupAddress = `${partnerProfile.street || 'Major Gote'}, ${partnerProfile.number || '1000'}, ${partnerProfile.neighborhood || 'Centro'}, ${partnerProfile.city || 'Patos de Minas'}, MG, Brasil`;
    const deliveryAddress = `${dropoffStreet}, ${dropoffNumber}, ${dropoffNeighborhood}, ${dropoffCity}, MG, Brasil`;

    try {
      const routeRes = await calculateRouteDistance(pickupAddress, deliveryAddress);
      setDistanceKm(routeRes.distanceKm);
      setDurationMinutes(routeRes.durationMinutes);

      const calculatedFee = calculateDeliveryPrice(
        routeRes.distanceKm,
        pricingSettings.baseDeliveryFee,
        pricingSettings.pricePerKm
      );
      setFee(calculatedFee);
      setCurrentStep('summary');
    } catch {
      // Safe fallback
      const fallbackFee = calculateDeliveryPrice(
        3.0,
        pricingSettings.baseDeliveryFee,
        pricingSettings.pricePerKm
      );
      setFee(fallbackFee);
      setCurrentStep('summary');
    } finally {
      setRouteLoading(false);
    }
  };

  const handleConfirmRequest = async () => {
    setLoading(true);
    setErrorMsg('');
    setShowSqlHelp(false);

    const pickupAddress = `${partnerProfile.street || 'Major Gote'}, ${partnerProfile.number || '1000'}${
      partnerProfile.complement ? ' - ' + partnerProfile.complement : ''
    } - ${partnerProfile.neighborhood || 'Centro'}, ${partnerProfile.city || 'Patos de Minas'}`;

    const deliveryAddress = `${dropoffStreet}, ${dropoffNumber}${
      dropoffComplement ? ' - ' + dropoffComplement : ''
    } - ${dropoffNeighborhood}, ${dropoffCity}${
      dropoffReference ? ' (Ref: ' + dropoffReference + ')' : ''
    }`;

    try {
      const res = await supabaseService.createDelivery({
        partner_id: partnerProfile.id,
        customer_name_snapshot: clientName.trim(),
        customer_phone_snapshot: clientPhone.replace(/\D/g, ''),
        pickup_address_snapshot: pickupAddress,
        delivery_address_snapshot: deliveryAddress,
        package_size: itemsCount > 2 ? 'large' : itemsCount > 1 ? 'medium' : 'small',
        notes: notes.trim() || undefined,
        delivery_fee: fee,
        distance_km: distanceKm,
      });

      if (res.error) {
        setErrorMsg(res.error);
        if (res.error.includes('partners') || res.error.includes('violates foreign key') || res.error.includes('policy')) {
          setShowSqlHelp(true);
        }
        setLoading(false);
        return;
      }

      if (res.delivery) {
        onDeliveryCreated(res.delivery);
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao processar solicitação no Supabase.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-[#f9f9ff]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ff6a00] text-white flex items-center justify-center shadow-xs">
              <span className="material-symbols-outlined text-[22px]">two_wheeler</span>
            </div>
            <div>
              <h3 className="font-bold text-[#151c27] text-base leading-tight">
                {currentStep === 'form' ? 'Solicitar Entregador' : 'Confirmar Solicitação'}
              </h3>
              <p className="text-xs text-[#565e74]">
                {currentStep === 'form' ? 'Preencha os dados do cliente e entrega' : 'Disparo em tempo real para entregadores online'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 active:scale-95"
          >
            <span className="material-symbols-outlined text-[22px]">close</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl space-y-2">
              <div className="flex items-start gap-2">
                <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">error</span>
                <span className="flex-1">{errorMsg}</span>
              </div>
              {showSqlHelp && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenSqlModal();
                      onClose();
                    }}
                    className="w-full py-1.5 px-3 bg-[#0053db] text-white rounded-lg text-xs font-semibold hover:bg-[#003ea8] flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <span className="material-symbols-outlined text-[16px]">code</span>
                    <span>Copiar Script SQL para o Supabase Dashboard</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {currentStep === 'form' ? (
            <form id="delivery-form" onSubmit={handleGoToSummary} className="space-y-5">
              {/* 1. Cliente */}
              <div className="bg-[#f9f9ff] p-3.5 rounded-xl border border-[#e2e8f8]">
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#ff6a00] text-white text-[11px] font-bold flex items-center justify-center">
                    1
                  </span>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#151c27]">
                    Dados do Cliente
                  </h4>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Nome do Cliente *
                    </label>
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Ex: Mariana Silva"
                      className="w-full h-11 px-3 rounded-lg border border-gray-200 bg-white text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Telefone / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      required
                      value={clientPhone}
                      onChange={(e) => setClientPhone(formatPhone(e.target.value))}
                      placeholder="(34) 99123-4567"
                      maxLength={15}
                      className="w-full h-11 px-3 rounded-lg border border-gray-200 bg-white text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Endereço de entrega */}
              <div className="bg-[#f9f9ff] p-3.5 rounded-xl border border-[#e2e8f8]">
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#ff6a00] text-white text-[11px] font-bold flex items-center justify-center">
                    2
                  </span>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#151c27]">
                    Endereço de Entrega
                  </h4>
                </div>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        CEP do Cliente *
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          required
                          value={dropoffCep}
                          onChange={(e) => handleCepChange(e.target.value)}
                          placeholder="00000-000"
                          maxLength={9}
                          className="w-full h-11 px-3 rounded-lg border border-gray-200 bg-white text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
                        />
                        {cepLoading && (
                          <span className="absolute right-3 top-3 w-4 h-4 border-2 border-[#ff6a00] border-t-transparent rounded-full animate-spin" />
                        )}
                      </div>
                    </div>
                    <div className="col-span-1 flex items-end">
                      <span className="text-[10px] text-gray-400 pb-2">
                        Busca automática
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Rua / Avenida *
                      </label>
                      <input
                        type="text"
                        required
                        value={dropoffStreet}
                        onChange={(e) => setDropoffStreet(e.target.value)}
                        placeholder="Major Gote"
                        className="w-full h-11 px-3 rounded-lg border border-gray-200 bg-white text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
                      />
                    </div>
                    <div className="col-span-1">
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Número *
                      </label>
                      <input
                        type="text"
                        required
                        value={dropoffNumber}
                        onChange={(e) => setDropoffNumber(e.target.value)}
                        placeholder="420"
                        className="w-full h-11 px-3 rounded-lg border border-gray-200 bg-white text-sm focus:border-[#ff6a00] focus:ring-1 focus:ring-[#ff6a00] outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Complemento
                      </label>
                      <input
                        type="text"
                        value={dropoffComplement}
                        onChange={(e) => setDropoffComplement(e.target.value)}
                        placeholder="Apto 12"
                        className="w-full h-11 px-3 rounded-lg border border-gray-200 bg-white text-sm focus:border-[#ff6a00] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Bairro *
                      </label>
                      <input
                        type="text"
                        required
                        value={dropoffNeighborhood}
                        onChange={(e) => setDropoffNeighborhood(e.target.value)}
                        placeholder="Centro"
                        className="w-full h-11 px-3 rounded-lg border border-gray-200 bg-white text-sm focus:border-[#ff6a00] outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Cidade *
                      </label>
                      <input
                        type="text"
                        required
                        value={dropoffCity}
                        onChange={(e) => setDropoffCity(e.target.value)}
                        placeholder="Patos de Minas"
                        className="w-full h-11 px-3 rounded-lg border border-gray-200 bg-white text-sm focus:border-[#ff6a00] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Ponto de Referência
                      </label>
                      <input
                        type="text"
                        value={dropoffReference}
                        onChange={(e) => setDropoffReference(e.target.value)}
                        placeholder="Próximo à padaria"
                        className="w-full h-11 px-3 rounded-lg border border-gray-200 bg-white text-sm focus:border-[#ff6a00] outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Informações da entrega */}
              <div className="bg-[#f9f9ff] p-3.5 rounded-xl border border-[#e2e8f8]">
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#ff6a00] text-white text-[11px] font-bold flex items-center justify-center">
                    3
                  </span>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#151c27]">
                    Informações da Carga
                  </h4>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Quantidade de Volumes
                  </label>
                  <div className="flex items-center h-11 border border-gray-200 bg-white rounded-lg px-2 justify-between">
                    <button
                      type="button"
                      onClick={() => setItemsCount(Math.max(1, itemsCount - 1))}
                      className="w-8 h-8 rounded-md bg-gray-100 flex items-center justify-center text-gray-700 font-bold active:scale-95"
                    >
                      -
                    </button>
                    <span className="font-bold text-sm text-[#151c27]">
                      {itemsCount} {itemsCount === 1 ? 'volume (Pequeno)' : 'volumes (Médio/Grande)'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setItemsCount(itemsCount + 1)}
                      className="w-8 h-8 rounded-md bg-gray-100 flex items-center justify-center text-gray-700 font-bold active:scale-95"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="mt-2.5">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Instrução / Observação para o Entregador (Opcional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex: Cuidado com a embalagem frágil."
                    className="w-full h-11 px-3 rounded-lg border border-gray-200 bg-white text-sm focus:border-[#ff6a00] outline-none"
                  />
                </div>
              </div>
            </form>
          ) : (
            /* RESUMO REAL DA CORRIDA */
            <div className="space-y-4">
              <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3.5 flex items-center justify-between">
                <div>
                  <span className="text-xs text-amber-800 font-medium">
                    Valor da Corrida
                  </span>
                  <div className="text-2xl font-black text-amber-950 tabular-nums">
                    {formatCurrency(fee)}
                  </div>
                  <span className="text-[10px] text-amber-800/80">
                    Taxa base ({formatCurrency(pricingSettings.baseDeliveryFee)}) + {distanceKm} km x {formatCurrency(pricingSettings.pricePerKm)}
                  </span>
                </div>
                <div className="text-right space-y-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-amber-300 text-[11px] font-bold text-amber-900 shadow-2xs">
                    <span className="material-symbols-outlined text-[14px] text-[#ff6a00]">near_me</span>
                    <span>{distanceKm} km</span>
                  </span>
                  <div className="text-[11px] text-gray-500 font-medium flex items-center justify-end gap-1">
                    <span className="material-symbols-outlined text-[13px]">schedule</span>
                    <span>~{durationMinutes} min</span>
                  </div>
                </div>
              </div>

              {/* Itinerary Summary */}
              <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center mt-1">
                    <span className="w-3 h-3 rounded-full bg-[#0053db]" />
                    <span className="w-0.5 h-12 bg-gray-200 my-0.5" />
                    <span className="w-3 h-3 rounded-full bg-[#ff6a00]" />
                  </div>

                  <div className="flex-1 space-y-3 text-xs">
                    <div>
                      <span className="text-[11px] font-semibold text-gray-500 uppercase">
                        Endereço de Coleta (Estabelecimento)
                      </span>
                      <p className="font-semibold text-gray-900 text-sm mt-0.5">
                        {partnerProfile.trade_name || partnerProfile.company_name}
                      </p>
                      <p className="text-gray-600">
                        {partnerProfile.street || 'Av. Paulista'}, {partnerProfile.number || '1000'}{' '}
                        {partnerProfile.complement ? `(${partnerProfile.complement})` : ''} -{' '}
                        {partnerProfile.neighborhood || 'Centro'}, {partnerProfile.city || 'São Paulo'}
                      </p>
                    </div>

                    <div>
                      <span className="text-[11px] font-semibold text-gray-500 uppercase">
                        Endereço de Entrega (Cliente)
                      </span>
                      <p className="font-semibold text-gray-900 text-sm mt-0.5">
                        {clientName} &bull; {clientPhone}
                      </p>
                      <p className="text-gray-600">
                        {dropoffStreet}, {dropoffNumber}{' '}
                        {dropoffComplement ? `(${dropoffComplement})` : ''} -{' '}
                        {dropoffNeighborhood}, {dropoffCity}
                      </p>
                      {dropoffReference && (
                        <p className="text-amber-800 text-[11px] mt-0.5 italic">
                          Ref: {dropoffReference}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600">
                  <span>Volumes: <strong className="text-gray-900">{itemsCount}</strong></span>
                </div>
                {notes && (
                  <div className="bg-gray-50 p-2 rounded-lg text-xs text-gray-600">
                    <strong>Obs:</strong> {notes}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-gray-100 bg-[#f9f9ff] flex gap-2">
          {currentStep === 'form' ? (
            <button
              type="submit"
              form="delivery-form"
              disabled={routeLoading}
              className="w-full h-13 bg-[#ff6a00] text-white font-bold text-sm rounded-xl hover:bg-[#e05d00] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-md disabled:opacity-75"
            >
              {routeLoading ? (
                <>
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Calculando Rota & Valor...</span>
                </>
              ) : (
                <>
                  <span>Ver Resumo da Entrega</span>
                  <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
                </>
              )}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setCurrentStep('form')}
                className="w-1/3 h-13 border border-gray-300 text-gray-700 font-semibold text-sm rounded-xl hover:bg-white transition-colors"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleConfirmRequest}
                disabled={loading}
                className="flex-1 h-13 bg-[#ff6a00] text-white font-bold text-sm rounded-xl hover:bg-[#e05d00] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-md disabled:opacity-70"
              >
                {loading ? (
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[20px]">send</span>
                    <span>Solicitar Entrega</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
