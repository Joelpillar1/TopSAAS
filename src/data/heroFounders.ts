import macLouImg from '../assets/mac-lou.webp';
import shyamImg from '../assets/hero-founders/01-shyam.webp';
import shipNLaunchImg from '../assets/hero-founders/02-shipnlaunch.webp';
import patrickRousseletImg from '../assets/hero-founders/03-patrick-rousselet.webp';
import hassanAzizImg from '../assets/hero-founders/04-hassan-aziz.webp';
import ajayPatilImg from '../assets/hero-founders/05-ajay-patil.webp';
import edmondRatzelImg from '../assets/hero-founders/06-edmond-r-tzel.webp';
import merrickSImg from '../assets/hero-founders/07-merrick-s.webp';
import ningWuImg from '../assets/hero-founders/08-ning-wu.webp';
import mohamedYamanImg from '../assets/hero-founders/09-mohamed-yaman.webp';
import shariQImg from '../assets/hero-founders/10-shariq.webp';
import vamsiMImg from '../assets/hero-founders/11-vamsi-m.webp';
import paulJomyImg from '../assets/hero-founders/12-paul-jomy.webp';
import listingbottImg from '../assets/hero-founders/13-listingbott.webp';
import dineshBhusalImg from '../assets/hero-founders/14-dinesh-bhusal.webp';
import biswajitSahooImg from '../assets/hero-founders/15-biswajit-sahoo.webp';
import rodneyGomezImg from '../assets/hero-founders/16-rodney-gomez.webp';

export interface HeroFounderEntry {
  founderName: string;
  productId: string;
  productName: string;
  slug: string;
  avatarUrl: string;
}

/**
 * Fixed list of featured homepage hero founders and their linked startups.
 * All avatars are bundled locally as static assets so the hero never depends
 * on live `profiles` queries or external CDN requests on load.
 */
export const HERO_FOUNDERS: HeroFounderEntry[] = [
  {
    founderName: 'Shyam',
    productId: 'prod-sub-1795793633569-1-3jmpuo',
    productName: 'Videotion',
    slug: 'videotion',
    avatarUrl: shyamImg,
  },
  {
    founderName: 'ShipNLaunch',
    productId: 'prod-sub-1795727534242-1-h8f1rn',
    productName: 'Liddie',
    slug: 'liddie',
    avatarUrl: shipNLaunchImg,
  },
  {
    founderName: 'Patrick Rousselet',
    productId: 'prod-sub-1796602965794-1-4z38ng',
    productName: 'nixm',
    slug: 'nixm',
    avatarUrl: patrickRousseletImg,
  },
  {
    founderName: 'Hassan Aziz',
    productId: 'prod-sub-1796564387556-1-ylu0iu',
    productName: 'Only Hiring',
    slug: 'only-hiring',
    avatarUrl: hassanAzizImg,
  },
  {
    founderName: 'Ajay Patil',
    productId: 'prod-sub-1795020468983-1-j6osee',
    productName: 'AuditWebAI',
    slug: 'auditwebai',
    avatarUrl: ajayPatilImg,
  },
  {
    founderName: 'Edmond Rätzel',
    productId: 'prod-sub-1796246239737-1-l2fnyz',
    productName: 'GalleryDock',
    slug: 'gallerydock',
    avatarUrl: edmondRatzelImg,
  },
  {
    founderName: 'Merrick S',
    productId: 'prod-sub-1796180106348-1-4o9fea',
    productName: 'WebTestNavi',
    slug: 'webtestnavi',
    avatarUrl: merrickSImg,
  },
  {
    founderName: 'Ning Wu',
    productId: 'prod-sub-1796456902514-1-16h32j',
    productName: 'AI Zhijian',
    slug: 'ai-zhijian',
    avatarUrl: ningWuImg,
  },
  {
    founderName: 'Mohamed Yaman',
    productId: 'prod-sub-1796299727553-1-gx7ggp',
    productName: 'Refinar',
    slug: 'refinar',
    avatarUrl: mohamedYamanImg,
  },
  {
    founderName: 'ShariQ',
    productId: 'prod-sub-1796211701420-1-3wkw0y',
    productName: 'Gamixo',
    slug: 'gamixo',
    avatarUrl: shariQImg,
  },
  {
    founderName: 'Vamsi M',
    productId: 'prod-sub-1795619876704-1-adndpv',
    productName: 'Outzen',
    slug: 'outzen',
    avatarUrl: vamsiMImg,
  },
  {
    founderName: 'Paul Jomy',
    productId: 'prod-sub-1795960184904-1-k95d01',
    productName: 'mull',
    slug: 'mull',
    avatarUrl: paulJomyImg,
  },
  {
    founderName: 'Listingbott',
    productId: 'prod-sub-1795361906310-1-ecz05l',
    productName: 'ListingBott',
    slug: 'listingbott',
    avatarUrl: listingbottImg,
  },
  {
    founderName: 'Dinesh Bhusal',
    productId: 'prod-sub-1795664856594-1-xavptc',
    productName: 'Amigo Treks',
    slug: 'amigo-treks',
    avatarUrl: dineshBhusalImg,
  },
  {
    founderName: 'Biswajit Sahoo',
    productId: 'prod-sub-1795531095310-1-9uw9a5',
    productName: 'Creorank',
    slug: 'creorank',
    avatarUrl: biswajitSahooImg,
  },
  {
    founderName: 'Rodney Gomez',
    productId: 'prod-sub-1794683039794-1-55earo',
    productName: 'AlchemistAI Marketplace',
    slug: 'alchemistai-marketplace',
    avatarUrl: rodneyGomezImg,
  },
  {
    founderName: 'Mac Lou (MailCheap Founder)',
    productId: 'prod-sub-1796573505378-1-bela4c',
    productName: 'MailCheap',
    slug: 'mailcheap',
    avatarUrl: macLouImg,
  },
];
