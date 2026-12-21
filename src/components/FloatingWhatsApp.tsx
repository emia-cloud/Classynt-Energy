import { MessageCircle } from 'lucide-react';
import type { StoreSettings } from '../types';

interface FloatingWhatsAppProps {
  settings: StoreSettings;
  contextLabel?: string;
  hasMobileBuyBar?: boolean;
}

export function FloatingWhatsApp({
  settings,
  contextLabel,
  hasMobileBuyBar = false,
}: FloatingWhatsAppProps) {
  const digits = settings.whatsappNumber.replace(/[^\d]/g, '');
  if (!digits) return null;

  const message = contextLabel
    ? `Hello ${settings.brandName}, I have a question about ${contextLabel}.`
    : `Hello ${settings.brandName}, I would like help choosing a solar product.`;

  return (
    <a
      href={`https://wa.me/${digits}?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      title="Chat with us on WhatsApp"
      className={`fixed right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[#16A34A] text-white shadow-lg transition-transform hover:scale-105 hover:bg-[#15803D] active:scale-95 sm:bottom-6 sm:right-6 sm:h-13 sm:w-13 animate-float-gentle no-print ${
        hasMobileBuyBar ? 'bottom-20' : 'bottom-5'
      }`}
    >
      <MessageCircle className="h-6 w-6" strokeWidth={2} />
    </a>
  );
}
