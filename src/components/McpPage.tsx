import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Braces,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Loader2,
  Plug,
  ShieldCheck,
  SquareTerminal,
  Trash2,
} from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { navigateTo } from '../utils/nav';
import { playSound } from '../utils/sound';
import {
  listMcpConnections,
  revokeMcpConnection,
  MCP_SERVER_URL,
  type McpConnection,
} from '../utils/mcpConnections';
import { ThemeToggle } from './ThemeToggle';

interface McpPageProps {
  user: User | null;
  soundEnabled: boolean;
  onOpenSignIn: () => void;
}

type ClientTabId =
  | 'codex'
  | 'claude-code'
  | 'chatgpt'
  | 'claude'
  | 'cursor'
  | 'vscode'
  | 'gemini'
  | 'other';

type CodeBlock = {
  label: string;
  language?: string;
  code: string;
};

type ClientTab = {
  id: ClientTabId;
  label: string;
  logo?: string;
  icon?: typeof SquareTerminal;
  steps: string[];
  blocks: CodeBlock[];
};

const SERVER_URL = MCP_SERVER_URL;

const CLIENT_TABS: ClientTab[] = [
  {
    id: 'codex',
    label: 'Codex',
    icon: SquareTerminal,
    steps: [
      'Run the first command in your terminal.',
      'Run codex mcp login topsaas. It opens TopSAAS in your browser. Sign in and approve access.',
      'Start a new Codex session and run /mcp to check the connection.',
    ],
    blocks: [
      { label: 'Terminal', language: 'Terminal', code: `codex mcp add topsaas --url ${SERVER_URL}` },
      { label: 'Terminal', language: 'Terminal', code: 'codex mcp login topsaas' },
      {
        label: '~/.codex/config.toml',
        language: 'TOML',
        code: `[mcp_servers.topsaas]\nurl = "${SERVER_URL}"`,
      },
    ],
  },
  {
    id: 'claude-code',
    label: 'Claude Code',
    logo: '/mcp-logos/claudecode.svg',
    steps: [
      'Run the command in your terminal.',
      'Start Claude Code and run /mcp.',
      'Choose topsaas and select Authenticate. Sign in and approve access in your browser.',
    ],
    blocks: [
      {
        label: 'Terminal',
        language: 'Terminal',
        code: `claude mcp add --transport http --scope user topsaas ${SERVER_URL}`,
      },
    ],
  },
  {
    id: 'chatgpt',
    label: 'ChatGPT',
    logo: '/mcp-logos/openai.svg',
    steps: [
      'In ChatGPT, open Plugins, select +, then Add custom MCP server.',
      'Name it TopSAAS, paste the server URL, and choose OAuth authentication.',
      'Select Install, then approve access on TopSAAS.',
    ],
    blocks: [{ label: 'Server URL', code: SERVER_URL }],
  },
  {
    id: 'claude',
    label: 'Claude',
    logo: '/mcp-logos/claude.svg',
    steps: [
      'Open Customize → Connectors, select Add → Custom → Web.',
      'Name it TopSAAS and paste the server URL.',
      'Select Connect, then approve access on TopSAAS.',
    ],
    blocks: [{ label: 'Server URL', code: SERVER_URL }],
  },
  {
    id: 'cursor',
    label: 'Cursor',
    logo: '/mcp-logos/cursor.svg',
    steps: [
      'Open Cursor Settings → MCP, then edit ~/.cursor/mcp.json and add this server.',
      'Open the MCP panel and select Connect (or Authenticate).',
      'Sign in to TopSAAS in the browser and approve access.',
    ],
    blocks: [
      {
        label: '~/.cursor/mcp.json',
        language: 'JSON',
        code: `{\n  "mcpServers": {\n    "topsaas": {\n      "url": "${SERVER_URL}"\n    }\n  }\n}`,
      },
    ],
  },
  {
    id: 'vscode',
    label: 'VS Code',
    logo: '/mcp-logos/vscode.svg',
    steps: [
      'Run the command, or add the server to .vscode/mcp.json.',
      'Start the server from the MCP view.',
      'Sign in to TopSAAS when VS Code asks.',
    ],
    blocks: [
      {
        label: 'Terminal',
        language: 'Terminal',
        code: `code --add-mcp '{"name":"topsaas","type":"http","url":"${SERVER_URL}"}'`,
      },
      {
        label: '.vscode/mcp.json',
        language: 'JSON',
        code: `{\n  "servers": {\n    "topsaas": {\n      "type": "http",\n      "url": "${SERVER_URL}"\n    }\n  }\n}`,
      },
    ],
  },
  {
    id: 'gemini',
    label: 'Gemini CLI',
    logo: '/mcp-logos/gemini.svg',
    steps: [
      'Run the command in your terminal, or add the server to settings.json.',
      'Start Gemini CLI and connect to the topsaas server.',
      'Sign in to TopSAAS in your browser and approve access.',
    ],
    blocks: [
      {
        label: 'Terminal',
        language: 'Terminal',
        code: `gemini mcp add --transport http --scope user topsaas ${SERVER_URL}`,
      },
      {
        label: '~/.gemini/settings.json',
        language: 'JSON',
        code: `{\n  "mcpServers": {\n    "topsaas": {\n      "httpUrl": "${SERVER_URL}"\n    }\n  }\n}`,
      },
    ],
  },
  {
    id: 'other',
    label: 'Other',
    icon: Braces,
    steps: [
      'Add this server to any client that supports remote MCP servers and OAuth sign-in.',
      'Sign in to TopSAAS and approve access when the client opens your browser.',
      'Check it works: ask “Which TopSAAS account am I connected as?”',
    ],
    blocks: [
      {
        label: 'mcp.json',
        language: 'JSON',
        code: `{\n  "mcpServers": {\n    "topsaas": {\n      "type": "http",\n      "url": "${SERVER_URL}"\n    }\n  }\n}`,
      },
    ],
  },
];

