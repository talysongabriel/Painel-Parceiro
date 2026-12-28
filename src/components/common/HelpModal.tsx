import React, { useState } from 'react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// ====================================================================
// CONFIGURAÇÃO DO WHATSAPP DE SUPORTE
// ====================================================================
// Insira o número do WhatsApp com DDI e DDD (exemplo: '5511999999999')
export const WHATSAPP_SUPPORT_NUMBER = ''; 
export const WHATSAPP_SUPPORT_MESSAGE = 'Olá! Sou um estabelecimento parceiro do Logo Ali e gostaria de suporte.';

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  if (!isOpen) return null;

  const handleOpenWhatsApp = () => {
    const encodedMsg = encodeURIComponent(WHATSAPP_SUPPORT_MESSAGE);
    const cleanNumber = WHATSAPP_SUPPORT_NUMBER.replace(/\D/g, '');
    const url = cleanNumber
      ? `https://wa.me/${cleanNumber}?text=${encodedMsg}`
      : `https://wa.me/?text=${encodedMsg}`;

    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const faqs = [
    {
      q: 'Como solicitar um novo entregador?',
      a: 'Clique no botão "+ Solicitar Entrega" na tela inicial. Preencha os dados do cliente, endereço de entrega e selecione o tamanho do pacote. A corrida será criada e transmitida aos entregadores disponíveis.',
    },
    {
      q: 'Como funciona o Código de Confirmação?',
      a: 'Ao criar a entrega, o sistema gera um código de 4 dígitos. Informe este código ao entregador apenas quando ele entregar o pedido ao cliente ou na conclusão, garantindo segurança na validação.',
    },
    {
      q: 'Como atualizar o logotipo e dados da minha loja?',
      a: 'Acesse a aba "Perfil", onde você encontrará a seção "Logo do estabelecimento". Lá é possível enviar ou alterar a foto da loja (PNG, JPG, WEBP até 5MB) e editar telefone ou endereço.',
    },
    {
      q: 'Como cancelar uma solicitação de entrega?',
      a: 'Abra a entrega em andamento e, na tela de acompanhamento, clique em "Cancelar solicitação" e confirme a operação. A solicitação será cancelada no banco de dados e retirada da fila dos entregadores.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-[#e2e8f8] flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-[#f9f9ff] to-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ff6a00]/10 text-[#ff6a00] flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">
                support_agent
              </span>
            </div>
            <div>
              <h2 className="font-bold text-base text-[#151c27] leading-tight">
                Central de Ajuda
              </h2>
              <p className="text-[11px] text-[#565e74]">
                Suporte e atendimento ao Parceiro
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            title="Fechar"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 overflow-y-auto space-y-4">
          {/* WhatsApp Support Highlight Card */}
          <div className="bg-gradient-to-br from-[#f0fdf4] to-[#dcfce7] border border-[#bbf7d0] rounded-2xl p-4 space-y-3 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-sm">
                <span className="material-symbols-outlined text-[24px]">
                  chat
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-bold text-sm text-[#14532d]">
                    Suporte via WhatsApp
                  </h3>
                  <span className="inline-block w-2 h-2 rounded-full bg-[#22c55e] animate-pulse" />
                </div>
                <p className="text-xs text-[#166534] mt-0.5">
                  Converse diretamente com a equipe do Logo Ali para suporte operacional, repasses e dúvidas.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenWhatsApp}
              className="w-full h-11 bg-[#25D366] hover:bg-[#20ba59] active:scale-[0.99] text-white font-bold text-xs rounded-xl shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                chat
              </span>
              <span>Iniciar conversa no WhatsApp</span>
            </button>
            <p className="text-[10px] text-[#15803d] text-center">
              Atendimento disponível todos os dias, das 08h às 23h
            </p>
          </div>

          {/* FAQ Accordion Section */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px] text-[#ff6a00]">
                quiz
              </span>
              <span>Dúvidas Frequentes</span>
            </h4>

            <div className="space-y-2">
              {faqs.map((faq, index) => {
                const isOpen = openFaq === index;
                return (
                  <div
                    key={index}
                    className="border border-[#e2e8f8] rounded-xl overflow-hidden bg-white shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : index)}
                      className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-[#f9f9ff] transition-colors cursor-pointer"
                    >
                      <span className="font-semibold text-xs text-[#151c27]">
                        {faq.q}
                      </span>
                      <span className="material-symbols-outlined text-[18px] text-gray-400 shrink-0 transition-transform duration-200" style={{ transform: isOpen ? 'rotate(180deg)' : 'none' }}>
                        expand_more
                      </span>
                    </button>
                    {isOpen && (
                      <div className="px-3.5 pb-3 pt-1 text-xs text-[#565e74] border-t border-gray-100 bg-[#fbfbff]">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Direct Support Info Card */}
          <div className="p-3 bg-[#f0f3ff] border border-[#dbe1ff] rounded-xl text-xs space-y-1 text-[#3b4761]">
            <div className="flex items-center gap-1.5 font-bold text-[#0053db]">
              <span className="material-symbols-outlined text-[16px]">
                shield
              </span>
              <span>Central de Segurança & Ajuda Logo Ali</span>
            </div>
            <p className="text-[11px] text-[#565e74]">
              Em caso de extravio, recusa de entrega ou dúvidas cadastrais, nossa equipe está pronta para intermediar.
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-gray-100 bg-gray-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 bg-white hover:bg-gray-100 text-gray-700 font-semibold text-xs rounded-xl border border-gray-200 transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
