import React, { useEffect } from 'react';
import { ArrowUpRight, ChevronRight, Layers } from 'lucide-react';
import { ALTERNATIVE_GUIDES } from '../data/alternatives';
import { applyPageSeo } from '../utils/pageSeo';
import { alternativesHubSeo, SITE_URL } from '../utils/coreSeo';
import { navigateTo } from '../utils/nav';
import { playSound } from '../utils/sound';

interface AlternativesListPageProps {
  soundEnabled?: boolean;
}

export const AlternativesListPage: React.FC<AlternativesListPageProps> = ({
  soundEnabled = false,
}) => {
  useEffect(() => {
    const seo = alternativesHubSeo();
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${seo.canonical}#webpage`,
          url: seo.canonical,
          name: seo.title,
          description: seo.description,
          inLanguage: 'en',
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Alternatives', item: seo.canonical },
          ],
        },
      ],
    };
    return applyPageSeo({
      title: seo.title,
      description: seo.description,
      canonical: seo.canonical,
      jsonLdId: 'alternatives-hub-jsonld',
      jsonLd,
    });
  }, []);

  return (
    <div className="mx-auto w-full max-w-4xl px-2 sm:px-4 py-6 sm:py-8 space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-neutral-500">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            playSound('click', soundEnabled);
            navigateTo('/');
          }}
          className="hover:text-neutral-950 transition-colors"
        >
          Home
        </a>
        <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
        <span className="font-semibold text-neutral-900">Alternatives</span>
      </nav>

      <header className="space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-700">
          <Layers className="h-3 w-3" />
          Software &amp; Launchpad Comparisons
        </span>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-950">
          All SaaS &amp; Launch Platform Alternatives
        </h1>
        <p className="text-sm sm:text-base text-neutral-600 leading-relaxed max-w-2xl">
          Side-by-side comparisons of launch platforms, startup directories, SEO tools, and productivity software—with pricing, DR, link type, and practical tradeoffs.
        </p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {ALTERNATIVE_GUIDES.map((guide) => (
          <a
            key={guide.slug}
            href={`/alternatives/${guide.slug}`}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              playSound('click', soundEnabled);
              navigateTo(`/alternatives/${guide.slug}`);
            }}
            className="group rounded-2xl border border-neutral-200/90 bg-surface p-5 shadow-2xs hover:border-blue-300 hover:shadow-md transition-all flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <img
                    src={`https://www.google.com/s2/favicons?domain=${guide.targetDomain}&sz=64`}
                    alt={guide.targetName}
                    width={24}
                    height={24}
                    className="h-6 w-6 rounded-md border border-neutral-200 bg-surface p-0.5 object-contain shrink-0"
                    loading="lazy"
                  />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    {guide.category}
                  </span>
                </div>
                <span className="font-mono-num text-[11px] font-bold text-neutral-500">
                  {guide.entries.length} compared
                </span>
              </div>

              <h2 className="text-base sm:text-lg font-black text-neutral-950 group-hover:text-blue-600 transition-colors">
                {guide.footerLabel}
              </h2>
              <p className="text-xs text-neutral-600 leading-relaxed line-clamp-2">
                {guide.tagline}
              </p>
            </div>

            <div className="flex items-center justify-between text-xs font-bold text-blue-600">
              <span>Read comparison</span>
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
          </a>
        ))}
      </div>
    </div>
  );
};