const PROMPTS: { label: string; prompt: string }[] = [
  {
    label: 'Launch',
    prompt:
      'Ask me for my product URL and prepare a TopSAAS listing. Show me the preview, and wait for my approval before you submit.',
  },
  {
    label: 'Preview',
    prompt:
      'Prepare a TopSAAS listing for my product from its homepage. Show me the name, tagline, category, and description, and list anything missing.',
  },
  {
    label: 'Check',
    prompt: 'List my TopSAAS listings and tell me if each one is under review, approved, or rejected.',
  },
  {
    label: 'Find',
    prompt: 'Find AI tools for writing on TopSAAS and show me the top 5 with their page links.',
  },
];

const TOOLS: { name: string; body: string }[] = [
  {
    name: 'search_products',
    body: 'Search listed products by name, tagline, or category. Returns the real TopSAAS listing and page URL for each product.',
  },
  {
    name: 'get_submission_requirements',
    body: 'See the categories, required fields, field limits, and rules for a listing.',
  },
  {
    name: 'prepare_listing',
    body: 'Read the product homepage and build a preview of the listing. Nothing is saved. It shows anything missing.',
  },
  {
    name: 'submit_listing',
    body: 'Send the approved listing to the TopSAAS review queue. Launching is free.',
  },
  {
    name: 'list_my_listings',
    body: 'Find your listings and check if each one is under review, approved, or rejected.',
  },
  {
    name: 'who_am_i',
    body: 'Show the TopSAAS account your AI app is connected to.',
  },
];

const FAQS: { q: string; a: string }[] = [
  {
    q: 'What is the TopSAAS MCP server?',
    a: 'The TopSAAS MCP server connects AI tools like Claude, ChatGPT, Codex, and Cursor to TopSAAS through the Model Context Protocol. Your assistant can search the directory, prepare a listing, and submit it to review from the tools you already use.',
  },
  {
    q: 'Can I launch my product from my AI assistant?',
    a: 'Yes. Your assistant reads your product homepage, prepares the listing, and shows you a preview. After you confirm, it sends the listing to the TopSAAS review queue. Launching on TopSAAS is free.',
  },
  {
    q: 'Is launching free?',
    a: 'Yes. Launching a product on TopSAAS is free. You do not pay inside your AI app, and no tool asks for card details.',
  },
  {
    q: 'Will my assistant submit or change anything without asking?',
    a: 'No. prepare_listing only builds a preview and saves nothing. The server tells your assistant to show you the preview and wait for your approval before it calls submit_listing.',
  },
  {
    q: 'Do I need an API key?',
    a: 'No. You do not copy or paste any key. When you connect the server, your AI app opens TopSAAS in your browser. You sign in to your TopSAAS account and approve access. The app gets its own access token, and you can revoke it on this page at any time.',
  },
  {
    q: 'What can my assistant see in my account?',
    a: 'Your account email, your connected app name, and the listings tied to your account. Product search uses public directory data. Your assistant cannot see your password or payment details.',
  },
  {
    q: 'Which AI tools does it work with?',
    a: 'Any AI tool that supports remote MCP servers and OAuth sign-in. The install guide above covers Codex, Claude Code, ChatGPT, Claude, Cursor, VS Code, and Gemini CLI.',
  },
  {
    q: 'How do I disconnect?',
    a: 'Find the app in Connected apps on this page and select Revoke. The app loses access right away. To use it again, connect it and sign in again.',
  },
];

