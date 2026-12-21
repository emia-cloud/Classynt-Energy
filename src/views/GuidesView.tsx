import { useState } from 'react';
import { ArrowLeft, BookOpen, Clock, Search } from 'lucide-react';
import type { SolarGuide, StoreSettings } from '../types';
import { ProductImage } from '../components/ProductImage';

interface GuidesViewProps {
  guides: SolarGuide[];
  activeSlug?: string;
  settings: StoreSettings;
  onOpenGuide: (slug?: string) => void;
  onShopNow: () => void;
}

export function GuidesView({
  guides,
  activeSlug,
  settings,
  onOpenGuide,
  onShopNow,
}: GuidesViewProps) {
  const [query, setQuery] = useState('');
  const [activeTag, setActiveTag] = useState('All');

  const published = guides.filter((g) => g.published);
  const selected = activeSlug ? published.find((g) => g.slug === activeSlug) ?? null : null;

  if (selected) {
    const related = published.filter((g) => g.id !== selected.id).slice(0, 3);
    const paragraphs = selected.content
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    return (
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 animate-fade-rise">
        <button
          type="button"
          onClick={() => onOpenGuide(undefined)}
          className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-muted transition hover:text-ink cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          All Solar Guides
        </button>

        <article>
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-accent">
            <span>{selected.tag}</span>
            <span className="text-line-strong">•</span>
            <span className="inline-flex items-center gap-1 text-muted">
              <Clock className="h-3.5 w-3.5" />
              {selected.readTimeMinutes} min read
            </span>
          </div>

          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-5xl">
            {selected.title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg">
            {selected.excerpt}
          </p>

          {selected.coverImageUrl && (
            <div className="mt-8 aspect-[16/9] overflow-hidden rounded-3xl bg-well">
              <ProductImage
                src={selected.coverImageUrl}
                alt={selected.title}
                className="h-full w-full"
              />
            </div>
          )}

          <div className="mt-8 space-y-5 text-[15px] leading-relaxed text-ink-secondary sm:text-base">
            {paragraphs.map((block, idx) => {
              if (block.startsWith('## ')) {
                return (
                  <h2
                    key={idx}
                    className="pt-4 font-display text-2xl font-semibold text-ink"
                  >
                    {block.slice(3)}
                  </h2>
                );
              }
              if (block.startsWith('- ')) {
                const items = block
                  .split('\n')
                  .map((l) => l.replace(/^- /, '').trim())
                  .filter(Boolean);
                return (
                  <ul key={idx} className="list-disc space-y-2 pl-5 text-ink-secondary">
                    {items.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                );
              }
              return <p key={idx}>{block}</p>;
            })}
          </div>

          <div className="mt-12 rounded-3xl border border-line bg-surface p-6 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                {settings.brandName}
              </p>
              <h3 className="mt-1 font-display text-xl font-semibold text-ink">
                Ready to build your reliable setup?
              </h3>
              <p className="mt-1 text-sm text-muted">
                Browse tested solar fans, routers, lamps, speakers, and power banks shipped to Nigeria &amp; Ghana.
              </p>
            </div>
            <button
              type="button"
              onClick={onShopNow}
              className="mt-4 min-h-[44px] shrink-0 rounded-full bg-ink px-6 text-sm font-medium text-canvas transition hover:opacity-90 cursor-pointer sm:mt-0"
            >
              Shop hardware
            </button>
          </div>
        </article>

        {related.length > 0 && (
          <section className="mt-16 border-t border-line pt-12">
            <h2 className="font-display text-2xl font-semibold text-ink">More from the Knowledge Hub</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-3">
              {related.map((guide) => (
                <button
                  key={guide.id}
                  type="button"
                  onClick={() => onOpenGuide(guide.slug)}
                  className="group text-left cursor-pointer"
                >
                  <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-well">
                    <ProductImage
                      src={guide.coverImageUrl}
                      alt={guide.title}
                      className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-accent">
                    {guide.tag}
                  </p>
                  <h3 className="mt-1 font-display text-base font-semibold text-ink group-hover:text-accent transition-colors">
                    {guide.title}
                  </h3>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    );
  }

  const tags = ['All', ...Array.from(new Set(published.map((g) => g.tag)))];
  const filtered = published.filter((g) => {
    const matchesTag = activeTag === 'All' || g.tag === activeTag;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      g.title.toLowerCase().includes(q) ||
      g.excerpt.toLowerCase().includes(q) ||
      g.tag.toLowerCase().includes(q);
    return matchesTag && matchesQuery;
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 animate-fade-rise">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Knowledge Hub
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-5xl">
          Practical solar guides for everyday life.
        </h1>
        <p className="mt-3 text-base text-muted">
          Honest tips on sizing solar fans, keeping 4G routers online during outages, caring for lithium batteries, and getting the most out of off-grid hardware across West Africa.
        </p>
      </header>

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setActiveTag(tag)}
              className={`min-h-[38px] rounded-full px-4 text-xs font-medium transition cursor-pointer ${
                activeTag === tag
                  ? 'bg-ink text-canvas'
                  : 'border border-line bg-surface text-ink-secondary hover:border-line-strong'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides..."
            className="min-h-[40px] w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-14 rounded-3xl border border-line bg-surface p-12 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-muted" strokeWidth={1.5} />
          <h2 className="mt-3 font-display text-lg font-semibold text-ink">No matching guides</h2>
          <p className="mt-1 text-sm text-muted">Try a different search term or topic filter.</p>
        </div>
      ) : (
        <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((guide) => (
            <article
              key={guide.id}
              onClick={() => onOpenGuide(guide.slug)}
              className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-surface transition hover:border-line-strong hover:shadow-md cursor-pointer"
            >
              <div className="aspect-[16/10] overflow-hidden bg-well">
                <ProductImage
                  src={guide.coverImageUrl}
                  alt={guide.title}
                  className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wide text-accent">
                    {guide.tag}
                  </span>
                  <span className="inline-flex items-center gap-1 text-muted">
                    <Clock className="h-3.5 w-3.5" />
                    {guide.readTimeMinutes} min
                  </span>
                </div>
                <h2 className="mt-2 font-display text-xl font-semibold text-ink transition-colors group-hover:text-accent">
                  {guide.title}
                </h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{guide.excerpt}</p>
                <span className="mt-5 inline-flex items-center text-xs font-semibold text-ink group-hover:underline">
                  Read guide →
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
