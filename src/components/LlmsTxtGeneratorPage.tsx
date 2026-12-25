import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileText,
  HelpCircle,
  Plus,
  Rocket,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { applyPageSeo } from '../utils/pageSeo';
import { llmsTxtGeneratorSeo, SITE_URL } from '../utils/coreSeo';
import { navigateTo } from '../utils/nav';
import { playSound } from '../utils/sound';

interface LlmsTxtGeneratorPageProps {
  soundEnabled?: boolean;
}

interface LlmsLinkItem {
  id: string;
  title: string;
  url: string;
  description: string;
}

interface LlmsSection {
  id: string;
  heading: string;
  links: LlmsLinkItem[];
}

interface LlmsBuilderState {
  name: string;
  baseUrl: string;
  summary: string;
  details: string;
  sections: LlmsSection[];
}

const STORAGE_KEY = 'topsaas_llms_txt_generator_v2';

const uid = () => Math.random().toString(36).slice(2, 9);

const PRESETS: Record<'saas' | 'docs' | 'opensource', LlmsBuilderState> = {
  saas: {
    name: 'TopSAAS',
    baseUrl: 'https://www.topsaas.space',
    summary:
      'Curated directory, weekly launchpad, and open-source starter catalog for modern SaaS products and AI tools.',
    details:
      'TopSAAS connects software founders with early adopters, technical buyers, and builders through community-ranked launches, high-DR directory listings, and free founder tools.',
    sections: [
      {
        id: 'sec-core',
        heading: 'Core Pages',
        links: [
          {
            id: 'lnk-1',
            title: 'Homepage & Leaderboard',
            url: 'https://www.topsaas.space/',
            description: 'Weekly SaaS leaderboard, category filters, and verified product launches.',
          },
          {
            id: 'lnk-2',
            title: 'Product Directory',
            url: 'https://www.topsaas.space/product-directory',
            description: '200+ SaaS directories and launch platforms ranked by Domain Rating.',
          },
          {
            id: 'lnk-3',
            title: 'Pricing & Launch Plans',
            url: 'https://www.topsaas.space/pricing',
            description: 'Free submissions, Verified Launch, and featured placement options.',
          },
        ],
      },
      {
        id: 'sec-opt',
        heading: 'Optional',
        links: [
          {
            id: 'lnk-4',
            title: 'SaaS Ideas',
            url: 'https://www.topsaas.space/ideas',
            description: 'Curated open-source starter repositories with health scores.',
          },
          {
            id: 'lnk-5',
            title: 'Privacy Policy',
            url: 'https://www.topsaas.space/privacy',
            description: 'Data handling and user privacy details.',
          },
        ],
      },
    ],
  },
  docs: {
    name: 'PulseAPI',
    baseUrl: 'https://pulseapi.dev',
    summary:
      'Developer-first webhook delivery and retry infrastructure with dead-letter queues, signature verification, and real-time delivery logs.',
    details:
      'Use PulseAPI to send reliable webhooks at scale with automatic exponential backoff and per-tenant rate limiting.',
    sections: [
      {
        id: 'sec-docs',
        heading: 'Documentation',
        links: [
          {
            id: 'lnk-d1',
            title: 'Quickstart Guide',
            url: 'https://pulseapi.dev/docs/quickstart',
            description: 'Send your first verified webhook in under 5 minutes.',
          },
          {
            id: 'lnk-d2',
            title: 'API Reference',
            url: 'https://pulseapi.dev/docs/api',
            description: 'Endpoints, authentication headers, and error codes.',
          },
          {
            id: 'lnk-d3',
            title: 'SDKs',
            url: 'https://pulseapi.dev/docs/sdks',
            description: 'Official TypeScript, Python, and Go client libraries.',
          },
        ],
      },
      {
        id: 'sec-dopt',
        heading: 'Optional',
        links: [
          {
            id: 'lnk-d4',
            title: 'Status Page',
            url: 'https://status.pulseapi.dev',
            description: 'Live uptime and incident history.',
          },
        ],
      },
    ],
  },
  opensource: {
    name: 'OpenBoard',
    baseUrl: 'https://openboard.org',
    summary:
      'Self-hosted, MIT-licensed project management and Kanban workspace built with TypeScript, React, and PostgreSQL.',
    details:
      'OpenBoard can be deployed with a single Docker Compose command and supports SSO, custom fields, and REST webhooks.',
    sections: [
      {
        id: 'sec-oss',
        heading: 'Project & Self-Hosting',
        links: [
          {
            id: 'lnk-o1',
            title: 'GitHub Repository',
            url: 'https://github.com/example/openboard',
            description: 'Source code, issue tracker, and MIT license.',
          },
          {
            id: 'lnk-o2',
            title: 'Docker Self-Hosting Guide',
            url: 'https://openboard.org/docs/docker',
            description: 'Environment variables, Postgres setup, and backup steps.',
          },
        ],
      },
      {
        id: 'sec-oopt',
        heading: 'Optional',
        links: [
          {
            id: 'lnk-o3',
            title: 'Contributing Guide',
            url: 'https://openboard.org/docs/contributing',
            description: 'Local development workflow and pull request guidelines.',
          },
        ],
      },
    ],
  },
};

