import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import type { ProductCategory } from '../types';

interface HeaderProps {
  brandName: string;
  announcementText: string;
  showAnnouncement: boolean;
  bagCount: number;
  onGoHome: () => void;
  onSelectCategory: (category: 'all' | ProductCategory) => void;
  onScrollToAbout: () => void;
  onOpenBag: () => void;
  onGoTrack: () => void;
  onGoAdmin: () => void;
}

export function Header({
  brandName,
  announcementText,
  showAnnouncement,
  bagCount,
  onGoHome,
  onSelectCategory,
  onScrollToAbout,
  onOpenBag,
  onGoTrack,
  onGoAdmin,
}: HeaderProps) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleCategoryClick = (category: 'all' | ProductCategory) => {
    setMobileMenuOpen(false);
    onSelectCategory(category);
  };

  return (
    <div className="sticky top-0 z-40">
      {showAnnouncement && !bannerDismissed && announcementText.trim() !== '' && (
        <div className="hidden sm:flex items-center justify-center bg-[#121417] px-4 py-1.5 text-xs text-[#F8F9F8]">
          <p className="truncate">{announcementText}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="ml-3 rounded p-0.5 text-[#F8F9F8]/70 transition-colors hover:text-[#F8F9F8]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <header className="border-b border-[#E4E6E3] bg-[#F8F9F8]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onGoHome();
            }}
            className="font-display text-lg font-semibold tracking-tight text-[#121417] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {brandName}
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#3B4046]"
          >
            <button
              type="button"
              onClick={() => handleCategoryClick('all')}
              className="whitespace-nowrap shrink-0 cursor-pointer border-b border-transparent py-1 transition-colors hover:border-[#121417] hover:text-[#121417]"
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => handleCategoryClick('solar_fans')}
              className="whitespace-nowrap shrink-0 cursor-pointer border-b border-transparent py-1 transition-colors hover:border-[#121417] hover:text-[#121417]"
            >
              Fans
            </button>
            <button
              type="button"
              onClick={() => handleCategoryClick('routers')}
              className="whitespace-nowrap shrink-0 cursor-pointer border-b border-transparent py-1 transition-colors hover:border-[#121417] hover:text-[#121417]"
            >
              Routers
            </button>
            <button
              type="button"
              onClick={() => handleCategoryClick('lighting')}
              className="whitespace-nowrap shrink-0 cursor-pointer border-b border-transparent py-1 transition-colors hover:border-[#121417] hover:text-[#121417]"
            >
              Lighting
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onScrollToAbout();
              }}
              className="whitespace-nowrap shrink-0 cursor-pointer border-b border-transparent py-1 transition-colors hover:border-[#121417] hover:text-[#121417]"
            >
              About
            </button>
          </nav>

          {/* Zone 3: Primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenBag}
              aria-label={`Open shopping bag with ${bagCount} items`}
              className="flex min-h-[40px] items-center gap-2 rounded-full bg-[#121417] px-4 py-2 text-xs font-medium text-[#F8F9F8] transition-colors hover:bg-[#2A2F35] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Bag</span>
              <span className="font-mono tabular-nums text-[#F8F9F8]/80">{bagCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#121417] transition-colors hover:bg-[#E4E6E3]/60 md:hidden cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu sheet */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E4E6E3] bg-[#FFFFFF] px-4 py-4 md:hidden animate-fade-rise">
            <nav aria-label="Mobile" className="flex flex-col gap-1">
              {[
                { label: 'Shop All', action: () => handleCategoryClick('all') },
                { label: 'Solar Fans', action: () => handleCategoryClick('solar_fans') },
                { label: '4G Routers', action: () => handleCategoryClick('routers') },
                { label: 'Speakers', action: () => handleCategoryClick('speakers') },
                { label: 'Lighting', action: () => handleCategoryClick('lighting') },
                {
                  label: 'About Classynt',
                  action: () => {
                    setMobileMenuOpen(false);
                    onScrollToAbout();
                  },
                },
                {
                  label: 'Track Order',
                  action: () => {
                    setMobileMenuOpen(false);
                    onGoTrack();
                  },
                },
                {
                  label: 'Staff Portal',
                  action: () => {
                    setMobileMenuOpen(false);
                    onGoAdmin();
                  },
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.action}
                  className="flex min-h-[44px] w-full items-center border-b border-[#E4E6E3]/60 text-left text-sm font-medium text-[#121417] last:border-b-0"
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>
        )}
      </header>
    </div>
  );
}
