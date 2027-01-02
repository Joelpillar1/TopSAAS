/**
 * Lightweight footer link index for /alternatives/* so RichFooter doesn't pull
 * the full 152 KB alternatives dataset into the initial homepage bundle.
 * Keep in sync with ALTERNATIVE_GUIDES in src/data/alternatives.ts.
 */
export interface AlternativeFooterLink {
  slug: string;
  footerLabel: string;
}

export const ALTERNATIVES_FOOTER_LINKS: AlternativeFooterLink[] = [
  { slug: 'product-hunt', footerLabel: 'Product Hunt alternatives' },
  { slug: 'betalist', footerLabel: 'BetaList alternatives' },
  { slug: 'uneed', footerLabel: 'Uneed alternatives' },
  { slug: 'scrolllaunch', footerLabel: 'ScrollLaunch alternatives' },
  { slug: 'devhunt', footerLabel: 'DevHunt alternatives' },
  { slug: 'indie-hackers', footerLabel: 'Indie Hackers alternatives' },
  { slug: 'alternativeto', footerLabel: 'AlternativeTo alternatives' },
  { slug: 'listingbott', footerLabel: 'ListingBott alternatives' },
  { slug: 'submit-juice', footerLabel: 'Submit Juice alternatives' },
  { slug: 'dodo-payments-index', footerLabel: 'Dodo Payments Index alternatives' },
  { slug: 'fazier', footerLabel: 'Fazier alternatives' },
  { slug: 'peerlist', footerLabel: 'Peerlist alternatives' },
  { slug: 'saashub', footerLabel: 'SaaSHub alternatives' },
  { slug: 'theres-an-ai-for-that', footerLabel: "There's An AI For That alternatives" },
  { slug: 'tinylaunch', footerLabel: 'TinyLaunch alternatives' },
  { slug: 'g2', footerLabel: 'G2 alternatives' },
];
