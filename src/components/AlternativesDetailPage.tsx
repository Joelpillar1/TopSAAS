import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  HelpCircle,
  Layers,
  Minus,
  Rocket,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  ALTERNATIVE_GUIDES,
  getAlternativeBySlug,
} from '../data/alternatives';
import { applyPageSeo } from '../utils/pageSeo';
import { alternativeSeo, SITE_URL } from '../utils/coreSeo';
import { navigateTo } from '../utils/nav';
import { playSound } from '../utils/sound';

interface AlternativesDetailPageProps {
  slug: string | null;
  soundEnabled?: boolean;
}

export const AlternativesDetailPage: React.FC<AlternativesDetailPageProps> = ({
  slug,
  soundEnabled = false,
}) => {
  const guide = getAlternativeBySlug(slug);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  useEffect(() => {
    setOpenFaqIndex(null);
  }, [slug]);

  useEffect(() => {
    if (!guide) return;
    const seo = alternativeSeo(guide);
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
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
            { '@type': 'ListItem', position: 2, name: 'Alternatives', item: `${SITE_URL}/alternatives` },
            { '@type': 'ListItem', position: 3, name: guide.footerLabel, item: seo.canonical },
          ],
        },
        {
          '@type': 'ItemList',
          name: guide.title,
          numberOfItems: guide.entries.length,
          itemListElement: guide.entries.map((entry, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: entry.name,
            url: entry.website,
          })),
        },
        ...(guide.faqs.length > 0
          ? [
              {
                '@type': 'FAQPage',
                mainEntity: guide.faqs.map((f) => ({
                  '@type': 'Question',
                  name: f.q,
                  acceptedAnswer: { '@type': 'Answer', text: f.a },
                })),
              },
            ]
          : []),
      ],
    };

    return applyPageSeo({
      title: seo.title,
      description: seo.description,
      canonical: seo.canonical,
      jsonLdId: `alternatives-${guide.slug}-jsonld`,
      jsonLd,
    });
  }, [guide]);

  if (!guide) {
    return (
      <div className="mx-auto max-w-3xl py-16 px-4 text-center space-y-4">
        <h1 className="text-2xl font-black text-neutral-950">Alternatives guide not found</h1>
        <p className="text-sm text-neutral-600">
          We couldn&apos;t find that alternatives comparison. Browse all available guides below.
        </p>
        <button
          type="button"
          onClick={() => {
            playSound('click', soundEnabled);
            navigateTo('/alternatives');
          }}
          className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>View all alternatives</span>
        </button>
      </div>
    );
  }

  const otherGuides = ALTERNATIVE_GUIDES.filter((g) => g.slug !== guide.slug);

  return (
    <article className="mx-auto w-full max-w-4xl px-2 sm:px-4 py-6 sm:py-8 space-y-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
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
        <a
          href="/alternatives"
          onClick={(e) => {
            e.preventDefault();
            playSound('click', soundEnabled);
            navigateTo('/alternatives');
          }}
          className="hover:text-neutral-950 transition-colors"
        >
          Alternatives
        </a>
        <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
        <span className="font-semibold text-neutral-900">{guide.footerLabel}</span>
      </nav>

      {/* Hero Header */}
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-700">
            <Layers className="h-3 w-3" />
            {guide.category}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500">
            <Clock className="h-3.5 w-3.5 text-neutral-400" />
            {guide.readTime} · Updated {guide.updatedAt}
          </span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-950 leading-tight">
          {guide.title}
        </h1>

        <p className="text-sm sm:text-base text-neutral-600 leading-relaxed max-w-3xl">
          {guide.tagline}
        </p>

        {/* Direct Answer Box (AEO / Quick Takeaway) */}
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50/80 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-neutral-900 mb-1.5">
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            <span>Quick Answer</span>
          </div>
          <p className="text-xs sm:text-[13.5px] text-neutral-700 leading-relaxed">
            {guide.directAnswer}
          </p>
        </div>
      </header>

      {/* Quick Comparison Table */}
      <section aria-labelledby="comparison-table-heading" className="space-y-3">
        <h2 id="comparison-table-heading" className="text-lg sm:text-xl font-black text-neutral-950">
          {guide.targetName} Alternatives at a Glance
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-surface shadow-2xs">
          <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/90 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                <th className="py-3 px-4">Platform</th>
                <th className="py-3 px-4">Best For</th>
                <th className="py-3 px-4">Link Type</th>
                <th className="py-3 px-4">DR</th>
                <th className="py-3 px-4">Pricing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {guide.entries.map((entry, idx) => (
                <tr
                  key={entry.name}
                  className={entry.isTopPick ? 'bg-blue-50/40' : 'hover:bg-neutral-50/70 transition-colors'}
                >
                  <td className="py-3 px-4 font-bold text-neutral-950 whitespace-nowrap">
                    <a
                      href={`#alt-${idx + 1}`}
                      className="inline-flex items-center gap-2 hover:text-blue-600 transition-colors"
                    >
                      <img
                        src={`https://www.google.com/s2/favicons?domain=${entry.domain}&sz=64`}
                        alt={entry.name}
                        width={18}
                        height={18}
                        className="h-4.5 w-4.5 rounded object-contain shrink-0"
                        loading="lazy"
                      />
                      <span>{entry.name}</span>
                      {entry.isTopPick && (
                        <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[9.5px] font-extrabold text-white">
                          Top Pick
                        </span>
                      )}
                    </a>
                  </td>
                  <td className="py-3 px-4 text-neutral-600 max-w-[260px]">{entry.bestFor}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        entry.linkType === 'Dofollow'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : entry.linkType === 'Nofollow'
                            ? 'bg-neutral-100 text-neutral-600 border border-neutral-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {entry.linkType}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono-num font-bold text-neutral-800 whitespace-nowrap">
                    {entry.dr ? `DR ${entry.dr}` : '—'}
                  </td>
                  <td className="py-3 px-4 text-neutral-700 whitespace-nowrap">{entry.pricing}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Why Look Elsewhere */}
      <section aria-labelledby="why-alternatives-heading" className="space-y-3">
        <h2 id="why-alternatives-heading" className="text-lg sm:text-xl font-black text-neutral-950">
          Why founders look for {guide.targetName} alternatives
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {guide.whyLookElsewhere.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-neutral-200/90 bg-surface p-4 shadow-2xs space-y-1.5"
            >
              <h3 className="text-sm font-bold text-neutral-950">{item.title}</h3>
              <p className="text-xs text-neutral-600 leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Detailed Breakdown */}
      <section aria-labelledby="detailed-list-heading" className="space-y-4">
        <h2 id="detailed-list-heading" className="text-lg sm:text-xl font-black text-neutral-950">
          Top {guide.entries.length} {guide.targetName} Alternatives (Detailed Breakdown)
        </h2>

        <div className="space-y-4">
          {guide.entries.map((entry, idx) => (
            <div
              key={entry.name}
              id={`alt-${idx + 1}`}
              className={`rounded-2xl border p-5 sm:p-6 shadow-2xs space-y-4 ${
                entry.isTopPick
                  ? 'border-blue-300 bg-gradient-to-b from-blue-50/40 to-surface'
                  : 'border-neutral-200/90 bg-surface'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-neutral-100 font-mono-num text-xs font-black text-neutral-700">
                    #{idx + 1}
                  </span>
                  <img
                    src={`https://www.google.com/s2/favicons?domain=${entry.domain}&sz=64`}
                    alt={entry.name}
                    width={28}
                    height={28}
                    className="h-7 w-7 rounded-lg border border-neutral-200 bg-surface p-0.5 object-contain shrink-0"
                    loading="lazy"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base sm:text-lg font-black text-neutral-950">
                        {entry.name}
                      </h3>
                      {entry.isTopPick && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                          <ShieldCheck className="h-3 w-3" />
                          Recommended
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-neutral-500">{entry.bestFor}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {entry.dr && (
                    <span className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 font-mono-num text-[11px] font-bold text-neutral-800">
                      DR {entry.dr}
                    </span>
                  )}
                  <span
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      entry.linkType === 'Dofollow'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : entry.linkType === 'Nofollow'
                          ? 'bg-neutral-100 text-neutral-600 border border-neutral-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {entry.linkType}
                  </span>
                  <span className="rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-semibold text-neutral-700">
                    {entry.pricing}
                  </span>
                </div>
              </div>

              <p className="text-xs sm:text-[13.5px] text-neutral-700 leading-relaxed">
                {entry.summary}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-emerald-50/50 border border-emerald-200/70 p-3 space-y-1.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
                    Pros
                  </p>
                  <ul className="space-y-1">
                    {entry.pros.map((pro) => (
                      <li key={pro} className="flex items-start gap-1.5 text-xs text-neutral-700">
                        <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{pro}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl bg-neutral-50 border border-neutral-200/80 p-3 space-y-1.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600">
                    Tradeoffs
                  </p>
                  <ul className="space-y-1">
                    {entry.cons.map((con) => (
                      <li key={con} className="flex items-start gap-1.5 text-xs text-neutral-600">
                        <Minus className="h-3.5 w-3.5 text-neutral-400 shrink-0 mt-0.5" />
                        <span>{con}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {entry.directoryPath && (
                  <a
                    href={entry.directoryPath}
                    onClick={(e) => {
                      e.preventDefault();
                      playSound('click', soundEnabled);
                      navigateTo(entry.directoryPath!);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-bold text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
                  >
                    <span>{entry.directoryPath === '/submit' ? 'Launch on TopSAAS' : 'View TopSAAS guide'}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                )}
                <a
                  href={entry.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => playSound('click', soundEnabled)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  <span>Visit {entry.domain}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How to Choose */}
      <section aria-labelledby="how-to-choose-heading" className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-5 sm:p-6 space-y-3">
        <h2 id="how-to-choose-heading" className="text-base sm:text-lg font-black text-neutral-950">
          How to choose the right {guide.targetName} alternative
        </h2>
        <ul className="space-y-2">
          {guide.howToChoose.map((tip) => (
            <li key={tip} className="flex items-start gap-2 text-xs sm:text-[13px] text-neutral-700 leading-relaxed">
              <Check className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Launch CTA */}
      <section className="rounded-2xl border border-neutral-900 bg-ink-950 p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
            Ready to launch?
          </p>
          <h2 className="text-lg sm:text-xl font-black text-white">
            Get a permanent dofollow backlink &amp; weekly spotlight on TopSAAS
          </h2>
          <p className="text-xs text-neutral-400">
            Submit free to join the weekly leaderboard, or fast-track with Verified Launch.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/submit"
            onClick={(e) => {
              e.preventDefault();
              playSound('click', soundEnabled);
              navigateTo('/submit');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-4 py-2.5 text-xs font-black text-neutral-950 hover:bg-amber-200 transition-colors cursor-pointer"
          >
            <Rocket className="h-3.5 w-3.5" />
            <span>Submit your SaaS</span>
          </a>
          <a
            href="/directory-submission"
            onClick={(e) => {
              e.preventDefault();
              playSound('click', soundEnabled);
              navigateTo('/directory-submission');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <span>Done-for-you 50+ Directories →</span>
          </a>
        </div>
      </section>

      {/* FAQs */}
      <section aria-labelledby="faq-heading" className="space-y-3">
        <h2 id="faq-heading" className="flex items-center gap-2 text-lg sm:text-xl font-black text-neutral-950">
          <HelpCircle className="h-5 w-5 text-blue-600" />
          <span>Frequently Asked Questions</span>
        </h2>
        <div className="space-y-2.5">
          {guide.faqs.map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div
                key={faq.q}
                className="rounded-2xl border border-neutral-200/90 bg-surface shadow-2xs overflow-hidden transition-colors hover:border-neutral-300"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setOpenFaqIndex(isOpen ? null : idx);
                  }}
                  className="flex w-full items-center justify-between gap-3 p-4 text-left cursor-pointer"
                >
                  <h3 className="text-xs sm:text-sm font-bold text-neutral-950">{faq.q}</h3>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-neutral-900' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-neutral-100 px-4 pt-3 pb-4">
                    <p className="text-xs sm:text-[13px] text-neutral-600 leading-relaxed">{faq.a}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer nav back to All Alternatives */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-5">
        <a
          href="/alternatives"
          onClick={(e) => {
            e.preventDefault();
            playSound('click', soundEnabled);
            navigateTo('/alternatives');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-700 hover:text-neutral-950 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>All alternatives</span>
        </a>
        {otherGuides.length > 0 && (
          <span className="text-xs text-neutral-500">
            {otherGuides.length} more comparison {otherGuides.length === 1 ? 'guide' : 'guides'} available
          </span>
        )}
      </div>
    </article>
  );
};
