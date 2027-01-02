/**
 * Exact 308 permanent redirects migrated from vercel.json so link equity,
 * renamed directory slugs, and moved GitHub repo paths remain intact on Cloudflare.
 */

export const EXACT_308_REDIRECTS: Record<string, string> = {
  '/directories': '/product-directory',
  '/product-directory/12tools': '/product-directory/twelve-tools',
  '/product-directory/peerlist-launchpad': '/product-directory/peerlist',
  '/product-directory/deeplaunch-io': '/product-directory/deeplaunch',
  '/product-directory/acidtools-com': '/product-directory/acid-tools',
  '/index.html': '/',
  '/directory': '/',
  '/faq': '/',
  '/login': '/profile',
  '/saas-ideas': '/ideas',
  '/repo/tradecatlabs/vibe-coding-cn': '/repo/2025Emma/vibe-coding-cn',
  '/repo/zoicware/RemoveWindowsAI': '/repo/usefam1/RemoveWindowsAI',
  '/repo/BraveOPotato/FckSignups': '/repo/BraveOPotato/NoSignups',
  '/repo/calcom/cal.com': '/repo/calcom/cal.diy',
  '/repo/lobehub/lobe-chat': '/repo/lobehub/lobehub',
  '/repo/harness/gitness': '/repo/harness/harness',
  '/repo/pacocoursey/cmdk': '/repo/dip/cmdk',
  '/repo/dubinc/dub': '/repo/dubinc/dub.link',
  '/repo/facebook/react-native': '/repo/react/react-native',
  '/repo/FunAudioLLM/CosyVoice': '/repo/QwenAudio/CosyVoice',
  '/repo/pathwaycom/llm-app': '/repo/pathwaycom/serviette',
  '/repo/kepano/obsidian-skills': '/repo/obsidianmd/obsidian-skills',
  '/repo/feder-cr/invisible_playwright_mcp': '/repo/oss-invisible/playwright_mcp',
  '/repo/dipakkr/A-to-Z-Resources-for-Students': '/repo/dipakkr/awesome-ai-engineering',
  '/repo/google/gvisor': '/repo/gvisor/gvisor',
  '/repo/EvoLinkAI/awesome-gpt-image-2-API-and-Prompts': '/repo/Evolink-AI/awesome-gpt-image-2-API-Prompts',
  '/repo/bastienwirtz/homer': '/repo/homer-dashboard/homer',
  '/repo/trailhq/Graft': '/repo/trailhq/Trail-Code',
  '/repo/hyperdxio/hyperdx': '/repo/ClickHouse/ClickStack',
  '/repo/nexu-io/html-anything': '/repo/nexu-io/openmotion',
  '/repo/tester-army/e2e': '/repo/e2e-inc/e2e',
  '/repo/liuzhao1225/YouDub-webui': '/repo/liuzhao1225/YouDub-Desktop',
  '/repo/SenteLabsAI/OpenExecutive': '/repo/ForeactLabs/OpenExecutive',
  '/repo/Anil-matcha/open-dots': '/repo/Anil-matcha/suparagent',
  '/repo/decodingai-magazine/llm-twin-course': '/repo/itsdecodingai/llm-twin-course',
  '/repo/JimLiu/baoyu-design': '/repo/JimLiu/open-artifact',
  '/repo/HiThink-Tech/Financial-API': '/repo/Hithink-Tech-Org/Financial-API',
  '/repo/Observal/Observal': '/repo/AgenticResourceRegistry/AgenticResourceRegistry',
  '/repo/dosco/graphjin': '/repo/dosco/deeporg',
  '/repo/bmpi-dev/awesome-seo': '/repo/i365dev/awesome-seo',
  '/repo/gothinkster/golang-gin-realworld-example-app': '/repo/realworld-apps/golang-gin-realworld-example-app',
  '/repo/pawurb/hotpath-rs': '/repo/hotpath-rs/hotpath',
  '/repo/pyrra-dev/pyrra': '/repo/prometheus-community/pyrra',
  '/repo/insistence/RuoYi-Vue3-FastAPI': '/repo/insistence/RuoYi-FastAPI',
  '/repo/xevrion/breakscale': '/repo/workersio/breakscale',
  '/repo/yuzhimanhua/Awesome-Scientific-Language-Models': '/repo/yuz9yuz/Awesome-Scientific-Language-Models',
  '/repo/decodingai-magazine/personalized-recommender-course': '/repo/itsdecodingai/personalized-recommender-course',
  '/repo/decodingai-magazine/building-a-coding-agent-from-scratch-course':
    '/repo/itsdecodingai/building-a-coding-agent-from-scratch-course',
  '/repo/snoups/remnashop': '/repo/remnashop/remnashop',
};

export function resolveVercelRedirect(pathname: string): string | null {
  if (EXACT_308_REDIRECTS[pathname]) {
    return EXACT_308_REDIRECTS[pathname];
  }

  if (pathname.startsWith('/product/')) {
    return `/products/${pathname.slice('/product/'.length)}`;
  }

  if (pathname.startsWith('/directories/')) {
    return `/product-directory/${pathname.slice('/directories/'.length)}`;
  }

  if (pathname.startsWith('/saas-ideas/')) {
    return '/ideas';
  }

  if (/^\/(?:@|profile\/)?listingbott$/i.test(pathname)) {
    return '/products/listingbott';
  }

  return null;
}
