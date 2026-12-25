import { DIRECTORIES } from './directories';

export type DirectorySubmissionPlanId = 'starter' | 'growth';

export interface DirectorySubmissionPlan {
  id: DirectorySubmissionPlanId;
  name: string;
  count: number;
  priceCents: number;
  perDirectory: string;
  blurb: string;
  popular?: boolean;
}

export const DIRECTORY_SUBMISSION_PLANS: DirectorySubmissionPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    count: 30,
    priceCents: 3900,
    perDirectory: '$1.30',
    blurb: 'A solid first wave of listings to get your product found.',
  },
  {
    id: 'growth',
    name: 'Growth',
    count: 50,
    priceCents: 5900,
    perDirectory: '$1.18',
    blurb: 'More listings, more links, and a lower price per directory.',
    popular: true,
  },
];

export const formatDirectoryPrice = (cents: number): string => `$${(cents / 100).toFixed(0)}`;

// Direct Whop checkout links for each plan. Env values can override these.
// Starter store page: https://whop.com/topsaas/starter-c1-5ff6/ (plan_pfW5NEKjg49YN)
// Growth store page: https://whop.com/topsaas/growth-00/ (plan_PKnNiuXYT8Ek4)
export const DIRECTORY_SUBMISSION_CHECKOUT_URLS: Record<DirectorySubmissionPlanId, string> = {
  starter: 'https://whop.com/checkout/plan_pfW5NEKjg49YN',
  growth: 'https://whop.com/checkout/plan_PKnNiuXYT8Ek4',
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
