import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  FileText,
  Globe2,
  Layers,
  ListChecks,
  Mail,
  Quote,
  Send,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { GridPattern } from '@/components/ui/grid-pattern';
import { applyPageSeo } from '../utils/pageSeo';
import { directorySubmissionSeo } from '../utils/coreSeo';
import {
  DIRECTORIES,
  DIRECTORY_KIND_LABELS,
  DIRECTORY_PRICE_LABELS,
  type DirectoryEntry,
  type DirectoryKind,
} from '../data/directories';
import {
  DIRECTORY_SUBMISSION_PLANS,
  formatDirectoryPrice,
  type DirectorySubmissionPlanId,
} from '../data/directorySubmissionPlans';
import { DIRECTORY_SUBMISSION_FAQS } from '../data/corePageContent';
import { playSound } from '../utils/sound';
import { navigateTo } from '../utils/nav';

interface DirectorySubmissionPageProps {
  soundEnabled: boolean;
}

// Every dofollow directory in the TopSAAS catalog, best domain rating first.
const OFFER_DIRECTORIES: DirectoryEntry[] = [...DIRECTORIES]
  .filter((d) => d.link === 'dofollow')
  .sort((a, b) => b.dr - a.dr);

const KIND_ORDER: DirectoryKind[] = ['saas', 'startup', 'ai', 'launch'];

const FREE_COUNT = OFFER_DIRECTORIES.filter((d) => d.price === 'free').length;
const FREEMIUM_COUNT = OFFER_DIRECTORIES.filter((d) => d.price === 'freemium').length;
const PAID_COUNT = OFFER_DIRECTORIES.filter((d) => d.price === 'paid').length;
const AVG_DR = Math.round(
  OFFER_DIRECTORIES.reduce((sum, d) => sum + d.dr, 0) / Math.max(1, OFFER_DIRECTORIES.length)
);
const KIND_COUNTS = KIND_ORDER.map((kind) => ({
  kind,
  label: DIRECTORY_KIND_LABELS[kind],
  count: OFFER_DIRECTORIES.filter((d) => d.kind === kind).length,
}));

const STEPS: { number: string; title: string; body: string; visual: React.ReactNode }[] = [
  {
    number: '01',
    title: 'Pick a plan.',
    body: '30 directories for $39, or 50 directories for $59. You pay once. There is no subscription.',
    visual: (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-md border border-neutral-200 bg-surface px-2 py-1 font-mono-num text-[11px] font-bold text-neutral-700">
          $39 · 30 dirs
        </span>
        <span className="rounded-md border border-blue-300 bg-blue-50 px-2 py-1 font-mono-num text-[11px] font-bold text-blue-gradient">
          $59 · 50 dirs
        </span>
      </div>
    ),
  },
  {
    number: '02',
    title: 'Send your product.',
    body: 'Give us your product URL and descriptions, or fill them with AI. We handle the rest.',
    visual: (
      <div className="flex items-center gap-2 rounded-md border border-neutral-200 bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-neutral-500">
        <Globe2 className="h-3.5 w-3.5 text-neutral-400" />
        <span>yourproduct.com</span>
      </div>
    ),
  },
  {
    number: '03',
    title: 'We submit by hand.',
    body: 'A real person fills every form and confirms every email. You get a screenshot for each submission.',
    visual: (
      <div className="flex items-center justify-between gap-2 rounded-md border border-neutral-200 bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-neutral-700">
        <span>SourceForge · form filled</span>
        <span className="inline-flex items-center gap-1 text-emerald-600">
          <Camera className="h-3.5 w-3.5" />
          <span>Proof</span>
        </span>
      </div>
    ),
  },
  {
    number: '04',
    title: 'Watch it go live.',
    body: 'We track every listing and email you when a directory approves your product.',
    visual: (
      <div className="flex items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Live
        </span>
        <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-bold text-blue-gradient">
          <Mail className="h-3 w-3" />
          Email sent
        </span>
      </div>
    ),
  },
];

const VALUE_CARDS: { icon: typeof Clock; title: string; body: string }[] = [
  {
    icon: Clock,
    title: 'Get your day back.',
    body: 'Filling 30 directory forms takes most of a day. We do the forms, the emails, and the follow-ups for you.',
  },
  {
    icon: ShieldCheck,
    title: 'Real people, not bots.',
    body: 'A person fills each form and confirms each email. Every submission comes with a screenshot as proof.',
  },
  {
    icon: ListChecks,
    title: 'You see every step.',
    body: 'Each directory has a status: queued, submitted, in review, live or declined. You get an email when it goes live.',
  },
];

