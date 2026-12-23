import { useState } from 'react';
import { Heart, Menu, Moon, Search, ShoppingBag, Snowflake, Sun, User, X } from 'lucide-react';
import type { InfoPageSlug, ProductCategory, ThemeMode } from '../types';

interface HeaderProps {
  brandName: string;
  announcementText: string;
  showAnnouncement: boolean;
  christmasMode?: boolean;
  bagCount: number;
  wishlistCount: number;
  isCustomerSignedIn: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onGoHome: () => void;
  onSelectCategory: (category: 'all' | ProductCategory) => void;
  onGoGuides: () => void;
  onGoInfo: (page: InfoPageSlug) => void;
  onGoAccount: () => void;
  onOpenBag: () => void;
  onGoTrack: () => void;
  onGoAdmin: () => void;
  onGoCalculator?: () => void;
}

export function Header({
  brandName,
  announcementText,
  showAnnouncement,
  christmasMode = false,
  bagCount,
  wishlistCount,
  isCustomerSignedIn,
  theme,
  onToggleTheme,
  onOpenSearch,
  onGoHome,
  onSelectCategory,
  onGoGuides,
  onGoInfo,
  onGoAccount,
  onOpenBag,
  onGoTrack,
  onGoAdmin,
  onGoCalculator,
}: HeaderProps) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const run = (fn: () => void) => {
    setMobileMenuOpen(false);
    fn();
  };

  return (
    <div className="sticky top-0 z-40 no-print">
      {showAnnouncement && !bannerDismissed && announcementText.trim() !== '' && (
        <div
          className={`flex items-center justify-center px-4 py-1.5 text-[11px] sm:text-xs transition-colors ${
            christmasMode
              ? 'bg-[#143D29] text-[#F7F4EA]'
              : 'bg-ink text-canvas'
          }`}
        >
          {christmasMode && (
            <Snowflake className="mr-2 h-3.5 w-3.5 shrink-0 text-[#E5C158]" aria-hidden="true" />
          )}
          <p className="truncate text-center">{announcementText}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className={`ml-3 rounded p-0.5 transition-colors cursor-pointer shrink-0 ${
              christmasMode
                ? 'text-[#F7F4EA]/75 hover:text-[#F7F4EA]'
                : 'text-canvas/70 hover:text-canvas'
            }`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <header className="border-b border-line bg-canvas transition-colors">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8">
          {/* Brand wordmark */}
          <button
            type="button"
            onClick={() => run(onGoHome)}
            className="min-w-0 max-w-[55vw] sm:max-w-none truncate font-display text-base sm:text-lg font-semibold tracking-tight text-ink whitespace-nowrap cursor-pointer transition-opacity hover:opacity-80"
          >
            {brandName}
          </button>

          {/* Desktop nav */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-ink-secondary"
          >
            <button
              type="button"
              onClick={() => run(onGoHome)}
              className="whitespace-nowrap shrink-0 cursor-pointer border-b border-transparent py-1 transition-colors hover:border-ink hover:text-ink"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => run(() => onSelectCategory('all'))}
              className="whitespace-nowrap shrink-0 cursor-pointer border-b border-transparent py-1 transition-colors hover:border-ink hover:text-ink"
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => run(onGoGuides)}
              className="whitespace-nowrap shrink-0 cursor-pointer border-b border-transparent py-1 transition-colors hover:border-ink hover:text-ink"
            >
              Guides
            </button>
            <button
              type="button"
              onClick={() => run(() => onGoInfo('quote'))}
              className="whitespace-nowrap shrink-0 cursor-pointer border-b border-transparent py-1 transition-colors hover:border-ink hover:text-ink"
            >
              Bulk Quote
            </button>
            <button
              type="button"
              onClick={() => run(() => onGoInfo('faq'))}
              className="whitespace-nowrap shrink-0 cursor-pointer border-b border-transparent py-1 transition-colors hover:border-ink hover:text-ink"
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={() => run(() => onGoInfo('about'))}
              className="whitespace-nowrap shrink-0 cursor-pointer border-b border-transparent py-1 transition-colors hover:border-ink hover:text-ink"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => run(() => onGoInfo('contact'))}
              className="whitespace-nowrap shrink-0 cursor-pointer border-b border-transparent py-1 transition-colors hover:border-ink hover:text-ink"
            >
              Contact
            </button>
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search products and guides"
              className="flex h-10 w-10 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-well hover:text-ink cursor-pointer"
            >
              <Search className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="flex h-10 w-10 items-center justify-center rounded-full text-ink-secondary transition-transform duration-200 hover:bg-well hover:text-ink active:scale-95 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-[18px] w-[18px]" strokeWidth={1.75} />
              ) : (
                <Moon className="h-[18px] w-[18px]" strokeWidth={1.75} />
              )}
            </button>

            <button
              type="button"
              onClick={onGoAccount}
              aria-label="Account and wishlist"
              className="relative hidden sm:flex h-10 w-10 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-well hover:text-ink cursor-pointer"
            >
              <Heart className="h-[18px] w-[18px]" strokeWidth={1.75} />
              {wishlistCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent" />
              )}
            </button>

            <button
              type="button"
              onClick={onGoAccount}
              aria-label={isCustomerSignedIn ? 'My account' : 'Sign in'}
              className="hidden sm:flex h-10 w-10 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-well hover:text-ink cursor-pointer"
            >
              <User className="h-[18px] w-[18px]" strokeWidth={1.75} />
              {isCustomerSignedIn && (
                <span className="sr-only">Signed in</span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenBag}
              aria-label={`Open shopping bag with ${bagCount} items`}
              className="ml-1 flex min-h-[40px] items-center gap-2 rounded-full bg-ink px-3.5 sm:px-4 py-2 text-xs font-medium text-canvas transition-all hover:opacity-90 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Bag</span>
              <span className="font-mono tabular-nums opacity-85">{bagCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-well lg:hidden cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown menu — major pages only */}
        {mobileMenuOpen && (
          <div className="border-t border-line bg-surface px-4 py-3 lg:hidden animate-fade-rise">
            <nav aria-label="Mobile" className="grid grid-cols-1 divide-y divide-line/60">
              {[
                { label: 'Home', action: onGoHome },
                { label: 'Shop All Products', action: () => onSelectCategory('all') },
                ...(onGoCalculator ? [{ label: 'Solar Sizing Calculator', action: onGoCalculator }] : []),
                { label: 'Knowledge Hub (Guides)', action: onGoGuides },
                { label: 'Bulk Quote', action: () => onGoInfo('quote') },
                { label: 'FAQ', action: () => onGoInfo('faq') },
                { label: 'About Us', action: () => onGoInfo('about') },
                { label: 'Contact', action: () => onGoInfo('contact') },
                { label: 'Track Order & Returns', action: onGoTrack },
                { label: 'My Account & Wishlist', action: onGoAccount },
                { label: 'Staff Portal', action: onGoAdmin },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => run(item.action)}
                  className="flex min-h-[44px] w-full items-center text-left text-sm font-medium text-ink transition-colors hover:text-accent cursor-pointer"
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
