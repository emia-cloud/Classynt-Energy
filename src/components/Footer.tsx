import type { ProductCategory, StoreSettings } from '../types';

interface FooterProps {
  settings: StoreSettings;
  onSelectCategory: (category: 'all' | ProductCategory) => void;
  onGoTrack: () => void;
  onGoAdmin: () => void;
}

export function Footer({ settings, onSelectCategory, onGoTrack, onGoAdmin }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#E4E6E3] bg-[#FFFFFF]">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-display text-lg font-semibold tracking-tight text-[#121417]">
              {settings.brandName}
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#5C6268]">
              Quiet, dependable solar fans, outdoor 4G routers, speakers, and lighting designed for
              everyday life across Africa. Formerly {settings.formerBrandName}.
            </p>
            <p className="mt-4 text-xs text-[#5C6268]">
              Delivering to Nigeria &amp; Ghana via {settings.logisticsPartner}
            </p>
          </div>

          <div className="md:col-span-2">
            <p className="text-sm font-semibold text-[#121417]">Shop</p>
            <ul className="mt-3 space-y-2.5 text-sm text-[#5C6268]">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('solar_fans')}
                  className="cursor-pointer transition-colors hover:text-[#121417]"
                >
                  Solar Fans
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('routers')}
                  className="cursor-pointer transition-colors hover:text-[#121417]"
                >
                  4G Routers
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('speakers')}
                  className="cursor-pointer transition-colors hover:text-[#121417]"
                >
                  Speakers
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('lighting')}
                  className="cursor-pointer transition-colors hover:text-[#121417]"
                >
                  Lighting
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <p className="text-sm font-semibold text-[#121417]">Support</p>
            <ul className="mt-3 space-y-2.5 text-sm text-[#5C6268]">
              <li>
                <button
                  type="button"
                  onClick={onGoTrack}
                  className="cursor-pointer transition-colors hover:text-[#121417]"
                >
                  Track Order
                </button>
              </li>
              <li>
                <a
                  href={`mailto:${settings.supportEmail}`}
                  className="transition-colors hover:text-[#121417]"
                >
                  Email Support
                </a>
              </li>
              <li>
                <a
                  href={`https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-[#121417]"
                >
                  WhatsApp Desk
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <p className="text-sm font-semibold text-[#121417]">Operations</p>
            <ul className="mt-3 space-y-2.5 text-sm text-[#5C6268]">
              <li>
                <a href="/privacy.html" className="transition-colors hover:text-[#121417]">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="/terms.html" className="transition-colors hover:text-[#121417]">
                  Terms of Service
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onGoAdmin}
                  className="cursor-pointer font-medium text-[#3B4046] transition-colors hover:text-[#121417]"
                >
                  Staff Portal
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-[#E4E6E3] pt-6 text-xs text-[#5C6268] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {settings.brandName}. All rights reserved.
          </p>
          <p>
            Payments secured by Flutterwave · Fulfillment by {settings.logisticsPartner}
          </p>
        </div>
      </div>
    </footer>
  );
}