const DIY_ROWS: { label: string; diy: string; us: string }[] = [
  { label: 'Time', diy: 'Most of a day', us: 'About 5 minutes to place your order' },
  { label: 'Writing', diy: 'Write a tagline and description for each site', us: 'We write every submission from your website' },
  { label: 'Emails', diy: 'Sign up and confirm each directory by hand', us: 'We handle the signups and confirmations' },
  { label: 'Follow-up', diy: 'Check each site yourself for weeks', us: 'We track every status and email you when it goes live' },
  { label: 'Proof', diy: 'No record of what was sent', us: 'A screenshot for every submission' },
];

const TRUST_POINTS: { icon: typeof ShieldCheck; title: string; body: string }[] = [
  {
    icon: Globe2,
    title: 'We run a directory ourselves.',
    body: 'TopSAAS is a product directory. We review submissions every day, so we know what directories look for.',
  },
  {
    icon: BarChart3,
    title: 'Our directory list is public.',
    body: `Every directory in your plan comes from our public list of ${OFFER_DIRECTORIES.length} dofollow directories, with domain rating, price, and link type for each one.`,
  },
  {
    icon: Camera,
    title: 'A person does every submission.',
    body: 'No bots and no fake accounts. You get a screenshot of each form we submit for you.',
  },
  {
    icon: FileText,
    title: 'We say what we cannot promise.',
    body: 'We do not promise a listing. Each directory decides. If we cannot submit a directory you paid for, you get a credit for another one.',
  },
];

const INCLUDED = [
  '30 or 50 hand-made submissions',
  'The highest-rated dofollow directories',
  'Screenshot proof for every form',
  'Directory emails handled for you',
  'Status tracked until the listing is live',
  'Badge wall instructions for your site',
  'A credit if we cannot submit a directory',
];

const FAQS = DIRECTORY_SUBMISSION_FAQS;

