import type { InfoPageSlug } from '../types';

interface CookieBannerProps {
  visible: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onLearnMore: (page: InfoPageSlug) => void;
}

export function CookieBanner({ visible, onAccept, onDecline, onLearnMore }: CookieBannerProps) {
  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-2xl rounded-2xl border border-line bg-surface p-4 shadow-xl animate-toast-in sm:p-5 no-print"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-ink-secondary sm:pr-4">
          We use essential cookies for your bag and theme preferences, plus optional analytics to
          improve our storefront. Read our{' '}
          <button
            type="button"
            onClick={() => onLearnMore('cookies')}
            className="underline hover:text-ink cursor-pointer"
          >
            Cookie Policy
          </button>
          .
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onDecline}
            className="min-h-[38px] rounded-full border border-line px-4 text-xs font-medium text-ink-secondary hover:border-ink hover:text-ink cursor-pointer"
          >
            Essential only
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="min-h-[38px] rounded-full bg-ink px-4 text-xs font-medium text-canvas hover:opacity-90 cursor-pointer"
          >
            Accept all
          </button>
        </div>
      </div>
    </div>
  );
}