function buildLlmsMarkdown(state: LlmsBuilderState): string {
  const lines: string[] = [];
  const title = state.name.trim() || 'Your Product Name';
  lines.push(`# ${title}`);

  const summary = state.summary.trim();
  if (summary) {
    lines.push('');
    lines.push(`> ${summary.replace(/\r?\n+/g, ' ')}`);
  }

  const details = state.details.trim();
  if (details) {
    lines.push('');
    lines.push(details);
  }

  for (const section of state.sections) {
    const heading = section.heading.trim();
    const validLinks = section.links.filter((l) => l.title.trim() || l.url.trim());
    if (!heading && validLinks.length === 0) continue;

    lines.push('');
    if (heading) {
      lines.push(`## ${heading}`);
      lines.push('');
    }

    for (const link of validLinks) {
      const linkTitle = link.title.trim() || 'Untitled';
      const linkUrl = link.url.trim() || state.baseUrl.trim() || 'https://example.com';
      const desc = link.description.trim();
      lines.push(desc ? `- [${linkTitle}](${linkUrl}): ${desc}` : `- [${linkTitle}](${linkUrl})`);
    }
  }

  return lines.join('\n').trim() + '\n';
}

interface ValidationCheck {
  label: string;
  passed: boolean;
  level: 'required' | 'recommended';
  detail: string;
}