export const DirectorySubmissionPage: React.FC<DirectorySubmissionPageProps> = ({ soundEnabled }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const pricingRef = useRef<HTMLDivElement>(null);
  const howRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return applyPageSeo({
      ...directorySubmissionSeo(),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: 'TopSAAS Directory Submission',
        description:
          'Hand-made directory submissions for SaaS products. We submit your product to 30 or 50 dofollow directories, track every listing, and email you when it goes live.',
        provider: { '@type': 'Organization', name: 'TopSAAS', url: 'https://www.topsaas.space' },
        areaServed: 'Worldwide',
        offers: DIRECTORY_SUBMISSION_PLANS.map((p) => ({
          '@type': 'Offer',
          name: `${p.name}: ${p.count} directories`,
          price: (p.priceCents / 100).toFixed(2),
          priceCurrency: 'USD',
          description: `${p.count} hand-made directory submissions. One-time payment.`,
        })),
      },
      jsonLdId: 'directory-submission-jsonld',
    });
  }, []);

  const scrollTo = (ref: React.RefObject<HTMLDivElement | null>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openOrder = (id: DirectorySubmissionPlanId) => {
    playSound('click', soundEnabled);
    navigateTo(`/directory-submission/checkout?plan=${id}`);
  };

  return (
    <main className="font-submission mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      {/* ── Hero ── */}
      <section className="relative mt-0 overflow-hidden px-1 pb-1 pt-0 sm:mt-5 sm:pt-6" aria-label="Directory submission service">
        <GridPattern
          width={32}
          height={32}
          x={-1}
          y={-1}
          strokeDasharray="3 3"
          squares={[
            [4, 4],
            [5, 1],
            [8, 2],
            [5, 3],
            [5, 5],
            [10, 10],
            [12, 15],
          ]}
          className="[mask-image:radial-gradient(560px_circle_at_center,white,transparent)] inset-x-0 inset-y-[-30%] h-[200%] skew-y-12 fill-neutral-300/30 stroke-neutral-300/40"
        />
        <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center text-center sm:max-w-4xl">
          <h1 className="text-[26px] font-black leading-[1.12] tracking-tight text-neutral-950 min-[390px]:text-[30px] sm:text-5xl sm:leading-[1.1]">
            <span className="block whitespace-nowrap">We submit your product to</span>
            <span className="block whitespace-nowrap">
              <span className="text-blue-gradient">directories</span> for you.
            </span>
          </h1>
          <p className="mt-3.5 max-w-lg text-xs font-medium text-neutral-500 sm:text-sm">
            Directory submission takes hours of forms and emails. We do it by hand. Pick a plan, send your product URL,
            and we list your product on 30 or 50 dofollow directories.
          </p>
          <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                scrollTo(pricingRef);
              }}
              className="btn-primary btn-cta inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-[15px] font-bold text-white cursor-pointer sm:px-7 sm:py-3.5 sm:text-base"
            >
              <span>See plans</span>
              <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                scrollTo(howRef);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-surface px-5 py-2.5 text-sm font-bold text-neutral-800 shadow-2xs transition-colors hover:border-neutral-300 hover:bg-neutral-50 cursor-pointer"
            >
              <span>How it works</span>
            </button>
          </div>
          <p className="mt-4 text-xs font-medium text-neutral-500 sm:text-sm">
            <span className="font-bold text-neutral-950">{OFFER_DIRECTORIES.length} dofollow directories</span> ·{' '}
            <span className="font-bold text-neutral-950">30 or 50</span> per order · Hand-made with screenshot proof
          </p>
        </div>
      </section>

      {/* ── Stats ── */}
      <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: ListChecks, value: `${OFFER_DIRECTORIES.length}`, label: 'Dofollow directories' },
          { icon: Tag, value: '30 or 50', label: 'Directories per order' },
          { icon: Clock, value: '48h', label: 'First submissions' },
          { icon: ShieldCheck, value: '100%', label: 'Submitted by hand' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-neutral-200 bg-surface p-4">
            <stat.icon className="h-4 w-4 text-blue-gradient" />
            <p className="mt-2 font-mono-num text-xl font-black tracking-tight text-neutral-950">{stat.value}</p>
            <p className="mt-0.5 text-[11.5px] font-medium text-neutral-500">{stat.label}</p>
          </div>
        ))}
      </section>

      {/* ── What is directory submission ── */}
      <section className="mt-16 sm:mt-24">
        <div className="max-w-3xl">
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">The basics</p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
            What is directory submission?
          </h2>
          <p className="mt-3 text-sm font-medium leading-relaxed text-neutral-600 sm:text-[15px]">
            Directory submission is the work of adding your product to websites that collect tools for a specific
            audience. These are SaaS directories, startup lists, AI tool finders, and launch platforms.
          </p>
          <p className="mt-3 text-sm font-medium leading-relaxed text-neutral-600 sm:text-[15px]">
            Each approved listing usually gives you a link to your site. A dofollow link passes ranking signal to your
            site, which can help it rank higher in search over time. It also puts your product in front of people who
            already browse those lists for new tools.
          </p>
          <p className="mt-3 text-sm font-medium leading-relaxed text-neutral-600 sm:text-[15px]">
            The work is simple but slow. Each directory asks for its own signup, its own form, and usually an email
            confirmation. That is where we help.
          </p>
        </div>

        <div className="mt-7 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-5 sm:p-6">
          <p className="text-[11px] font-black uppercase tracking-wide text-neutral-500">
            Inside our dofollow list
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-neutral-200 bg-surface p-4">
              <p className="font-mono-num text-2xl font-black tracking-tight text-neutral-950">
                {OFFER_DIRECTORIES.length}
              </p>
              <p className="mt-0.5 text-[11.5px] font-medium text-neutral-500">Dofollow directories</p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-surface p-4">
              <p className="font-mono-num text-2xl font-black tracking-tight text-neutral-950">DR {AVG_DR}</p>
              <p className="mt-0.5 text-[11.5px] font-medium text-neutral-500">Average domain rating</p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-surface p-4">
              <p className="font-mono-num text-2xl font-black tracking-tight text-neutral-950">{FREE_COUNT}</p>
              <p className="mt-0.5 text-[11.5px] font-medium text-neutral-500">Free to submit</p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-surface p-4">
              <p className="font-mono-num text-2xl font-black tracking-tight text-neutral-950">
                {FREEMIUM_COUNT + PAID_COUNT}
              </p>
              <p className="mt-0.5 text-[11.5px] font-medium text-neutral-500">Optional paid or freemium</p>
            </div>
          </div>
          <div className="mt-5">
            <p className="text-[11px] font-black uppercase tracking-wide text-neutral-500">By directory type</p>
            <div className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">
              {KIND_COUNTS.map((k) => (
                <div key={k.kind} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 text-[11.5px] font-semibold text-neutral-700">{k.label}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200">
                    <div
                      className="h-full rounded-full bg-blue-gradient"
                      style={{ width: `${Math.round((k.count / OFFER_DIRECTORIES.length) * 100)}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right font-mono-num text-[11.5px] font-bold text-neutral-700">
                    {k.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-4 text-[11px] font-medium text-neutral-400">
            Numbers come from the public TopSAAS directory list.
          </p>
        </div>
      </section>

      {/* ── Why ── */}
      <section className="mt-16 sm:mt-24">
        <div className="max-w-2xl">
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Why use it</p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
            You built the product. We do the busywork.
          </h2>
        </div>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {VALUE_CARDS.map((card) => (
            <div key={card.title} className="rounded-2xl border border-neutral-200 bg-surface p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50">
                <card.icon className="h-4 w-4 text-blue-gradient" />
              </span>
              <h3 className="mt-3 text-[15px] font-black tracking-tight text-neutral-950">{card.title}</h3>
              <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-neutral-600">{card.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── How it works ── */}
      <section ref={howRef} id="how-it-works" className="mt-16 scroll-mt-24 sm:mt-24">
        <div className="max-w-2xl">
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">How it works</p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
            Four simple steps.
          </h2>
          <p className="mt-2 text-sm font-medium text-neutral-600">From your URL to a live listing.</p>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {STEPS.map((step) => (
            <div key={step.number} className="rounded-2xl border border-neutral-200 bg-surface p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 font-mono-num text-[11px] font-black text-blue-gradient">
                  {step.number}
                </span>
                <h3 className="text-[15px] font-black tracking-tight text-neutral-950">{step.title}</h3>
              </div>
              <p className="mt-2.5 text-[13px] font-medium leading-relaxed text-neutral-600">{step.body}</p>
              <div className="mt-4 rounded-lg border border-neutral-100 bg-neutral-50/80 p-2.5">{step.visual}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Pricing ── */}
      <section ref={pricingRef} id="pricing" className="mt-16 scroll-mt-24 sm:mt-24">
        <div className="max-w-2xl">
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Pricing</p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
            Two plans. One-time payment.
          </h2>
          <p className="mt-2 text-sm font-medium text-neutral-600">
            Pick the number of directories you want. No subscription, no hidden fees.
          </p>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {DIRECTORY_SUBMISSION_PLANS.map((p) => {
            const popular = !!p.popular;
            return (
              <div
                key={p.id}
                className={`relative flex flex-col rounded-2xl border bg-surface p-6 ${
                  popular ? 'border-blue-600 shadow-[0_0_0_1px_#2563eb]' : 'border-neutral-200'
                }`}
              >
                {popular && (
                  <span className="absolute -top-3 left-6 rounded-full bg-blue-gradient px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">
                    Best value
                  </span>
                )}
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black uppercase tracking-wide text-neutral-500">{p.name}</h3>
                  <span className="text-[11.5px] font-semibold text-neutral-500">{p.perDirectory} per directory</span>
                </div>
                <div className="mt-3 flex items-end gap-1.5">
                  <span className="text-4xl font-black tracking-tight text-neutral-950">{formatDirectoryPrice(p.priceCents)}</span>
                  <span className="pb-1 text-xs font-semibold text-neutral-500">one time</span>
                </div>
                <p className="mt-1 text-[13px] font-bold text-neutral-900">{p.count} directories</p>
                <p className="mt-2 text-[13px] font-medium leading-relaxed text-neutral-600">{p.blurb}</p>
                <ul className="mt-4 space-y-2 text-[12.5px] font-medium text-neutral-700">
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-gradient" />
                    <span>{p.count} hand-made directory submissions</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-gradient" />
                    <span>The top {p.count} dofollow directories by domain rating</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-gradient" />
                    <span>Screenshot proof and status tracking</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-gradient" />
                    <span>Email when each listing goes live</span>
                  </li>
                  {popular && (
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-gradient" />
                      <span>Priority in the submission queue</span>
                    </li>
                  )}
                </ul>
                <button
                  type="button"
                  onClick={() => openOrder(p.id)}
                  className="btn-primary btn-cta mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-[15px] font-bold text-white cursor-pointer"
                >
                  <span>Get {p.count} directories</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            );
          })}

        </div>

        <div className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-5 sm:p-6">
          <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wide text-neutral-500">
            <Layers className="h-3.5 w-3.5 text-blue-gradient" />
            Included in both plans
          </p>
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {INCLUDED.map((item) => (
              <li key={item} className="flex items-start gap-2 text-[12.5px] font-medium text-neutral-700">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-gradient" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-4 max-w-3xl text-[12px] font-medium leading-relaxed text-neutral-500">
          One-time payment. First submissions within 48 business hours. Each directory decides whether and when it lists
          you. If we cannot submit a directory you paid for, you get a credit for another one.
        </p>
      </section>

      {/* ── Do it yourself vs us ── */}
      <section className="mt-16 sm:mt-24">
        <div className="max-w-2xl">
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Compare</p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
            Do it yourself, or hand it to us.
          </h2>
        </div>
        <div className="mt-6 overflow-hidden rounded-2xl border border-neutral-200 bg-surface">
          <div className="hidden grid-cols-[140px_1fr_1fr] border-b border-neutral-200 bg-neutral-50 text-[11px] font-black uppercase tracking-wide text-neutral-500 sm:grid">
            <div className="px-4 py-3" />
            <div className="px-4 py-3">Do it yourself</div>
            <div className="border-l border-neutral-200 bg-blue-50/50 px-4 py-3 text-blue-gradient">With TopSAAS</div>
          </div>
          <div className="divide-y divide-neutral-100">
            {DIY_ROWS.map((row) => (
              <div key={row.label} className="grid gap-2 px-4 py-3.5 sm:grid-cols-[140px_1fr_1fr] sm:gap-0 sm:px-0">
                <div className="text-[11px] font-black uppercase tracking-wide text-neutral-400 sm:px-4">
                  {row.label}
                </div>
                <div className="text-[13px] font-medium text-neutral-500 sm:px-4">{row.diy}</div>
                <div className="flex items-start gap-2 border-neutral-200 text-[13px] font-semibold text-neutral-900 sm:border-l sm:bg-blue-50/30 sm:px-4">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-gradient" />
                  <span>{row.us}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Where we submit ── */}
      <section className="mt-16 sm:mt-24">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Where we submit</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
              Real directories. Real dofollow links.
            </h2>
            <p className="mt-2 text-sm font-medium text-neutral-600">
              We submit to the best dofollow directories from our list, sorted by domain rating. Here are the top 12.
            </p>
          </div>
          <a
            href="/product-directory"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              navigateTo('/product-directory');
            }}
            className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-bold text-blue-gradient hover:text-blue-gradient"
          >
            <span>Browse all {OFFER_DIRECTORIES.length} dofollow directories</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border border-neutral-200 bg-surface">
          <div className="divide-y divide-neutral-100 sm:grid sm:grid-cols-2 sm:divide-y-0">
            {OFFER_DIRECTORIES.slice(0, 12).map((d) => (
              <a
                key={d.slug}
                href={`/product-directory/${d.slug}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  navigateTo(`/product-directory/${d.slug}`);
                }}
                className="flex items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3 transition-colors last:border-b-0 hover:bg-neutral-50 sm:grid sm:grid-cols-[1fr_70px]"
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[13px] font-bold text-neutral-950">
                    <span className="truncate">{d.name}</span>
                    <ArrowUpRight className="h-3 w-3 shrink-0 text-neutral-300" />
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-neutral-500">
                    <span>{DIRECTORY_KIND_LABELS[d.kind]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{DIRECTORY_PRICE_LABELS[d.price]}</span>
                  </span>
                </span>
                <span className="shrink-0 text-right font-mono-num text-xs font-black text-neutral-800">
                  DR {d.dr}
                </span>
              </a>
            ))}
          </div>
        </div>
        <p className="mt-2.5 text-[11px] font-medium text-neutral-400">
          Domain Rating from Ahrefs. Prices and link types are checked regularly by the TopSAAS team.
        </p>
      </section>

      {/* ── Badge wall ── */}
      <section className="mt-16 sm:mt-24">
        <div className="max-w-3xl">
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Badge wall</p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
            Every badge. One tidy line.
          </h2>
          <p className="mt-3 text-sm font-medium leading-relaxed text-neutral-600 sm:text-[15px]">
            Some directories list you for free when their badge is on your site. The badge wall holds all of them in one
            block in your footer. We tell you exactly what to paste.
          </p>
          <ul className="mt-5 space-y-2.5 text-[13px] font-medium text-neutral-700">
            {[
              'Official badges with each directory’s own image and link',
              'One block in your HTML, right where directory bots look',
              'We tell you which badges to add and which to remove',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-gradient" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl border border-neutral-200 bg-ink-950 shadow-2xs">
          <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
            <Code2 className="h-3.5 w-3.5 text-neutral-400" />
            <span className="text-[11px] font-bold text-neutral-400">footer.html</span>
          </div>
          <pre className="overflow-x-auto p-4 text-[11.5px] leading-relaxed text-neutral-300">
            <code>{`<footer>
  <!-- Badge wall by TopSAAS -->
  <div class="badge-wall">
    <a href="https://fazier.com">
      <img src="/badges/fazier.svg" alt="Featured on Fazier" />
    </a>
    <a href="https://startupfa.me">
      <img src="/badges/startup-fame.svg" alt="Featured on Startup Fame" />
    </a>
  </div>
</footer>`}</code>
          </pre>
        </div>
      </section>

      {/* ── Trust ── */}
      <section className="mt-16 sm:mt-24">
        <div className="max-w-2xl">
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Why trust us</p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
            Clear work. Clear rules. Clear proof.
          </h2>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {TRUST_POINTS.map((point) => (
            <div key={point.title} className="rounded-2xl border border-neutral-200 bg-surface p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50">
                  <point.icon className="h-4 w-4 text-blue-gradient" />
                </span>
                <div>
                  <h3 className="text-[14px] font-black tracking-tight text-neutral-950">{point.title}</h3>
                  <p className="mt-1.5 text-[12.5px] font-medium leading-relaxed text-neutral-600">{point.body}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-5 sm:flex-row sm:items-center">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-neutral-500 ring-1 ring-neutral-200">
            <Quote className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[13px] font-semibold text-neutral-800">
              “We built TopSAAS because directory submission took too long. Now we do the work for other founders, the
              same way we would do it for ourselves.”
            </p>
            <p className="mt-1 text-[11.5px] font-bold text-neutral-500">The TopSAAS team</p>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="mt-16 sm:mt-24">
        <div className="max-w-2xl">
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">FAQ</p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">Straight answers.</h2>
        </div>
        <div className="mt-6 max-w-3xl divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-surface">
          {FAQS.map((faq, index) => {
            const open = openFaq === index;
            return (
              <div key={faq.q}>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setOpenFaq(open ? null : index);
                  }}
                  aria-expanded={open}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer"
                >
                  <span className="text-sm font-bold text-neutral-950">{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-neutral-400 transition-transform ${open ? 'rotate-180' : ''}`}
                  />
                </button>
                {open && (
                  <p className="px-5 pb-4 text-[13px] font-medium leading-relaxed text-neutral-600">{faq.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="mt-16 rounded-2xl bg-ink-950 px-6 py-12 text-center text-white sm:mt-24 sm:px-10">
        <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Ready to get listed?</h2>
        <p className="mx-auto mt-2 max-w-md text-sm font-medium text-neutral-300">
          Pick a plan. We start on your submissions within 48 business hours.
        </p>
        <button
          type="button"
          onClick={() => {
            playSound('click', soundEnabled);
            scrollTo(pricingRef);
          }}
          className="btn-primary btn-cta mt-6 inline-flex items-center justify-center gap-2 rounded-xl px-7 py-3.5 text-base font-bold text-white cursor-pointer"
        >
          <Send className="h-4 w-4" />
          <span>See plans</span>
        </button>
        <p className="mt-4 text-[11.5px] font-medium text-neutral-400">
          30 directories for $39 · 50 directories for $59 · One-time payment
        </p>
      </section>

    </main>
  );
};
