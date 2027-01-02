import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bot,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  Copy,
  FileText,
  Globe2,
  Layers,
  ListChecks,
  Mail,
  Quote,
  Rocket,
  Send,
  ShieldCheck,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { GridPattern } from '@/components/ui/grid-pattern';
import { BorderBeam } from './BorderBeam';
import { applyPageSeo } from '../utils/pageSeo';
import { directorySubmissionSeo } from '../utils/coreSeo';
import { getWebsiteFavicon } from '../utils/logo';
import {
  DIRECTORIES,
  DIRECTORY_KIND_LABELS,
  DIRECTORY_PRICE_LABELS,
  formatMonthlyVisits,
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

// Every dofollow directory in the TopSAAS catalog, highest domain rating first.
const OFFER_DIRECTORIES: DirectoryEntry[] = [...DIRECTORIES]
  .filter((d) => d.link === 'dofollow')
  .sort((a, b) => b.dr - a.dr);

const KIND_ORDER: DirectoryKind[] = ['saas', 'startup', 'ai', 'launch'];

const FREE_COUNT = OFFER_DIRECTORIES.filter((d) => d.price === 'free').length;
const PAID_OR_FREEMIUM_COUNT = OFFER_DIRECTORIES.filter((d) => d.price !== 'free').length;
const AVG_DR = Math.round(
  OFFER_DIRECTORIES.reduce((sum, d) => sum + d.dr, 0) / Math.max(1, OFFER_DIRECTORIES.length)
);
const KIND_COUNTS = KIND_ORDER.map((kind) => ({
  kind,
  label: DIRECTORY_KIND_LABELS[kind],
  count: OFFER_DIRECTORIES.filter((d) => d.kind === kind).length,
}));

const TRACKER_STATUSES: Array<{
  label: string;
  dotClass: string;
  pillClass: string;
}> = [
  {
    label: 'Live',
    dotClass: 'bg-emerald-500',
    pillClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  {
    label: 'Live',
    dotClass: 'bg-emerald-500',
    pillClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  {
    label: 'In review',
    dotClass: 'bg-amber-500',
    pillClass: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  {
    label: 'Submitted',
    dotClass: 'bg-blue-500',
    pillClass: 'border-blue-200 bg-blue-50 text-blue-700',
  },
];

const AUDIENCE_CARDS: {
  icon: typeof TrendingUp;
  eyebrow: string;
  title: string;
  body: string;
  outcome: string;
}[] = [
  {
    icon: TrendingUp,
    eyebrow: 'Early-stage SaaS',
    title: 'Build domain authority faster',
    body: 'New domains struggle to rank landing pages and comparison posts. A clean wave of high-DR dofollow directory links gives search engines real trust signals.',
    outcome: 'Stronger DR foundation for SEO',
  },
  {
    icon: Rocket,
    eyebrow: 'Indie hackers',
    title: 'Spend launch week shipping',
    body: 'Submitting to 50 to 150 sites means dozens of accounts, tailored descriptions, image uploads, and confirmation emails. Hand the entire checklist off in 5 minutes.',
    outcome: 'Save 10 to 20 hours per launch',
  },
  {
    icon: Bot,
    eyebrow: 'AI & micro-SaaS tools',
    title: 'Show up where buyers search',
    body: 'Place your product on curated SaaS, startup, and AI tool directories that both software buyers and modern search engines pull recommendations from.',
    outcome: 'Consistent listings across top lists',
  },
];

const STEPS: { number: string; title: string; body: string; visual: React.ReactNode }[] = [
  {
    number: '01',
    title: 'Choose a plan',
    body: 'Pick 50 ($99), 100 ($179), or 150 ($349) directories. One-time payment with no subscription or auto-renewal.',
    visual: (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-lg border border-neutral-200 bg-surface px-2 py-1 font-mono-num text-[10.5px] font-bold text-neutral-700 shadow-2xs">
          $99 · 50
        </span>
        <span className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 font-mono-num text-[10.5px] font-bold text-blue-gradient shadow-2xs">
          $179 · 100
        </span>
        <span className="rounded-lg border border-neutral-200 bg-surface px-2 py-1 font-mono-num text-[10.5px] font-bold text-neutral-700 shadow-2xs">
          $349 · 150
        </span>
      </div>
    ),
  },
  {
    number: '02',
    title: 'Share your URL',
    body: 'Send your website and product notes, or auto-draft descriptions with AI in under 5 minutes.',
    visual: (
      <div className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-neutral-600 shadow-2xs">
        <Globe2 className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
        <span className="truncate">https://yourproduct.com</span>
      </div>
    ),
  },
  {
    number: '03',
    title: 'Manual submission',
    body: 'A real person fills every form, verifies every email, and captures a screenshot as proof.',
    visual: (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-neutral-700 shadow-2xs">
        <span className="truncate">SourceForge · done</span>
        <span className="inline-flex shrink-0 items-center gap-1 font-bold text-emerald-600">
          <Camera className="h-3 w-3" />
          <span>Proof</span>
        </span>
      </div>
    ),
  },
  {
    number: '04',
    title: 'Track live links',
    body: 'Monitor status from queued to live. You receive an email every time a listing is approved.',
    visual: (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Live
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-bold text-blue-gradient">
          <Mail className="h-3 w-3" />
          Alert sent
        </span>
      </div>
    ),
  },
];

const DIY_ROWS: { label: string; diy: string; us: string }[] = [
  { label: 'Time spent', diy: 'Roughly 10 to 20 hours of manual work', us: 'About 5 minutes to submit your order' },
  { label: 'Pacing & safety', diy: 'Rushed blasts that look unnatural to search engines', us: 'Steady 14 to 21 day natural drip-feed pacing' },
  { label: 'Descriptions', diy: 'Rewrite taglines and blurbs for each site', us: 'Tailored from your product site for every listing' },
  { label: 'Accounts & email', diy: 'Create logins and confirm dozens of emails', us: 'Signups and verification emails handled for you' },
  { label: 'Follow-ups', diy: 'Check each directory manually for weeks', us: 'Live portal tracker with email alerts when live' },
  { label: 'Verification', diy: 'Easy to lose track of what was submitted', us: 'Screenshot proof attached to every submission' },
  { label: 'Closed sites', diy: 'Waste time hitting dead or paused forms', us: 'Replaced with another active dofollow directory' },
];

const TRUST_POINTS: { icon: typeof ShieldCheck; title: string; body: string }[] = [
  {
    icon: Globe2,
    title: 'Built by a directory team',
    body: 'TopSAAS is a live software directory. We review founder launches daily, so we know exactly what editors look for in clean submissions.',
  },
  {
    icon: BarChart3,
    title: 'Fully public directory list',
    body: `Every submission target comes from our public catalog of ${OFFER_DIRECTORIES.length} dofollow directories, with Ahrefs DR, pricing, and link type visible up front.`,
  },
  {
    icon: Camera,
    title: 'Screenshot proof on every site',
    body: 'Zero black-box spreadsheets or bots. A real person fills each form and saves a screenshot confirming the submission.',
  },
  {
    icon: FileText,
    title: 'Clear expectations and policy',
    body: 'Each directory decides whether and when to publish. If we cannot submit a directory you paid for, you get a credit for another active listing.',
  },
];

const INCLUDED = [
  '50, 100, or 150 hand-made submissions',
  'Natural 14 to 21 day drip-feed pacing',
  'Highest-DR dofollow directories first',
  'Screenshot proof for every form',
  'Private live portal at portal.topsaas.space',
  'Verification emails handled for you',
  'Footer badge wall setup snippet',
  'Replacement credit for closed sites',
  'Email notification on approvals',
];

const BADGE_WALL_SNIPPET = `<footer>
  <!-- Badge wall by TopSAAS -->
  <div class="badge-wall">
    <a href="https://fazier.com">
      <img src="/badges/fazier.svg" alt="Featured on Fazier" />
    </a>
    <a href="https://startupfa.me">
      <img src="/badges/startup-fame.svg" alt="Featured on Startup Fame" />
    </a>
  </div>
</footer>`;

const HERO_DISCOVERY_LOGOS: {
  name: string;
  tilt: string;
  render: () => React.ReactNode;
}[] = [
  {
    name: 'Google',
    tilt: '-rotate-3',
    render: () => (
      <svg viewBox="0 0 24 24" className="h-10 w-10 sm:h-11 sm:w-11" aria-hidden="true">
        <path fill="#4285F4" d="M21.8 12.23c0-.7-.06-1.4-.19-2.07H12v3.92h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.49Z" />
        <path fill="#34A853" d="M12 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A9.99 9.99 0 0 0 12 22Z" />
        <path fill="#FBBC05" d="M6.3 13.76A5.99 5.99 0 0 1 6 12c0-.61.11-1.2.3-1.76V7.6H2.89A9.99 9.99 0 0 0 2 12c0 1.61.39 3.14 1.07 4.4l3.23-2.64Z" />
        <path fill="#EA4335" d="M12 6.04c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 2.99 14.75 2 12 2A9.99 9.99 0 0 0 2.89 7.6l3.41 2.64C7.1 7.83 9.35 6.04 12 6.04Z" />
      </svg>
    ),
  },
  {
    name: 'Bing',
    tilt: 'rotate-2',
    render: () => (
      <svg viewBox="0 0 24 24" className="h-10 w-10 sm:h-11 sm:w-11" aria-hidden="true">
        <defs>
          <linearGradient id="dir-hero-bing-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00C4CC" />
            <stop offset="55%" stopColor="#0078D4" />
            <stop offset="100%" stopColor="#1B56B8" />
          </linearGradient>
        </defs>
        <path
          fill="url(#dir-hero-bing-grad)"
          d="M4.842.005a.966.966 0 01.604.142l2.62 1.813c.369.256.492.352.637.496.471.47.752 1.09.797 1.765l.008.847.003 1.441.004 13.002.144-.094 7.015-4.353.015.003.029.01c-.398-.17-.893-.339-1.655-.566l-.484-.146c-.584-.18-.71-.238-.921-.38a2.009 2.009 0 01-.37-.312 2.172 2.172 0 01-.41-.592L11.32 9.063c-.166-.444-.166-.49-.156-.63a.92.92 0 01.806-.864l.094-.01c.044-.005.22.023.29.044l.052.021c.06.026.16.075.313.154l3.63 1.908a6.626 6.626 0 013.292 4.531c.194.99.159 2.037-.102 3.012-.216.805-.639 1.694-1.054 2.213l-.08.099-.047.05c-.01.01-.013.01-.01.002l.043-.074-.072.114c-.011.031-.233.28-.38.425l-.17.161c-.22.202-.431.36-.832.62L13.544 23c-.941.6-1.86.912-2.913.992-.23.018-.854.008-1.074-.017a6.31 6.31 0 01-1.658-.412c-1.854-.738-3.223-2.288-3.705-4.195a8.077 8.077 0 01-.121-.57l-.046-.325a1.123 1.123 0 01-.014-.168l-.006-.029L4 11.617 4.01.866a.981.981 0 01.007-.111.943.943 0 01.825-.75z"
        />
      </svg>
    ),
  },
  {
    name: 'Claude',
    tilt: 'rotate-3',
    render: () => (
      <svg viewBox="0 0 24 24" className="h-10 w-10 fill-[#D97757] sm:h-11 sm:w-11" aria-hidden="true">
        <path d="m4.714 15.956l4.718-2.648l.079-.23l-.08-.128h-.23l-.79-.048l-2.695-.073l-2.337-.097l-2.265-.122l-.57-.121l-.535-.704l.055-.353l.48-.321l.685.06l1.518.104l2.277.157l1.651.098l2.447.255h.389l.054-.158l-.133-.097l-.103-.098l-2.356-1.596l-2.55-1.688l-1.336-.972l-.722-.491L2 6.223l-.158-1.008l.656-.722l.88.06l.224.061l.893.686l1.906 1.476l2.49 1.833l.364.304l.146-.104l.018-.072l-.164-.274l-1.354-2.446l-1.445-2.49l-.644-1.032l-.17-.619a3 3 0 0 1-.103-.729L6.287.133L6.7 0l.995.134l.42.364l.619 1.415L9.735 4.14l1.555 3.03l.455.898l.243.832l.09.255h.159V9.01l.127-1.706l.237-2.095l.23-2.695l.08-.76l.376-.91l.747-.492l.583.28l.48.685l-.067.444l-.286 1.851l-.558 2.903l-.365 1.942h.213l.243-.242l.983-1.306l1.652-2.064l.728-.82l.85-.904l.547-.431h1.032l.759 1.129l-.34 1.166l-1.063 1.347l-.88 1.142l-1.263 1.7l-.79 1.36l.074.11l.188-.02l2.853-.606l1.542-.28l1.84-.315l.832.388l.09.395l-.327.807l-1.967.486l-2.307.462l-3.436.813l-.043.03l.049.061l1.548.146l.662.036h1.62l3.018.225l.79.522l.473.638l-.08.485l-1.213.62l-1.64-.389l-3.825-.91l-1.31-.329h-.183v.11l1.093 1.068l2.003 1.81l2.508 2.33l.127.578l-.321.455l-.34-.049l-2.204-1.657l-.85-.747l-1.925-1.62h-.127v.17l.443.649l2.343 3.521l.122 1.08l-.17.353l-.607.213l-.668-.122l-1.372-1.924l-1.415-2.168l-1.141-1.943l-.14.08l-.674 7.254l-.316.37l-.728.28l-.607-.461l-.322-.747l.322-1.476l.388-1.924l.316-1.53l.285-1.9l.17-.632l-.012-.042l-.14.018l-1.432 1.967l-2.18 2.945l-1.724 1.845l-.413.164l-.716-.37l.066-.662l.401-.589l2.386-3.036l1.439-1.882l.929-1.086l-.006-.158h-.055L4.138 18.56l-1.13.146l-.485-.456l.06-.746l.231-.243l1.907-1.312Z" />
      </svg>
    ),
  },
  {
    name: 'ChatGPT',
    tilt: '-rotate-2',
    render: () => (
      <svg viewBox="0 0 24 24" className="h-10 w-10 fill-neutral-950 sm:h-11 sm:w-11" aria-hidden="true">
        <path d="M22.282 9.821a6 6 0 0 0-.516-4.91a6.05 6.05 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a6 6 0 0 0-3.998 2.9a6.05 6.05 0 0 0 .743 7.097a5.98 5.98 0 0 0 .51 4.911a6.05 6.05 0 0 0 6.515 2.9A6 6 0 0 0 13.26 24a6.06 6.06 0 0 0 5.772-4.206a6 6 0 0 0 3.997-2.9a6.06 6.06 0 0 0-.747-7.073M13.26 22.43a4.48 4.48 0 0 1-2.876-1.04l.141-.081l4.779-2.758a.8.8 0 0 0 .392-.681v-6.737l2.02 1.168a.07.07 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494M3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085l4.783 2.759a.77.77 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646M2.34 7.896a4.5 4.5 0 0 1 2.366-1.973V11.6a.77.77 0 0 0 .388.677l5.815 3.354l-2.02 1.168a.08.08 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.08.08 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667m2.01-3.023l-.141-.085l-4.774-2.782a.78.78 0 0 0-.785 0L9.409 9.23V6.897a.07.07 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.8.8 0 0 0-.393.681zm1.097-2.365l2.602-1.5l2.607 1.5v2.999l-2.597 1.5l-2.607-1.5Z" />
      </svg>
    ),
  },
  {
    name: 'Perplexity',
    tilt: 'rotate-3',
    render: () => (
      <svg viewBox="0 0 24 24" className="h-10 w-10 fill-[#20808D] sm:h-11 sm:w-11" aria-hidden="true">
        <path d="M11.4883 16.6631L6.48828 21.668V15.915H4.33789V7.75293H6.48828V2.03027L11.4883 7.0332V2H12.4883V7.05762L17.5117 2.03027V7.75293H19.6621V15.915H17.5117V21.668L12.4883 16.6387V22H11.4883V16.6631ZM7.48828 13.4756V19.252L11.4883 15.249V9.47266L7.48828 13.4756ZM12.5 15.2363L16.5117 19.252L16.5107 13.4746L12.5 9.45996V15.2363ZM13.208 8.75391L17.5117 13.0615V14.915H18.6621V8.75293L13.208 8.75391ZM5.33789 14.915H6.48828V13.0615L10.793 8.75391L5.33789 8.75293V14.915ZM13.208 7.75293H16.5117V4.44531L13.208 7.75293ZM7.48828 7.75293H10.793L7.48828 4.44434V7.75293Z" />
      </svg>
    ),
  },
  {
    name: 'Gemini',
    tilt: '-rotate-3',
    render: () => (
      <svg viewBox="0 0 24 24" className="h-10 w-10 sm:h-11 sm:w-11" aria-hidden="true">
        <defs>
          <linearGradient id="dir-hero-gemini-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4E79F6" />
            <stop offset="45%" stopColor="#34A853" />
            <stop offset="80%" stopColor="#FBBC05" />
            <stop offset="100%" stopColor="#EA4335" />
          </linearGradient>
        </defs>
        <path fill="url(#dir-hero-gemini-grad)" d="M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68q.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58a12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68q-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96q2.19.93 3.81 2.55t2.55 3.81" />
      </svg>
    ),
  },
  {
    name: 'Grok',
    tilt: 'rotate-2',
    render: () => (
      <svg viewBox="0 0 24 24" className="h-10 w-10 fill-neutral-950 sm:h-11 sm:w-11" fillRule="evenodd" aria-hidden="true">
        <path d="M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815" />
      </svg>
    ),
  },
];

const FAQS = DIRECTORY_SUBMISSION_FAQS;

const DirectoryFavicon: React.FC<{ url: string; name: string; className?: string }> = ({
  url,
  name,
  className = 'h-7 w-7',
}) => {
  const [failed, setFailed] = useState(false);
  const src = getWebsiteFavicon(url);

  if (!src || failed) {
    return (
      <span
        className={`flex shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-100 text-[11px] font-black text-neutral-500 ${className}`}
      >
        {name.slice(0, 1)}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      width={28}
      height={28}
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-lg border border-neutral-200 bg-surface object-contain p-1 ${className}`}
    />
  );
};

export const DirectorySubmissionPage: React.FC<DirectorySubmissionPageProps> = ({ soundEnabled }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [selectedKind, setSelectedKind] = useState<'all' | DirectoryKind>('all');
  const pricingRef = useRef<HTMLDivElement>(null);
  const catalogRef = useRef<HTMLDivElement>(null);
  const howRef = useRef<HTMLDivElement>(null);

  const previewDirs = OFFER_DIRECTORIES.slice(0, 5);
  const marqueeDirs = OFFER_DIRECTORIES.slice(0, 12);

  // Real DR bucket counts from the public dofollow directory catalog
  const drBuckets = useMemo(() => {
    const b = [
      { label: 'DR 80+', count: OFFER_DIRECTORIES.filter((d) => d.dr >= 80).length },
      { label: 'DR 60 to 79', count: OFFER_DIRECTORIES.filter((d) => d.dr >= 60 && d.dr < 80).length },
      { label: 'DR 40 to 59', count: OFFER_DIRECTORIES.filter((d) => d.dr >= 40 && d.dr < 60).length },
      { label: 'DR under 40', count: OFFER_DIRECTORIES.filter((d) => d.dr < 40).length },
    ];
    const peak = Math.max(1, ...b.map((x) => x.count));
    return b.map((x) => ({ ...x, pct: Math.round((x.count / peak) * 100) }));
  }, []);

  const visibleDirectories = useMemo(() => {
    const base =
      selectedKind === 'all'
        ? OFFER_DIRECTORIES
        : OFFER_DIRECTORIES.filter((d) => d.kind === selectedKind);
    return base.slice(0, 12);
  }, [selectedKind]);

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

  const handleCopySnippet = async () => {
    playSound('click', soundEnabled);
    try {
      await navigator.clipboard.writeText(BADGE_WALL_SNIPPET);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 2000);
    } catch {}
  };

  return (
    <main className="font-submission w-full overflow-x-clip">
      {/* ── Hero (Action + Pain-Point Headline, Tilted Discovery Logos, Dual Pill CTAs) ── */}
      <section
        className="relative overflow-hidden border-b border-neutral-200/80 bg-surface"
        aria-label="Directory submission service"
      >
        <GridPattern
          width={36}
          height={36}
          x={-1}
          y={-1}
          strokeDasharray="3 3"
          squares={[
            [4, 2],
            [8, 1],
            [12, 3],
            [6, 5],
            [14, 4],
            [10, 7],
            [16, 6],
            [3, 8],
          ]}
          className="[mask-image:radial-gradient(820px_circle_at_50%_26%,white,transparent)] inset-0 h-full w-full fill-neutral-300/20 stroke-neutral-300/40"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-12 pt-14 sm:px-6 sm:pb-16 sm:pt-20 lg:pt-24">
          <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
            <h1 className="text-[38px] font-black leading-[1.06] tracking-[-0.035em] text-neutral-950 sm:text-6xl lg:text-[72px]">
              Stop Filling 50 Forms.
              <span className="mt-1 block">
                Get Discovered{' '}
                <span className="font-serif italic font-normal text-blue-gradient pr-1.5">
                  Everywhere.
                </span>
              </span>
            </h1>

            <p className="mt-6 max-w-2xl text-[16px] font-medium leading-relaxed text-neutral-500 sm:text-[19px]">
              We submit your SaaS by hand to{' '}
              <span className="font-semibold text-neutral-800">{OFFER_DIRECTORIES.length}+ dofollow directories</span>{' '}
              so you win real{' '}
              <span className="font-semibold text-neutral-800">backlinks</span>,{' '}
              <span className="font-semibold text-neutral-800">SEO</span>, and{' '}
              <span className="font-semibold text-neutral-800">AI discovery</span>{' '}
              without losing launch week.
            </p>

            {/* Official Search & AI Discovery Logos (frameless, larger, pulsing) */}
            <style>{`
              @keyframes heroLogoPulse {
                0%, 100% { transform: scale(1); opacity: 0.78; }
                50% { transform: scale(1.12); opacity: 1; }
              }
              .hero-logo-pulse {
                animation: heroLogoPulse 2.8s ease-in-out infinite;
                will-change: transform, opacity;
              }
              @media (prefers-reduced-motion: reduce) {
                .hero-logo-pulse { animation: none; opacity: 1; }
              }
            `}</style>
            <div
              className="mt-9 flex flex-wrap items-center justify-center gap-6 sm:gap-9"
              aria-label="Google, Bing, Claude, ChatGPT, Perplexity, Gemini, and Grok"
            >
              {HERO_DISCOVERY_LOGOS.map((logo, idx) => (
                <div
                  key={logo.name}
                  title={logo.name}
                  className={`flex items-center justify-center transition-transform duration-200 hover:-translate-y-1 hover:rotate-0 hover:scale-110 ${logo.tilt}`}
                >
                  <div
                    className="hero-logo-pulse flex items-center justify-center"
                    style={{ animationDelay: `${idx * 0.28}s` }}
                  >
                    {logo.render()}
                  </div>
                </div>
              ))}
            </div>

            {/* Dual Pill CTAs */}
            <div className="mt-9 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row sm:gap-4">
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  scrollTo(howRef);
                }}
                className="inline-flex h-13 w-full items-center justify-center rounded-full border border-neutral-200 bg-surface px-8 text-[15px] font-bold text-neutral-900 shadow-[0_4px_14px_rgba(15,23,42,0.05)] transition-all hover:-translate-y-0.5 hover:border-neutral-300 hover:bg-neutral-100 cursor-pointer sm:w-auto"
              >
                See How It Works
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  scrollTo(pricingRef);
                }}
                className="btn-primary btn-cta inline-flex h-13 w-full items-center justify-center gap-2 rounded-full px-8 text-[15px] font-bold text-white shadow-[0_10px_28px_rgba(37,99,235,0.28)] transition-all hover:-translate-y-0.5 cursor-pointer sm:w-auto"
              >
                <span>Get Listed Now</span>
                <ArrowUpRight className="h-4 w-4 stroke-[2.4]" />
              </button>
            </div>

            {/* Honest Social Proof Row */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm font-medium text-neutral-500">
              <div className="flex -space-x-2">
                {OFFER_DIRECTORIES.slice(0, 6).map((d) => (
                  <DirectoryFavicon
                    key={d.slug}
                    url={d.siteUrl}
                    name={d.name}
                    className="h-8 w-8 rounded-full border-2 border-surface bg-white p-1 shadow-2xs"
                  />
                ))}
              </div>
              <span>
                Trusted by <strong className="font-bold text-neutral-900">570+ founders</strong> on TopSAAS
              </span>
              <span className="hidden text-neutral-300 sm:inline">·</span>
              <a
                href={
                  typeof window !== 'undefined' &&
                  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
                    ? '/directory-submission/dashboard'
                    : 'https://portal.topsaas.space'
                }
                onClick={(e) => {
                  const isLocal =
                    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
                  if (!isLocal) return;
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  playSound('click', soundEnabled);
                  navigateTo('/directory-submission/dashboard');
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-neutral-800 hover:underline"
              >
                <span>Track an order</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* ── Widescreen Client Workspace Stage ── */}
          <div className="relative mx-auto mt-12 max-w-5xl sm:mt-14">
            {/* Soft floating frame */}
            <div className="rounded-[24px] bg-neutral-100 p-1.5 sm:rounded-[28px] sm:p-2">
              <div className="overflow-hidden rounded-[20px] border border-neutral-200/90 bg-surface sm:rounded-[22px]">
                {/* App window top bar */}
                <div className="flex items-center justify-between gap-3 border-b border-neutral-200/80 bg-neutral-100/50 px-4 py-2.5 sm:px-5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
                      <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                      <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                      <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                    </div>
                    <span className="truncate rounded-md border border-neutral-200/80 bg-surface px-2.5 py-0.5 font-mono-num text-[11px] font-medium text-neutral-500">
                      topsaas.space/directory-submission/dashboard
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="hidden rounded-md bg-neutral-200/70 px-2 py-0.5 text-[10.5px] font-semibold text-neutral-700 sm:inline">
                      Growth Plan
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      38 / 50 active
                    </span>
                  </div>
                </div>

                {/* Inner 2-column dashboard preview */}
                <div className="grid divide-y divide-neutral-200/80 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
                  {/* Left: Live Directory Queue */}
                  <div className="lg:col-span-7">
                    <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-2.5 sm:px-5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                        Submission queue preview
                      </span>
                      <span className="font-mono-num text-[11px] font-semibold text-neutral-600">
                        76% complete
                      </span>
                    </div>
                    <div className="divide-y divide-neutral-100">
                      {previewDirs.map((dir, i) => {
                        const st = TRACKER_STATUSES[i % TRACKER_STATUSES.length];
                        return (
                          <div
                            key={dir.slug}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <DirectoryFavicon url={dir.siteUrl} name={dir.name} className="h-7 w-7" />
                              <div className="min-w-0">
                                <p className="truncate text-[12.5px] font-semibold text-neutral-950">
                                  {dir.name}
                                </p>
                                <p className="truncate text-[11px] text-neutral-500">
                                  {DIRECTORY_KIND_LABELS[dir.kind]} · Dofollow
                                </p>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2.5">
                              <span className="hidden rounded bg-neutral-100 px-1.5 py-0.5 font-mono-num text-[10.5px] font-semibold text-neutral-700 sm:inline">
                                DR {dir.dr}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${st.pillClass}`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${st.dotClass}`} />
                                {st.label}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: Real DR Breakdown & Deliverable Proof */}
                  <div className="flex flex-col justify-between bg-neutral-100/35 p-4 sm:p-5 lg:col-span-5">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                          Catalog DR breakdown
                        </span>
                        <span className="font-mono-num text-[11px] font-semibold text-neutral-700">
                          Avg DR {AVG_DR}
                        </span>
                      </div>
                      <div className="mt-4 space-y-2.5">
                        {drBuckets.map((b) => (
                          <div key={b.label} className="flex items-center gap-3 text-[11.5px]">
                            <span className="w-24 shrink-0 font-medium text-neutral-600">{b.label}</span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-200/70">
                              <div
                                className="h-full rounded-full bg-blue-gradient"
                                style={{ width: `${Math.max(8, b.pct)}%` }}
                              />
                            </div>
                            <span className="w-7 shrink-0 text-right font-mono-num font-semibold text-neutral-800">
                              {b.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Mini proof confirmation card */}
                    <div className="mt-5 flex items-center gap-3 rounded-xl border border-neutral-200/80 bg-surface p-3 shadow-2xs">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                        <Camera className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-neutral-950">
                          Proof attached on every form
                        </p>
                        <p className="truncate text-[11px] text-neutral-500">
                          Private dashboard updates live as listings go up.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Smooth Directory Marquee Strip ── */}
          <div className="relative mt-10 overflow-hidden pt-4 sm:mt-12">
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-surface to-transparent sm:w-28" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-surface to-transparent sm:w-28" />
            <div className="animate-marquee-infinite flex w-max items-center gap-3 py-1">
              {[...marqueeDirs, ...marqueeDirs].map((dir, idx) => (
                <div
                  key={`${dir.slug}-${idx}`}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full border border-neutral-200/80 bg-surface px-3.5 py-1.5 shadow-2xs"
                >
                  <DirectoryFavicon url={dir.siteUrl} name={dir.name} className="h-4.5 w-4.5 rounded-sm p-0" />
                  <span className="text-xs font-semibold text-neutral-800 whitespace-nowrap">{dir.name}</span>
                  <span className="font-mono-num text-[10.5px] font-semibold text-neutral-400">
                    DR {dir.dr}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
        {/* ── 4-Stat Proof Strip ── */}
        <section className="mt-12 rounded-3xl bg-neutral-100 p-2 sm:mt-14">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {[
              { icon: ListChecks, value: `${OFFER_DIRECTORIES.length}`, label: 'Public dofollow directories' },
              { icon: BarChart3, value: `DR ${AVG_DR}`, label: 'Average domain rating' },
              { icon: Clock, value: '48h', label: 'To start submissions' },
              { icon: ShieldCheck, value: '100%', label: 'Submitted by a human' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-[18px] bg-surface px-4 py-5 text-center shadow-2xs sm:px-5 sm:text-left">
                <stat.icon className="mx-auto h-4 w-4 text-blue-gradient sm:mx-0" />
                <p className="mt-2.5 font-mono-num text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs font-semibold text-neutral-500">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Built for Founders (Target Audience Outcomes) ── */}
        <section className="mt-20 lg:mt-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Built for founders</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-4xl">
              Why SaaS teams outsource directory submissions.
            </h2>
            <p className="mt-3 text-sm font-medium text-neutral-600 sm:text-[15.5px]">
              Directory backlinks still work best as the first layer of off-page SEO. We help you complete that layer
              cleanly in days instead of pushing it off for months.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {AUDIENCE_CARDS.map((card) => (
              <div key={card.title} className="rounded-3xl bg-neutral-100 p-2">
                <div className="flex h-full flex-col justify-between rounded-[20px] border border-neutral-200/70 bg-surface p-6 shadow-2xs">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
                        <card.icon className="h-5 w-5 text-blue-gradient" />
                      </span>
                      <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10.5px] font-bold text-neutral-600">
                        {card.eyebrow}
                      </span>
                    </div>
                    <h3 className="mt-4 text-[17px] font-black tracking-tight text-neutral-950">{card.title}</h3>
                    <p className="mt-2 text-[13.5px] font-medium leading-relaxed text-neutral-600">{card.body}</p>
                  </div>
                  <p className="mt-5 flex items-center gap-1.5 border-t border-neutral-100 pt-3.5 text-xs font-bold text-neutral-900">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <span>{card.outcome}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── How It Works (4-step horizontal timeline) ── */}
        <section ref={howRef} id="how-it-works" className="mt-20 scroll-mt-24 lg:mt-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Process</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-4xl">
              From URL to live listings in 4 steps.
            </h2>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <div key={step.number} className="rounded-3xl bg-neutral-100 p-2">
                <div className="flex h-full flex-col justify-between rounded-[20px] border border-neutral-200/70 bg-surface p-5 shadow-2xs">
                  <div>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 font-mono-num text-[11px] font-black text-blue-gradient">
                      {step.number}
                    </span>
                    <h3 className="mt-3.5 text-[15.5px] font-black tracking-tight text-neutral-950">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-[13px] font-medium leading-relaxed text-neutral-600">{step.body}</p>
                  </div>
                  <div className="mt-5 rounded-xl bg-neutral-100 p-2.5">{step.visual}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Interactive Catalog Breakdown & Filterable Top Directories ── */}
        <section ref={catalogRef} id="directories" className="mt-20 scroll-mt-24 lg:mt-28">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">
                Public directory catalog
              </p>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-4xl">
                Real directories. Verified dofollow links.
              </h2>
              <p className="mt-2 text-sm font-medium text-neutral-600 sm:text-[15px]">
                Inspect every type of site in our catalog before you buy. We always submit in descending order of
                Ahrefs Domain Rating.
              </p>
            </div>
            <a
              href="/product-directory"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                navigateTo('/product-directory');
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-neutral-200 bg-surface px-4 py-2.5 text-xs font-bold text-neutral-800 shadow-2xs transition-colors hover:border-neutral-300 hover:bg-neutral-100"
            >
              <span>Browse all {OFFER_DIRECTORIES.length} directories</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Filter Pills + Summary */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200/80 bg-neutral-100/70 p-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  setSelectedKind('all');
                }}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  selectedKind === 'all'
                    ? 'bg-neutral-950 text-neutral-50 shadow-2xs'
                    : 'bg-surface text-neutral-600 hover:text-neutral-950'
                }`}
              >
                All ({OFFER_DIRECTORIES.length})
              </button>
              {KIND_COUNTS.map((k) => (
                <button
                  key={k.kind}
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setSelectedKind(k.kind);
                  }}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    selectedKind === k.kind
                      ? 'bg-neutral-950 text-neutral-50 shadow-2xs'
                      : 'bg-surface text-neutral-600 hover:text-neutral-950'
                  }`}
                >
                  {k.label} ({k.count})
                </button>
              ))}
            </div>
            <p className="px-2 text-[11.5px] font-semibold text-neutral-500">
              {FREE_COUNT} free · {PAID_OR_FREEMIUM_COUNT} optional paid or freemium
            </p>
          </div>

          {/* Directory Grid */}
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleDirectories.map((d) => (
              <a
                key={d.slug}
                href={`/product-directory/${d.slug}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  navigateTo(`/product-directory/${d.slug}`);
                }}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-surface p-3.5 shadow-2xs card-menu-hover"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <DirectoryFavicon url={d.siteUrl} name={d.name} className="h-9 w-9" />
                  <div className="min-w-0">
                    <span className="flex items-center gap-1 text-[13.5px] font-bold text-neutral-950">
                      <span className="truncate">{d.name}</span>
                      <ArrowUpRight className="h-3 w-3 shrink-0 text-neutral-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] font-medium text-neutral-500">
                      <span>{DIRECTORY_KIND_LABELS[d.kind]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{DIRECTORY_PRICE_LABELS[d.price]}</span>
                      {d.monthlyVisits > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{formatMonthlyVisits(d.monthlyVisits)}/mo</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-neutral-100 px-2.5 py-1 font-mono-num text-xs font-black text-neutral-900">
                  DR {d.dr}
                </span>
              </a>
            ))}
          </div>
          <p className="mt-3 text-[11.5px] font-medium text-neutral-500">
            Showing top {visibleDirectories.length} matching directories sorted by Ahrefs Domain Rating.
          </p>
        </section>

        {/* ── Live Client Portal Preview & 14-21 Day Drip-Feed Pacing ── */}
        <section className="mt-20 lg:mt-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">
              Live client portal &amp; pacing
            </p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-4xl">
              Watch every submission land live at portal.topsaas.space.
            </h2>
            <p className="mt-3 text-sm font-medium text-neutral-600 sm:text-[15.5px]">
              No black-box spreadsheets. After checkout, sign in with your Google email to inspect live status,
              Ahrefs DR, screenshot proof, and approved listing links as we drip-feed your submissions naturally over 14 to 21 days.
            </p>
          </div>

          {/* Browser-framed Portal Preview */}
          <div className="mx-auto mt-10 max-w-5xl rounded-3xl bg-neutral-100 p-2">
            <div className="overflow-hidden rounded-[22px] border border-neutral-200/80 bg-surface shadow-sm">
              {/* Window Chrome */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200/80 bg-neutral-50/90 px-4 py-3 sm:px-6">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                  <span className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 font-mono text-[11px] font-semibold text-neutral-600">
                    <ShieldCheck className="h-3 w-3 text-emerald-600" />
                    <span>portal.topsaas.space</span>
                  </span>
                </div>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10.5px] font-bold text-blue-700">
                  Sample client tracker
                </span>
              </div>

              {/* Portal KPI Strip */}
              <div className="grid grid-cols-2 gap-3 border-b border-neutral-100 p-4 sm:grid-cols-4 sm:p-5">
                <div className="rounded-xl border border-neutral-200/70 bg-neutral-50/70 p-3">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400">Progress</p>
                  <p className="mt-1 font-mono-num text-lg font-black text-neutral-950">68 / 100</p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
                    <div className="h-full w-[68%] rounded-full bg-blue-gradient" />
                  </div>
                </div>
                <div className="rounded-xl border border-neutral-200/70 bg-neutral-50/70 p-3">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400">Live links</p>
                  <p className="mt-1 font-mono-num text-lg font-black text-emerald-600">42 approved</p>
                  <p className="mt-1 text-[11px] font-medium text-neutral-500">Avg DR {AVG_DR} dofollow</p>
                </div>
                <div className="rounded-xl border border-neutral-200/70 bg-neutral-50/70 p-3">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400">Drip-feed pace</p>
                  <p className="mt-1 text-base font-black text-neutral-950">14–21 days</p>
                  <p className="mt-1 text-[11px] font-medium text-neutral-500">~5–7 manual / day</p>
                </div>
                <div className="rounded-xl border border-neutral-200/70 bg-neutral-50/70 p-3">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400">Verification</p>
                  <p className="mt-1 text-base font-black text-neutral-950">100% proof</p>
                  <p className="mt-1 text-[11px] font-medium text-neutral-500">Screenshot on every row</p>
                </div>
              </div>

              {/* Sample Submission Rows from Real High-DR Catalog */}
              <div className="divide-y divide-neutral-100">
                {OFFER_DIRECTORIES.slice(0, 5).map((dir, idx) => {
                  const rowMeta = [
                    { status: 'Live', pill: 'border-emerald-200 bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500', day: 'Day 1', proof: 'Live URL + Proof' },
                    { status: 'Live', pill: 'border-emerald-200 bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500', day: 'Day 2', proof: 'Live URL + Proof' },
                    { status: 'In review', pill: 'border-amber-200 bg-amber-50 text-amber-700', dot: 'bg-amber-500', day: 'Day 5', proof: 'Screenshot attached' },
                    { status: 'Submitted', pill: 'border-blue-200 bg-blue-50 text-blue-700', dot: 'bg-blue-500', day: 'Day 8', proof: 'Screenshot attached' },
                    { status: 'Drip-queued', pill: 'border-neutral-200 bg-neutral-100 text-neutral-600', dot: 'bg-neutral-400', day: 'Day 12', proof: 'Scheduled batch' },
                  ][idx];
                  return (
                    <div
                      key={`portal-preview-${dir.slug}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <DirectoryFavicon url={dir.siteUrl} name={dir.name} className="h-8 w-8" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[13px] font-bold text-neutral-950">{dir.name}</span>
                            <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 font-mono-num text-[10.5px] font-black text-neutral-800">
                              DR {dir.dr}
                            </span>
                            <span className="hidden rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 sm:inline-block">
                              Dofollow
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] font-medium text-neutral-500">
                            {rowMeta.day} · {rowMeta.proof}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden items-center gap-1 rounded-lg border border-neutral-200 bg-surface px-2 py-1 text-[11px] font-semibold text-neutral-600 sm:inline-flex">
                          <Camera className="h-3 w-3 text-neutral-400" />
                          <span>Proof</span>
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${rowMeta.pill}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${rowMeta.dot}`} />
                          {rowMeta.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3-Card Natural Drip-Feed & Deliverable Guarantee Strip */}
          <div className="mx-auto mt-6 grid max-w-5xl gap-4 md:grid-cols-3">
            {[
              {
                icon: Clock,
                title: '14–21 day natural drip-feed',
                body: 'Instead of blasting 100 links in an hour, we pace manual submissions evenly over 2 to 3 weeks so Google indexes your backlinks naturally.',
              },
              {
                icon: Camera,
                title: 'Screenshot proof per site',
                body: 'Every submitted row inside portal.topsaas.space carries a verification screenshot, exact date submitted, and direct live link once approved.',
              },
              {
                icon: ShieldCheck,
                title: '48h kickoff & replacement policy',
                body: 'Manual work begins within 48 business hours (24h on Priority). Closed or paused sites are swapped free for active dofollow directories.',
              },
            ].map((item) => (
              <div key={item.title} className="rounded-3xl bg-neutral-100 p-2">
                <div className="h-full rounded-[20px] border border-neutral-200/70 bg-surface p-5 shadow-2xs">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50">
                    <item.icon className="h-4.5 w-4.5 text-blue-gradient" />
                  </span>
                  <h3 className="mt-3.5 text-[15px] font-black tracking-tight text-neutral-950">{item.title}</h3>
                  <p className="mt-1.5 text-[12.5px] font-medium leading-relaxed text-neutral-600">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Pricing ── */}
        <section ref={pricingRef} id="pricing" className="mt-20 scroll-mt-24 lg:mt-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Simple pricing</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-4xl">
              Three packages. One-time payment.
            </h2>
            <p className="mt-2 text-sm font-medium text-neutral-600 sm:text-[15.5px]">
              Choose how many curated dofollow directories you want. Zero recurring charges.
            </p>
          </div>

          <div className="mx-auto mt-10 grid max-w-5xl gap-5 lg:grid-cols-3">
            {DIRECTORY_SUBMISSION_PLANS.map((p) => {
              const popular = !!p.popular;
              const cardContent = (
                <div className="flex h-full flex-col rounded-[22px] border border-neutral-200/80 bg-surface p-6 shadow-2xs sm:p-7">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-black uppercase tracking-wider text-neutral-600">{p.name}</h3>
                      {p.badge && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide ${
                            popular
                              ? 'bg-blue-gradient text-white'
                              : 'border border-neutral-200 bg-neutral-100 text-neutral-700'
                          }`}
                        >
                          {p.badge}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-neutral-500">{p.perDirectory}/dir</span>
                  </div>

                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-mono-num text-5xl font-black tracking-tight text-neutral-950">
                      {formatDirectoryPrice(p.priceCents)}
                    </span>
                    <span className="text-xs font-bold text-neutral-500">one-time</span>
                  </div>

                  <p className="mt-2 text-sm font-extrabold text-neutral-900">{p.count} hand-made submissions</p>
                  <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-neutral-600">{p.blurb}</p>

                  <ul className="mt-6 flex-1 space-y-2.5 border-t border-neutral-100 pt-5 text-[13px] font-medium text-neutral-700">
                    <li className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-gradient" />
                      <span>Top {p.count} dofollow directories by Domain Rating</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-gradient" />
                      <span>Screenshot proof &amp; private live portal tracker</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-gradient" />
                      <span>Email notifications when listings go live</span>
                    </li>
                    {(p.extraPerks || []).map((perk) => (
                      <li key={perk} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-gradient" />
                        <span className="font-semibold text-neutral-900">{perk}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => openOrder(p.id)}
                    className={`mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-[15px] font-bold transition-all cursor-pointer ${
                      popular
                        ? 'btn-primary btn-cta text-white shadow-[0_8px_24px_rgba(37,99,235,0.28)]'
                        : 'border border-neutral-200 bg-neutral-950 text-neutral-50 hover:bg-neutral-800'
                    }`}
                  >
                    <span>Order {p.count} directories</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              );

              if (popular) {
                return (
                  <BorderBeam
                    key={p.id}
                    size="md"
                    colorVariant="colorful"
                    strength={0.85}
                    borderRadius={28}
                    className="h-full w-full rounded-[28px]"
                  >
                    <div className="h-full rounded-[28px] bg-neutral-100 p-2">{cardContent}</div>
                  </BorderBeam>
                );
              }

              return (
                <div key={p.id} className="h-full rounded-[28px] bg-neutral-100 p-2">
                  {cardContent}
                </div>
              );
            })}
          </div>

          {/* Included + Guarantee tray */}
          <div className="mx-auto mt-6 max-w-5xl rounded-3xl bg-neutral-100 p-2">
            <div className="rounded-[20px] border border-neutral-200/70 bg-surface p-5 sm:p-6">
              <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-neutral-500">
                <Layers className="h-3.5 w-3.5 text-blue-gradient" />
                Included with every order
              </p>
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {INCLUDED.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[12.5px] font-semibold text-neutral-700">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-gradient" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <p className="text-xs font-semibold leading-relaxed text-emerald-900">
                  Submission guarantee: if a directory you paid for closes or rejects new submissions before we can
                  file yours, we replace it with another active dofollow directory at no extra cost.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Comparison Table ── */}
        <section className="mt-20 lg:mt-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Compare</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-4xl">
              Doing it yourself vs TopSAAS.
            </h2>
          </div>

          <div className="mx-auto mt-10 max-w-4xl rounded-3xl bg-neutral-100 p-2">
            <div className="overflow-hidden rounded-[20px] border border-neutral-200/70 bg-surface">
              <div className="hidden grid-cols-[150px_1fr_1fr] border-b border-neutral-200 bg-neutral-100/70 text-[11px] font-black uppercase tracking-wider text-neutral-500 sm:grid">
                <div className="px-5 py-3.5">Step</div>
                <div className="px-5 py-3.5">Do it yourself</div>
                <div className="border-l border-neutral-200 bg-blue-50/70 px-5 py-3.5 text-blue-gradient">
                  With TopSAAS
                </div>
              </div>
              <div className="divide-y divide-neutral-100">
                {DIY_ROWS.map((row) => (
                  <div key={row.label} className="grid gap-2 px-5 py-4 sm:grid-cols-[150px_1fr_1fr] sm:gap-0 sm:px-0">
                    <div className="text-[11px] font-black uppercase tracking-wider text-neutral-400 sm:px-5">
                      {row.label}
                    </div>
                    <div className="flex items-start gap-2 text-[13px] font-medium text-neutral-500 sm:px-5">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-neutral-300" />
                      <span>{row.diy}</span>
                    </div>
                    <div className="flex items-start gap-2 text-[13px] font-semibold text-neutral-950 sm:border-l sm:border-neutral-200 sm:bg-blue-50/30 sm:px-5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-gradient" />
                      <span>{row.us}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── Badge Wall Split ── */}
        <section className="mt-20 grid items-center gap-8 lg:mt-28 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Badge wall</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
              Every required badge in one tidy footer block.
            </h2>
            <p className="mt-3 text-sm font-medium leading-relaxed text-neutral-600 sm:text-[15px]">
              Several high-DR directories approve free listings once their badge is visible in your footer. We group
              them cleanly into one ready-to-paste HTML block so your design stays sharp.
            </p>
            <ul className="mt-5 space-y-2.5 text-[13px] font-medium text-neutral-700">
              {[
                'Official badges with each directory image and link',
                'Placed cleanly where directory verification bots check',
                'Exact checklist of which badges to add or remove',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-gradient" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-neutral-100 p-2">
              <div className="overflow-hidden rounded-[20px] border border-neutral-200/80 bg-surface shadow-2xs">
                <div className="flex items-center justify-between border-b border-neutral-200/70 bg-neutral-100/50 px-5 py-3">
                  <div className="flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-neutral-500" />
                    <span className="text-xs font-bold text-neutral-700">footer.html</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopySnippet}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-bold text-neutral-700 shadow-2xs transition-colors hover:bg-neutral-100 cursor-pointer"
                  >
                    {copiedSnippet ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedSnippet ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="overflow-x-auto bg-surface p-5 font-mono text-[12px] leading-relaxed text-neutral-700">
                  <code>
                    <span className="text-blue-600 dark:text-blue-400">&lt;footer&gt;</span>{'\n'}
                    {'  '}<span className="text-neutral-400">&lt;!-- Badge wall by TopSAAS --&gt;</span>{'\n'}
                    {'  '}<span className="text-blue-600 dark:text-blue-400">&lt;div</span>{' '}
                    <span className="text-neutral-600">class=</span>
                    <span className="text-emerald-600 dark:text-emerald-400">&quot;badge-wall&quot;</span>
                    <span className="text-blue-600 dark:text-blue-400">&gt;</span>{'\n'}
                    {'    '}<span className="text-blue-600 dark:text-blue-400">&lt;a</span>{' '}
                    <span className="text-neutral-600">href=</span>
                    <span className="text-emerald-600 dark:text-emerald-400">&quot;https://fazier.com&quot;</span>
                    <span className="text-blue-600 dark:text-blue-400">&gt;</span>{'\n'}
                    {'      '}<span className="text-blue-600 dark:text-blue-400">&lt;img</span>{' '}
                    <span className="text-neutral-600">src=</span>
                    <span className="text-emerald-600 dark:text-emerald-400">&quot;/badges/fazier.svg&quot;</span>{' '}
                    <span className="text-neutral-600">alt=</span>
                    <span className="text-emerald-600 dark:text-emerald-400">&quot;Featured on Fazier&quot;</span>{' '}
                    <span className="text-blue-600 dark:text-blue-400">/&gt;</span>{'\n'}
                    {'    '}<span className="text-blue-600 dark:text-blue-400">&lt;/a&gt;</span>{'\n'}
                    {'    '}<span className="text-blue-600 dark:text-blue-400">&lt;a</span>{' '}
                    <span className="text-neutral-600">href=</span>
                    <span className="text-emerald-600 dark:text-emerald-400">&quot;https://startupfa.me&quot;</span>
                    <span className="text-blue-600 dark:text-blue-400">&gt;</span>{'\n'}
                    {'      '}<span className="text-blue-600 dark:text-blue-400">&lt;img</span>{' '}
                    <span className="text-neutral-600">src=</span>
                    <span className="text-emerald-600 dark:text-emerald-400">&quot;/badges/startup-fame.svg&quot;</span>{' '}
                    <span className="text-neutral-600">alt=</span>
                    <span className="text-emerald-600 dark:text-emerald-400">&quot;Featured on Startup Fame&quot;</span>{' '}
                    <span className="text-blue-600 dark:text-blue-400">/&gt;</span>{'\n'}
                    {'    '}<span className="text-blue-600 dark:text-blue-400">&lt;/a&gt;</span>{'\n'}
                    {'  '}<span className="text-blue-600 dark:text-blue-400">&lt;/div&gt;</span>{'\n'}
                    <span className="text-blue-600 dark:text-blue-400">&lt;/footer&gt;</span>
                  </code>
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* ── Trust Standards ── */}
        <section className="mt-20 lg:mt-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Our standards</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-4xl">
              Clear work. Clear rules. Clear proof.
            </h2>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {TRUST_POINTS.map((point) => (
              <div key={point.title} className="rounded-3xl bg-neutral-100 p-2">
                <div className="flex h-full items-start gap-4 rounded-[20px] border border-neutral-200/70 bg-surface p-6 shadow-2xs">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50">
                    <point.icon className="h-5 w-5 text-blue-gradient" />
                  </span>
                  <div>
                    <h3 className="text-[15px] font-black tracking-tight text-neutral-950">{point.title}</h3>
                    <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-neutral-600">{point.body}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mx-auto mt-6 flex max-w-3xl flex-col gap-4 rounded-3xl border border-neutral-200 bg-neutral-100/70 p-6 sm:flex-row sm:items-center">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-neutral-500 shadow-2xs ring-1 ring-neutral-200">
              <Quote className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[13.5px] font-semibold leading-relaxed text-neutral-800">
                "We built TopSAAS because directory submission took too long. Now we do the work for other founders,
                the same way we would do it for ourselves."
              </p>
              <p className="mt-1.5 text-xs font-bold text-neutral-500">The TopSAAS team</p>
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section className="mt-20 lg:mt-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">FAQ</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-4xl">Straight answers.</h2>
          </div>

          <div className="mx-auto mt-8 max-w-3xl rounded-3xl bg-neutral-100 p-2">
            <div className="divide-y divide-neutral-100 overflow-hidden rounded-[20px] border border-neutral-200/70 bg-surface">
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
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-neutral-100/60 cursor-pointer sm:px-6"
                    >
                      <span className="text-sm font-bold text-neutral-950">{faq.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-neutral-400 transition-transform duration-200 ${
                          open ? 'rotate-180 text-neutral-900' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <p className="px-5 pb-5 text-[13.5px] font-medium leading-relaxed text-neutral-600 sm:px-6">
                        {faq.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── Final CTA (Premium Obsidian Spotlight) ── */}
        <section className="mt-20 sm:mt-28">
          <div className="rounded-[34px] bg-gradient-to-b from-neutral-200/80 via-neutral-100/40 to-transparent p-1.5 dark:from-white/10 dark:via-white/5">
            <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#090c12] px-6 py-14 text-center text-white shadow-[0_32px_80px_rgba(9,12,18,0.42)] sm:px-12 sm:py-20">
              {/* Top specular hairline edge */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/60 to-transparent sm:inset-x-28"
              />
              {/* Ambient layered spotlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-28 left-1/2 h-[380px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.26),transparent_68%)] blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 right-[10%] h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.12),transparent_70%)] blur-2xl"
              />
              {/* Subtle masked grid */}
              <GridPattern
                width={32}
                height={32}
                x={-1}
                y={-1}
                strokeDasharray="2 4"
                className="[mask-image:radial-gradient(560px_circle_at_50%_20%,white,transparent)] inset-0 h-full w-full fill-transparent stroke-white/[0.06]"
              />

              <div className="relative z-10 mx-auto max-w-2xl">
                {/* Overlapping real directory favicons */}
                <div className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1.5 pr-3.5 backdrop-blur-sm">
                  <div className="flex -space-x-1.5">
                    {OFFER_DIRECTORIES.slice(0, 5).map((d) => (
                      <DirectoryFavicon
                        key={d.slug}
                        url={d.siteUrl}
                        name={d.name}
                        className="h-5 w-5 rounded-full border border-[#090c12] bg-white p-0.5"
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold text-neutral-300">
                    {OFFER_DIRECTORIES.length} public dofollow directories
                  </span>
                </div>

                <h2 className="mt-6 bg-gradient-to-b from-white via-white to-neutral-400 bg-clip-text text-3xl font-black leading-[1.08] tracking-[-0.03em] text-transparent sm:text-5xl">
                  Keep building.
                  <span className="block">Let us handle the listings.</span>
                </h2>

                <p className="mx-auto mt-4 max-w-md text-sm font-medium leading-relaxed text-neutral-400 sm:text-[15.5px]">
                  Pick a one-time package today. A real person starts submitting your product within 48 business hours.
                </p>

                {/* Three crisp glass plan buttons */}
                <div className="mx-auto mt-9 grid max-w-3xl gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => openOrder('starter')}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/[0.04] px-4 py-4 text-left text-white backdrop-blur-xs transition-all hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.08] cursor-pointer"
                  >
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                        Starter
                      </span>
                      <p className="mt-0.5 text-sm font-black tracking-tight text-white">
                        50 dirs · $99
                      </p>
                      <p className="text-[11px] font-semibold text-neutral-400">$1.98 per listing</p>
                    </div>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white transition-transform group-hover:translate-x-0.5">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openOrder('growth')}
                    className="group relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl bg-white px-4 py-4 text-left text-neutral-950 shadow-[0_14px_34px_rgba(255,255,255,0.12)] transition-all hover:-translate-y-0.5 hover:bg-neutral-100 cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                          Growth
                        </span>
                        <span className="rounded-full bg-blue-600/10 px-1.5 py-px text-[9.5px] font-extrabold text-blue-700">
                          Popular
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm font-black tracking-tight text-neutral-950">
                        100 dirs · $179
                      </p>
                      <p className="text-[11px] font-semibold text-neutral-500">$1.79 per listing</p>
                    </div>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-white transition-transform group-hover:translate-x-0.5">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openOrder('priority')}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/[0.04] px-4 py-4 text-left text-white backdrop-blur-xs transition-all hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.08] cursor-pointer"
                  >
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                        Priority
                      </span>
                      <p className="mt-0.5 text-sm font-black tracking-tight text-white">
                        150 dirs · $349
                      </p>
                      <p className="text-[11px] font-semibold text-neutral-400">24h kickoff</p>
                    </div>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white transition-transform group-hover:translate-x-0.5">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </button>
                </div>

                {/* Subtle bottom reassurance row */}
                <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11.5px] font-medium text-neutral-400">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    One-time payment
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    Screenshot proof
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    Private live tracker
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};
