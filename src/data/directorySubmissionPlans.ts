import { DIRECTORIES } from './directories';

export type DirectorySubmissionPlanId = 'starter' | 'growth' | 'priority';

export interface DirectorySubmissionPlan {
  id: DirectorySubmissionPlanId;
  name: string;
  count: number;
  priceCents: number;
  perDirectory: string;
  blurb: string;
  popular?: boolean;
  badge?: string;
  extraPerks?: string[];
}

export const DIRECTORY_SUBMISSION_PLANS: DirectorySubmissionPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    count: 50,
    priceCents: 9900,
    perDirectory: '$1.98',
    blurb: 'A strong first wave of high-DR dofollow listings to kickstart search and AI visibility.',
    extraPerks: ['Submitted in descending Ahrefs DR order'],
  },
  {
    id: 'growth',
    name: 'Growth',
    count: 100,
    priceCents: 17900,
    perDirectory: '$1.79',
    blurb: 'Maximum backlink momentum with natural drip-feed pacing and a free Verified Launch on TopSAAS.',
    popular: true,
    badge: 'Most popular',
    extraPerks: [
      'Safe 14–21 day natural drip-feed pacing',
      'Free Verified Launch on TopSAAS ($29 value)',
      'Custom badge-wall HTML snippet included',
    ],
  },
  {
    id: 'priority',
    name: 'Priority',
    count: 150,
    priceCents: 34900,
    perDirectory: '$2.33',
    blurb: 'Fast-tracked full-catalog distribution for funded launches and studios that want maximum reach.',
    badge: '24h kickoff',
    extraPerks: [
      'Priority 24-hour kickoff ahead of standard queue',
      'Free Verified Launch + 30-day Sidebar Sponsor slot',
      'Full copy polish & live portal progress report',
    ],
  },
];

export const formatDirectoryPrice = (cents: number): string => `$${(cents / 100).toFixed(0)}`;

// Direct Whop checkout links for each plan. Env values can override these.
export const DIRECTORY_SUBMISSION_CHECKOUT_URLS: Record<DirectorySubmissionPlanId, string> = {
  starter: 'https://whop.com/checkout/plan_pfW5NEKjg49YN',
  growth: 'https://whop.com/checkout/plan_PKnNiuXYT8Ek4',
  priority: 'https://whop.com/checkout/plan_2QS8d0kOv6uCt',
};

export const getDirectorySubmissionPlan = (id: string | null | undefined): DirectorySubmissionPlan =>
  DIRECTORY_SUBMISSION_PLANS.find((p) => p.id === id) || DIRECTORY_SUBMISSION_PLANS[0];

// Slugs of the top dofollow directories (best domain rating first) for a plan.
export const getDirectorySubmissionSlugs = (plan: DirectorySubmissionPlan): string[] =>
  [...DIRECTORIES]
    .filter((d) => d.link === 'dofollow')
    .sort((a, b) => b.dr - a.dr)
    .slice(0, plan.count)
    .map((d) => d.slug);
