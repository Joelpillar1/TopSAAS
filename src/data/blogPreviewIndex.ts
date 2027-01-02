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
    slug: 'dexmoji-dexscreener-trending-reactions-telegram-bot',
    title: 'DexMoji: Plan Paid DexScreener Campaigns and Reactions in Telegram',
    tagline:
      'Built for token teams and Web3 community managers, DexMoji organizes paid DexScreener reactions, watchlist additions, and multi-platform DEX visibility campaigns inside one transparent Telegram workflow.',
    publishedAt: 'January 2, 2027',
    readTime: '9 min read',
    coverImage: '/blog/dexmoji-featured.webp',
  },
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
];
