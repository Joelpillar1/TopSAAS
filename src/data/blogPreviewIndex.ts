/**
 * Lightweight preview metadata for the 3 newest blog posts rendered on the
 * homepage, keeping the full 270 KB blogPosts.ts out of the initial JS bundle.
 * Update these 3 entries whenever a newer article is added to src/data/blogPosts.ts.
 */
export interface BlogPreviewItem {
  slug: string;
  title: string;
  tagline: string;
  publishedAt: string;
  readTime: string;
  coverImage?: string;
}

export const LATEST_BLOG_PREVIEWS: BlogPreviewItem[] = [
  {
    slug: 'chartup-telegram-bots-solana-evm-token-testing',
    title: 'ChartUp: Telegram Bots for Private Solana and EVM Token Testing',
    tagline:
      'Designed for Web3 developers and QA teams, ChartUp brings private Solana and EVM volume simulation, holder distribution testing, and deployment bundling rehearsals into a single Telegram workspace.',
    publishedAt: 'December 29, 2026',
    readTime: '7 min read',
    coverImage: '/blog/chartup-featured.webp',
  },
  {
    slug: 'launch-startups-producthunt-alternatives',
    title: 'How to Launch Startups in 2027: Best Product Hunt Alternatives & Distribution Playbook',
    tagline:
      'A complete founder playbook to launch startups across high-intent Product Hunt alternatives, earn permanent dofollow backlinks, and get startups indexed by Google, ChatGPT, and Perplexity.',
    publishedAt: 'December 29, 2026',
    readTime: '11 min read',
    coverImage: '/blog/launch-startups-producthunt-alternatives.webp',
  },
  {
    slug: 'one-lancer-freelance-business-app-wellbeing',
    title: 'One Lancer: Time Tracking, Invoicing & Freelancer Wellbeing in One Calm App',
    tagline:
      'Built from 100+ freelancer interviews, One Lancer brings clients, projects, time tracking, 43-currency invoicing, automatic payment reminders, and seven opt-in wellbeing safeguards into one calm workspace.',
    publishedAt: 'December 27, 2026',
    readTime: '8 min read',
    coverImage: '/blog/one-lancer-featured.webp',
  },
];
