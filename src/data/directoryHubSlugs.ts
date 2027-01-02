/**
 * Lightweight list of directory hub slugs used for client-side route matching
 * so App.tsx doesn't pull the full 56 KB directories dataset into the homepage bundle.
 * Keep in sync with DIRECTORY_HUBS in src/data/directories.ts.
 */
export const DIRECTORY_HUB_SLUGS = new Set<string>([
  'free',
  'dofollow',
  'ai',
  'saas',
  'startup',
  'launch-platforms',
  'high-dr',
  'no-badge',
]);

export const isDirectoryHubSlug = (slug: string | null | undefined): boolean =>
  Boolean(slug && DIRECTORY_HUB_SLUGS.has(slug));