function validateLlmsTxt(raw: string): {
  checks: ValidationCheck[];
  h1Count: number;
  h2Count: number;
  linkCount: number;
  approxTokens: number;
} {
  const text = raw || '';
  const lines = text.split(/\r?\n/);

  const h1Lines = lines.filter((l) => /^#\s+\S/.test(l));
  const blockquoteLines = lines.filter((l) => /^>\s+\S/.test(l));
  const h2Lines = lines.filter((l) => /^##\s+\S/.test(l));
  const linkMatches = [...text.matchAll(/^-\s+\[([^\]]+)\]\(([^)]+)\)/gm)];
  const nonHttpsLinks = linkMatches.filter((m) => !/^https?:\/\//i.test(m[2].trim()));
  const hasHtml = /<[a-z][\s\S]*>/i.test(text);
  const approxTokens = Math.ceil(text.length / 4);

  const checks: ValidationCheck[] = [
    {
      label: 'Single H1 title (# Name)',
      passed: h1Lines.length === 1,
      level: 'required',
      detail:
        h1Lines.length === 1
          ? `Found H1: "${h1Lines[0].replace(/^#\s+/, '').trim()}"`
          : h1Lines.length === 0
            ? 'Missing required `# Site Name` H1 heading at the top.'
            : `Found ${h1Lines.length} H1 headings; the llmstxt.org spec expects one H1.`,
    },
    {
      label: 'Blockquote summary (> Summary)',
      passed: blockquoteLines.length >= 1,
      level: 'recommended',
      detail:
        blockquoteLines.length >= 1
          ? 'Concise blockquote summary present.'
          : 'Add a `> ...` summary line right below the H1 so LLMs immediately grasp what your site does.',
    },
    {
      label: 'H2 sections (## Section)',
      passed: h2Lines.length >= 1,
      level: 'recommended',
      detail:
        h2Lines.length >= 1
          ? `Found ${h2Lines.length} H2 ${h2Lines.length === 1 ? 'section' : 'sections'}.`
          : 'Group your links under `## Section Name` headings (e.g. `## Docs`, `## Optional`).',
    },
    {
      label: 'Markdown link list (- [Title](https://...))',
      passed: linkMatches.length >= 1 && nonHttpsLinks.length === 0,
      level: 'recommended',
      detail:
        linkMatches.length === 0
          ? 'No Markdown list links found (`- [Title](https://...)`).'
          : nonHttpsLinks.length > 0
            ? `${nonHttpsLinks.length} link(s) are relative or missing \`https://\`. Use full absolute URLs.`
            : `All ${linkMatches.length} links use absolute HTTP(S) URLs.`,
    },
    {
      label: 'Clean Markdown (no raw HTML tags)',
      passed: !hasHtml,
      level: 'recommended',
      detail: hasHtml
        ? 'Raw HTML tags detected. Keep `llms.txt` in clean plain Markdown.'
        : 'Plain Markdown only—no HTML clutter.',
    },
  ];

  return {
    checks,
    h1Count: h1Lines.length,
    h2Count: h2Lines.length,
    linkCount: linkMatches.length,
    approxTokens,
  };
}

const FAQS = [
  {
    q: 'What is llms.txt?',
    a: 'llms.txt is a proposed standard (llmstxt.org) for placing a clean, human- and AI-readable Markdown file at /llms.txt on your domain. It gives LLMs and AI coding/search agents a concise summary of your product and direct links to your most important pages without HTML noise.',
  },
  {
    q: 'Where should I host my llms.txt file?',
    a: 'Place it at the root of your website so it is accessible at https://yourdomain.com/llms.txt, served with a plain-text or Markdown content type (for example text/plain; charset=utf-8).',
  },
  {
    q: 'What is the difference between llms.txt and robots.txt?',
    a: 'robots.txt tells web crawlers which paths they are allowed or disallowed from fetching. llms.txt is a curated Markdown index that explains what your product does and points AI assistants to your best documentation, pricing, and feature pages.',
  },
  {
    q: 'What does the ## Optional section do in llms.txt?',
    a: 'According to the llmstxt.org specification, links placed under a `## Optional` H2 heading signal secondary resources (like changelogs or legal pages) that AI agents can skip when working within a tight context window.',
  },
  {
    q: 'Is my data saved on TopSAAS servers?',
    a: 'No. Everything in this generator and validator runs 100% locally in your browser (persisted only in your own localStorage).',
  },
];

export const LlmsTxtGeneratorPage: React.FC<LlmsTxtGeneratorPageProps> = ({
  soundEnabled = false,
}) => {
  const [mode, setMode] = useState<'build' | 'validate'>('build');
  const [state, setState] = useState<LlmsBuilderState>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as LlmsBuilderState;
          if (parsed && Array.isArray(parsed.sections)) return parsed;
        }
      } catch {
        // ignore storage errors
      }
    }
    return PRESETS.saas;
  });

  const [validateInput, setValidateInput] = useState<string>(() => buildLlmsMarkdown(PRESETS.saas));
  const [copied, setCopied] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const generatedMarkdown = useMemo(() => buildLlmsMarkdown(state), [state]);
  const activeText = mode === 'build' ? generatedMarkdown : validateInput;
  const validation = useMemo(() => validateLlmsTxt(activeText), [activeText]);
  const passedCount = validation.checks.filter((c) => c.passed).length;

  useEffect(() => {
    const seo = llmsTxtGeneratorSeo();
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          name: 'TopSAAS llms.txt Generator & Validator',
          url: seo.canonical,
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'All',
          description: seo.description,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'llms.txt Generator', item: seo.canonical },
          ],
        },
        {
          '@type': 'FAQPage',
          mainEntity: FAQS.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        },
      ],
    };

    return applyPageSeo({
      title: seo.title,
      description: seo.description,
      canonical: seo.canonical,
      jsonLdId: 'llms-txt-generator-jsonld',
      jsonLd,
    });
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
      playSound('click', soundEnabled);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = () => {
    playSound('click', soundEnabled);
    const blob = new Blob([activeText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'llms.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const updateSectionHeading = (sectionId: string, heading: string) => {
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.id === sectionId ? { ...s, heading } : s)),
    }));
  };

  const addSection = () => {
    playSound('click', soundEnabled);
    setState((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          id: `sec-${uid()}`,
          heading: 'Resources',
          links: [{ id: `lnk-${uid()}`, title: '', url: '', description: '' }],
        },
      ],
    }));
  };

  const removeSection = (sectionId: string) => {
    playSound('click', soundEnabled);
    setState((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== sectionId),
    }));
  };

  const addLink = (sectionId: string) => {
    playSound('click', soundEnabled);
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              links: [...s.links, { id: `lnk-${uid()}`, title: '', url: '', description: '' }],
            }
          : s
      ),
    }));
  };

  const updateLink = (
    sectionId: string,
    linkId: string,
    field: keyof LlmsLinkItem,
    value: string
  ) => {
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              links: s.links.map((l) => (l.id === linkId ? { ...l, [field]: value } : l)),
            }
          : s
      ),
    }));
  };

  const removeLink = (sectionId: string, linkId: string) => {
    playSound('click', soundEnabled);
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === sectionId
          ? { ...s, links: s.links.filter((l) => l.id !== linkId) }
          : s
      ),
    }));
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-2 sm:px-4 py-6 sm:py-8 space-y-7">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-neutral-500">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            playSound('click', soundEnabled);
            navigateTo('/');
          }}
          className="hover:text-neutral-950 transition-colors"
        >
          Home
        </a>
        <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
        <span className="font-semibold text-neutral-900">llms.txt Generator &amp; Validator</span>
      </nav>

      {/* Header */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-700">
            <Sparkles className="h-3 w-3" />
            Free AI Search Tool
          </span>
          <span className="text-xs font-medium text-neutral-500">
            100% browser-based · Follows llmstxt.org spec
          </span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-950">
          Free <code className="font-mono text-blue-600">llms.txt</code> Generator &amp; Validator
        </h1>
        <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
          Create a clean, spec-compliant <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-xs">/llms.txt</code> file for your SaaS, documentation, or open-source project—or paste an existing file to validate its structure and token footprint.
        </p>
      </header>

      {/* Mode Switcher + Presets */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-neutral-200 bg-neutral-100 p-1">
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              setMode('build');
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              mode === 'build'
                ? 'bg-surface text-neutral-950 shadow-2xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Build &amp; Generate
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              setValidateInput(generatedMarkdown);
              setMode('validate');
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              mode === 'validate'
                ? 'bg-surface text-neutral-950 shadow-2xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Validate Existing
          </button>
        </div>

        {mode === 'build' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-neutral-500 mr-1">Presets:</span>
            {(
              [
                ['saas', 'SaaS App'],
                ['docs', 'API & Docs'],
                ['opensource', 'Open Source'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  setState(PRESETS[key]);
                }}
                className="rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-bold text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 transition-colors cursor-pointer"
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                setState({
                  name: '',
                  baseUrl: 'https://',
                  summary: '',
                  details: '',
                  sections: [
                    {
                      id: `sec-${uid()}`,
                      heading: 'Core Pages',
                      links: [{ id: `lnk-${uid()}`, title: '', url: '', description: '' }],
                    },
                  ],
                });
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1 text-[11px] font-semibold text-neutral-500 hover:text-neutral-900 transition-colors cursor-pointer"
              title="Clear all fields"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Clear</span>
            </button>
          </div>
        )}
      </div>

      {/* Single-Column Workspace */}
      <div className="space-y-6">
        {/* 1. Editor / Input Card */}
        {mode === 'build' ? (
          <div className="rounded-2xl border border-neutral-200 bg-surface p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-neutral-800">
                  Product / Site Name <span className="text-red-500">*</span>
                </span>
                <input
                  type="text"
                  value={state.name}
                  onChange={(e) => setState((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. TopSAAS"
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3.5 py-2.5 text-xs sm:text-[13px] text-neutral-950 focus:border-blue-500 focus:bg-surface focus:outline-none"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-neutral-800">Website URL</span>
                <input
                  type="url"
                  value={state.baseUrl}
                  onChange={(e) => setState((prev) => ({ ...prev, baseUrl: e.target.value }))}
                  placeholder="https://example.com"
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3.5 py-2.5 text-xs sm:text-[13px] text-neutral-950 focus:border-blue-500 focus:bg-surface focus:outline-none"
                />
              </label>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-neutral-800">
                Blockquote Summary (<code className="font-mono text-[11px] text-neutral-500">&gt;</code>)
              </span>
              <textarea
                rows={2}
                value={state.summary}
                onChange={(e) => setState((prev) => ({ ...prev, summary: e.target.value }))}
                placeholder="One concise sentence explaining what your product does and who it is for."
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3.5 py-2.5 text-xs sm:text-[13px] text-neutral-950 focus:border-blue-500 focus:bg-surface focus:outline-none"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-neutral-800">
                Additional Details (Optional)
              </span>
              <textarea
                rows={2}
                value={state.details}
                onChange={(e) => setState((prev) => ({ ...prev, details: e.target.value }))}
                placeholder="Optional key context (pricing model, supported stack, or deployment notes)."
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3.5 py-2.5 text-xs sm:text-[13px] text-neutral-950 focus:border-blue-500 focus:bg-surface focus:outline-none"
              />
            </label>

            {/* Sections */}
            <div className="border-t border-neutral-100 pt-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                  Markdown Sections &amp; Links
                </h2>
                <button
                  type="button"
                  onClick={addSection}
                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-bold text-neutral-800 hover:bg-neutral-100 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Section</span>
                </button>
              </div>

              <div className="space-y-4">
                {state.sections.map((section) => (
                  <div
                    key={section.id}
                    className="rounded-xl border border-neutral-200 bg-neutral-50/50 p-4 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-neutral-400">##</span>
                      <input
                        type="text"
                        value={section.heading}
                        onChange={(e) => updateSectionHeading(section.id, e.target.value)}
                        placeholder="Section Heading (e.g. Docs, Optional)"
                        className="flex-1 rounded-lg border border-neutral-200 bg-surface px-3 py-1.5 text-xs font-bold text-neutral-900 focus:border-blue-500 focus:outline-none"
                      />
                      {state.sections.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSection(section.id)}
                          aria-label="Remove section"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-neutral-200/70 rounded-xl border border-neutral-200/80 bg-surface">
                      {section.links.map((link) => (
                        <div key={link.id} className="p-3 space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={link.title}
                              onChange={(e) =>
                                updateLink(section.id, link.id, 'title', e.target.value)
                              }
                              placeholder="Link title (e.g. Pricing)"
                              className="rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs text-neutral-900 focus:border-blue-500 focus:outline-none"
                            />
                            <div className="flex items-center gap-1.5">
                              <input
                                type="url"
                                value={link.url}
                                onChange={(e) =>
                                  updateLink(section.id, link.id, 'url', e.target.value)
                                }
                                placeholder="https://example.com/pricing"
                                className="flex-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-mono text-neutral-900 focus:border-blue-500 focus:outline-none"
                              />
                              {section.links.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeLink(section.id, link.id)}
                                  aria-label="Remove link"
                                  className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <input
                            type="text"
                            value={link.description}
                            onChange={(e) =>
                              updateLink(section.id, link.id, 'description', e.target.value)
                            }
                            placeholder="Short description of what an LLM will find on this page"
                            className="w-full rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs text-neutral-700 focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => addLink(section.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add link to {section.heading || 'section'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-neutral-200 bg-surface p-5 sm:p-6 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-900">
                Paste your <code className="font-mono">llms.txt</code> Markdown
              </span>
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  setValidateInput('');
                }}
                className="text-xs font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                Clear
              </button>
            </div>
            <textarea
              rows={14}
              value={validateInput}
              onChange={(e) => setValidateInput(e.target.value)}
              placeholder="# Product Name&#10;&#10;> Concise summary..."
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 font-mono text-xs text-neutral-900 leading-relaxed focus:border-blue-500 focus:bg-surface focus:outline-none"
            />
          </div>
        )}

        {/* 2. Output Preview Card */}
        <div className="rounded-2xl border border-neutral-900 bg-ink-950 text-white overflow-hidden shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 sm:px-5 py-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-amber-300" />
              <span className="font-mono text-xs font-bold text-white">llms.txt</span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono-num text-[10.5px] text-neutral-300">
                ~{validation.approxTokens} tokens · {validation.linkCount} links
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-300 px-3 py-1.5 text-xs font-black text-neutral-950 hover:bg-amber-200 transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download llms.txt</span>
              </button>
            </div>
          </div>
          <pre className="max-h-[360px] overflow-auto p-4 sm:p-5 font-mono text-xs leading-relaxed text-neutral-200 whitespace-pre-wrap break-words">
            {activeText}
          </pre>
        </div>

        {/* 3. Spec Check Card */}
        <div className="rounded-2xl border border-neutral-200 bg-surface p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-neutral-900">
              llmstxt.org Spec Check
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono-num text-[11px] font-bold ${
                passedCount === validation.checks.length
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              {passedCount}/{validation.checks.length} passed
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {validation.checks.map((check) => (
              <div
                key={check.label}
                className="flex items-start gap-2.5 rounded-xl border border-neutral-100 bg-neutral-50/70 p-3"
              >
                {check.passed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-neutral-900">{check.label}</p>
                  <p className="text-[11px] text-neutral-600 leading-snug mt-0.5">
                    {check.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* How to deploy */}
      <section className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-5 sm:p-6 space-y-3">
        <h2 className="text-base sm:text-lg font-black text-neutral-950">
          How to deploy <code className="font-mono">llms.txt</code> on your site
        </h2>
        <ol className="list-decimal pl-5 space-y-2 text-xs sm:text-[13px] text-neutral-700 leading-relaxed">
          <li>
            Download the generated <code className="rounded bg-surface px-1.5 py-0.5 font-mono border border-neutral-200">llms.txt</code> and place it in your site&apos;s <code className="rounded bg-surface px-1.5 py-0.5 font-mono border border-neutral-200">public/</code> folder so it resolves at <code className="rounded bg-surface px-1.5 py-0.5 font-mono border border-neutral-200">https://yourdomain.com/llms.txt</code>.
          </li>
          <li>
            Ensure your server returns <code className="rounded bg-surface px-1.5 py-0.5 font-mono border border-neutral-200">text/plain; charset=utf-8</code> and does not block AI crawlers in <code className="rounded bg-surface px-1.5 py-0.5 font-mono border border-neutral-200">robots.txt</code>.
          </li>
          <li>
            Optionally add <code className="rounded bg-surface px-1.5 py-0.5 font-mono border border-neutral-200">&lt;link rel=&quot;alternate&quot; type=&quot;text/plain&quot; href=&quot;/llms.txt&quot; title=&quot;LLMs.txt&quot; /&gt;</code> in your HTML <code className="font-mono">&lt;head&gt;</code>, and check <a href="/llms.txt" target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-600 hover:underline">TopSAAS&apos;s own llms.txt</a> as a live example.
          </li>
        </ol>
      </section>

      {/* TopSAAS CTA */}
      <section className="rounded-2xl border border-neutral-900 bg-ink-950 p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
            Get cited by AI search
          </p>
          <h2 className="text-lg sm:text-xl font-black text-white">
            Include your SaaS in TopSAAS&apos;s own <code className="font-mono">/llms.txt</code>
          </h2>
          <p className="text-xs text-neutral-400">
            Submit your product to TopSAAS to get a permanent dofollow backlink and machine-readable AI search indexing.
          </p>
        </div>
        <a
          href="/submit"
          onClick={(e) => {
            e.preventDefault();
            playSound('click', soundEnabled);
            navigateTo('/submit');
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-4 py-2.5 text-xs font-black text-neutral-950 hover:bg-amber-200 transition-colors cursor-pointer shrink-0"
        >
          <Rocket className="h-3.5 w-3.5" />
          <span>Submit your SaaS</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      </section>

      {/* FAQs */}
      <section aria-labelledby="llms-faq-heading" className="space-y-3">
        <h2 id="llms-faq-heading" className="flex items-center gap-2 text-lg sm:text-xl font-black text-neutral-950">
          <HelpCircle className="h-5 w-5 text-blue-600" />
          <span>Frequently Asked Questions</span>
        </h2>
        <div className="space-y-2.5">
          {FAQS.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={faq.q}
                className="rounded-2xl border border-neutral-200/90 bg-surface shadow-2xs overflow-hidden transition-colors hover:border-neutral-300"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setOpenFaq(isOpen ? null : idx);
                  }}
                  className="flex w-full items-center justify-between gap-3 p-4 text-left cursor-pointer"
                >
                  <h3 className="text-xs sm:text-sm font-bold text-neutral-950">{faq.q}</h3>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-neutral-900' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-neutral-100 px-4 pt-3 pb-4">
                    <p className="text-xs sm:text-[13px] text-neutral-600 leading-relaxed">{faq.a}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