const formatDate = (ms?: number) =>
  ms ? new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 className="font-serif text-[26px] leading-tight tracking-tight text-neutral-950 sm:text-[30px]">{children}</h2>
);

export const McpPage: React.FC<McpPageProps> = ({ user, soundEnabled, onOpenSignIn }) => {
  const [tab, setTab] = useState<ClientTabId>('codex');
  const [copied, setCopied] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [connections, setConnections] = useState<McpConnection[]>([]);
  const [connectionsLoading, setConnectionsLoading] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const activeClient = useMemo(
    () => CLIENT_TABS.find((item) => item.id === tab) || CLIENT_TABS[0],
    [tab]
  );

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'MCP Server · Launch from your AI agent · TopSAAS';
    return () => {
      document.title = prevTitle;
    };
  }, []);

  const loadConnections = useCallback(async () => {
    if (!user) {
      setConnections([]);
      return;
    }
    setConnectionsLoading(true);
    const rows = await listMcpConnections(user.id);
    setConnections(rows);
    setConnectionsLoading(false);
  }, [user]);

  useEffect(() => {
    setConnectionError(null);
    loadConnections();
  }, [loadConnections]);

  const activeConnections = useMemo(() => connections.filter((c) => !c.revokedAt), [connections]);
  const revokedConnections = useMemo(() => connections.filter((c) => c.revokedAt), [connections]);

  const copyText = async (text: string, tag: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(tag);
      playSound('click', soundEnabled);
      window.setTimeout(() => setCopied((current) => (current === tag ? null : current)), 1600);
    } catch {
      setConnectionError('Could not copy. Select the text and copy it by hand.');
    }
  };

  const handleRevoke = async (connectionId: string) => {
    if (revokingId) return;
    playSound('click', soundEnabled);
    setRevokingId(connectionId);
    setConnectionError(null);
    const ok = await revokeMcpConnection(connectionId);
    setRevokingId(null);
    if (!ok) {
      setConnectionError('Could not revoke the app. Try again.');
      return;
    }
    setConnections((prev) =>
      prev.map((c) => (c.id === connectionId ? { ...c, revokedAt: Date.now() } : c))
    );
  };

  const goBack = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    playSound('click', soundEnabled);
    navigateTo('/');
  };

  return (
    <main className="font-submission mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <div className="flex items-center justify-between gap-3">
        <a
          href="/"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-neutral-500 transition-colors hover:text-neutral-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to TopSAAS</span>
        </a>
        <ThemeToggle />
      </div>

      {/* Hero */}
      <section className="mx-auto mt-6 w-full max-w-3xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-gradient">
          <Plug className="h-3 w-3" />
          TopSAAS MCP Server
        </span>
        <h1 className="mx-auto mt-4 max-w-3xl text-[32px] font-black leading-[1.05] tracking-tight text-neutral-950 sm:text-[46px]">
          Launch and discover from your <span className="text-blue-gradient">AI tools</span>.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm font-medium leading-relaxed text-neutral-600 sm:text-[15px]">
          Connect Claude, ChatGPT, Codex, Cursor, VS Code, and other AI tools to TopSAAS. Research new products,
          prepare your listing, and launch in the directory from the apps you already use.
        </p>

        <div className="mx-auto mt-6 flex max-w-2xl flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-surface px-4 py-3 shadow-2xs">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-neutral-400">Server URL</p>
              <p className="mt-0.5 truncate font-mono-num text-[12.5px] font-bold text-neutral-900 sm:text-[13px]">
                {SERVER_URL}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText(SERVER_URL, 'hero-url')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-3 py-2 text-[11.5px] font-bold text-neutral-800 transition-colors hover:bg-neutral-50 cursor-pointer"
            >
              {copied === 'hero-url' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied === 'hero-url' ? 'Copied' : 'Copy URL'}</span>
            </button>
          </div>
          <a
            href="#connect"
            onClick={(e) => {
              e.preventDefault();
              playSound('click', soundEnabled);
              document.getElementById('connect')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="btn-primary inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-5 py-3 text-sm font-bold text-white cursor-pointer"
          >
            <span>Install guide</span>
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
        <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11.5px] font-medium text-neutral-500">
          <span>Free to launch</span>
          <span aria-hidden="true">·</span>
          <span>No API key to copy</span>
          <span aria-hidden="true">·</span>
          <span>Sign in with your TopSAAS account</span>
          <span aria-hidden="true">·</span>
          <span>Streamable HTTP</span>
        </p>
      </section>

      {/* Connect */}
      <section id="connect" className="mt-12 scroll-mt-24 sm:mt-16">
        <SectionTitle>Connect your app</SectionTitle>
        <p className="mt-3 max-w-2xl text-sm font-medium leading-relaxed text-neutral-600">
          Pick your app, add the TopSAAS server, and sign in when it asks. Your app opens TopSAAS in your browser, and
          you approve access with your account.
        </p>

        <div className="mt-6 overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-2xs">
          <div className="grid grid-cols-4 gap-px border-b border-neutral-200 bg-neutral-200 sm:grid-cols-8">
            {CLIENT_TABS.map((item) => {
              const active = tab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setTab(item.id);
                  }}
                  aria-pressed={active}
                  className={`flex flex-col items-center justify-center gap-2 px-2 py-3.5 text-[11.5px] font-bold transition-colors cursor-pointer sm:py-4 ${
                    active ? 'bg-ink-950 text-white' : 'bg-surface text-neutral-600 hover:bg-neutral-50 hover:text-neutral-950'
                  }`}
                >
                  {item.logo ? (
                    <img
                      src={item.logo}
                      alt=""
                      aria-hidden="true"
                      className={`h-5 w-5 object-contain ${active ? 'brightness-0 invert' : ''}`}
                    />
                  ) : Icon ? (
                    <Icon className="h-5 w-5" strokeWidth={2.2} />
                  ) : null}
                  <span className="leading-none">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-8">
            <div>
              <div className="flex items-center gap-2.5">
                {activeClient.logo ? (
                  <img src={activeClient.logo} alt="" aria-hidden="true" className="h-6 w-6 object-contain" />
                ) : activeClient.icon ? (
                  <activeClient.icon className="h-6 w-6 text-neutral-900" strokeWidth={2.2} />
                ) : null}
                <h3 className="font-serif text-2xl tracking-tight text-neutral-950">{activeClient.label}</h3>
              </div>
              <ol className="mt-4 space-y-3">
                {activeClient.steps.map((step, index) => (
                  <li key={step} className="flex items-start gap-3 text-[13px] font-medium leading-relaxed text-neutral-700">
                    <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-neutral-100 font-mono-num text-[10px] font-black text-neutral-600">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="min-w-0 space-y-3">
              {activeClient.blocks.map((block, index) => {
                const tag = `${activeClient.id}-${index}`;
                return (
                  <div key={tag} className="overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">
                    <div className="flex items-center justify-between gap-2 border-b border-neutral-200 bg-surface px-3.5 py-2">
                      <span className="truncate text-[11px] font-bold text-neutral-500">{block.label}</span>
                      <button
                        type="button"
                        onClick={() => copyText(block.code, tag)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 cursor-pointer"
                      >
                        {copied === tag ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copied === tag ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <pre className="overflow-x-auto p-3.5 text-[12px] leading-relaxed text-neutral-800">
                      <code>{block.code}</code>
                    </pre>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <p className="mt-3 text-[12px] font-medium leading-relaxed text-neutral-500">
          Sign in with your TopSAAS account and approve the permissions you want to grant. To test the connection, ask
          your assistant “Which TopSAAS account am I connected as?”
        </p>
      </section>

      {/* Try a prompt */}
      <section className="mt-12 sm:mt-16">
        <SectionTitle>Try a prompt</SectionTitle>
        <div className="mt-5 divide-y divide-neutral-200 border-y border-neutral-200">
          {PROMPTS.map((item, index) => {
            const tag = `prompt-${index}`;
            return (
              <div key={item.label} className="flex items-center gap-4 py-4">
                <span className="w-16 shrink-0 font-mono-num text-[10px] font-bold uppercase tracking-[0.12em] text-neutral-400 sm:w-20">
                  {item.label}
                </span>
                <p className="min-w-0 flex-1 text-[13px] font-medium leading-relaxed text-neutral-800 sm:text-[14px]">
                  {item.prompt}
                </p>
                <button
                  type="button"
                  onClick={() => copyText(item.prompt, tag)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 py-2 text-[11.5px] font-bold text-neutral-800 transition-colors hover:bg-neutral-50 cursor-pointer"
                >
                  {copied === tag ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">{copied === tag ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* What your assistant can do */}
      <section className="mt-12 sm:mt-16">
        <SectionTitle>What can my assistant do?</SectionTitle>
        <p className="mt-3 max-w-3xl text-sm font-medium leading-relaxed text-neutral-600">
          The Model Context Protocol (MCP) lets your app call tools on TopSAAS. Connecting lets the app search the
          directory and read your listings. You decide when it can submit a new listing. Check the preview before you
          confirm.
        </p>
        <div className="mt-5 divide-y divide-neutral-200 border-y border-neutral-200">
          {TOOLS.map((tool) => (
            <div key={tool.name} className="grid gap-1.5 py-3.5 sm:grid-cols-[minmax(0,280px)_minmax(0,1fr)] sm:gap-6">
              <code className="font-mono-num text-[12.5px] font-bold text-neutral-950">{tool.name}</code>
              <p className="text-[13px] font-medium leading-relaxed text-neutral-600">{tool.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Connected apps */}
      <section id="connections" className="mt-12 scroll-mt-24 sm:mt-16">
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-5 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.14em] text-neutral-500">
                <ShieldCheck className="h-3.5 w-3.5 text-blue-gradient" />
                Connected apps
              </p>
              <p className="mt-1.5 text-sm font-bold text-neutral-950">Your AI apps with access to your account.</p>
            </div>
            {user ? (
              <span className="text-[11.5px] font-semibold text-neutral-500">
                Signed in as {user.email || 'your account'}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  onOpenSignIn();
                }}
                className="btn-primary inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                <span>Sign in</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {!user ? (
            <p className="mt-3 text-[12.5px] font-medium leading-relaxed text-neutral-600">
              Sign in to see and manage the apps connected to your TopSAAS account. You can revoke any app in one
              click.
            </p>
          ) : (
            <div className="mt-4">
              {connectionError && (
                <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-700">
                  {connectionError}
                </p>
              )}
              {connectionsLoading ? (
                <p className="inline-flex items-center gap-2 text-xs font-medium text-neutral-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading connected apps...
                </p>
              ) : connections.length === 0 ? (
                <p className="rounded-xl border border-dashed border-neutral-300 bg-surface px-4 py-5 text-center text-xs font-medium text-neutral-500">
                  No connected apps yet. Add the server URL in your AI app and sign in to connect.
                </p>
              ) : (
                <ul className="divide-y divide-neutral-200 overflow-hidden rounded-xl border border-neutral-200 bg-surface">
                  {[...activeConnections, ...revokedConnections].map((connection) => {
                    const revoked = Boolean(connection.revokedAt);
                    return (
                      <li
                        key={connection.id}
                        className={`flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 ${
                          revoked ? 'bg-neutral-50/70' : 'bg-surface'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-neutral-950">{connection.clientName}</span>
                            {revoked ? (
                              <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-bold text-neutral-500">
                                Revoked
                              </span>
                            ) : (
                              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                Active
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-mono-num text-[11px] font-medium text-neutral-500">
                            Connected {formatDate(connection.createdAt)} · Last used{' '}
                            {connection.lastUsedAt ? formatDate(connection.lastUsedAt) : 'never'}
                          </p>
                        </div>
                        {!revoked && (
                          <button
                            type="button"
                            onClick={() => handleRevoke(connection.id)}
                            disabled={revokingId === connection.id}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-neutral-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer disabled:opacity-50"
                          >
                            {revokingId === connection.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            <span>Revoke</span>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Questions */}
      <section className="mt-12 sm:mt-16">
        <SectionTitle>Questions</SectionTitle>
        <div className="mt-5 divide-y divide-neutral-200 border-y border-neutral-200">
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
                  className="flex w-full items-center justify-between gap-4 py-4 text-left cursor-pointer"
                >
                  <span className="text-sm font-bold text-neutral-950">{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-neutral-400 transition-transform ${open ? 'rotate-180' : ''}`}
                  />
                </button>
                {open && (
                  <p className="max-w-3xl pb-4 text-[13px] font-medium leading-relaxed text-neutral-600">{faq.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer CTA */}
      <section className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl bg-ink-950 px-6 py-8 text-white sm:flex-row sm:items-center sm:px-8">
        <div>
          <h2 className="font-serif text-2xl tracking-tight">Ready when your AI app is.</h2>
          <p className="mt-1.5 max-w-lg text-sm font-medium text-neutral-300">
            Copy the server URL, add it to your AI app, and sign in with TopSAAS. Your first listing is free.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => copyText(SERVER_URL, 'footer-url')}
            className="btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-3 text-sm font-bold text-white cursor-pointer"
          >
            {copied === 'footer-url' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied === 'footer-url' ? 'Copied' : 'Copy server URL'}</span>
          </button>
          <a
            href={SERVER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-white/10"
          >
            <span>Endpoint</span>
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </section>
    </main>
  );
};
