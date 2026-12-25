import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Loader2, Plug, ShieldCheck } from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { navigateTo } from '../utils/nav';
import { playSound } from '../utils/sound';
import { createMcpAuthCode, getMcpClientInfo } from '../utils/mcpConnections';

interface McpAuthorizePageProps {
  user: User | null;
  authLoaded: boolean;
  soundEnabled: boolean;
  onOpenSignIn: () => void;
}

type OAuthParams = {
  responseType: string;
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string;
};

const SCOPE_ITEMS = [
  'See your TopSAAS account email.',
  'Search TopSAAS products and read listing requirements.',
  'Prepare listings and submit them to review under your account after you approve each one.',
  'Check the status of your TopSAAS listings.',
];

function readParams(): OAuthParams {
  try {
    const params = new URLSearchParams(window.location.search);
    return {
      responseType: (params.get('response_type') || '').trim(),
      clientId: (params.get('client_id') || '').trim(),
      redirectUri: (params.get('redirect_uri') || '').trim(),
      state: params.get('state') || '',
      codeChallenge: (params.get('code_challenge') || '').trim(),
      codeChallengeMethod: (params.get('code_challenge_method') || '').trim(),
      scope: (params.get('scope') || '').trim(),
    };
  } catch {
    return {
      responseType: '',
      clientId: '',
      redirectUri: '',
      state: '',
      codeChallenge: '',
      codeChallengeMethod: '',
      scope: '',
    };
  }
}

function isAllowedRedirect(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (url.protocol === 'https:') return true;
    if (url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')) return true;
    return false;
  } catch {
    return false;
  }
}

function redirectTarget(raw: string): string {
  try {
    return new URL(raw).host;
  } catch {
    return raw;
  }
}

function buildRedirect(redirectUri: string, entries: Record<string, string>): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(entries)) {
    if (value) url.searchParams.set(key, value);
  }
  return url.toString();
}

export const McpAuthorizePage: React.FC<McpAuthorizePageProps> = ({
  user,
  authLoaded,
  soundEnabled,
  onOpenSignIn,
}) => {
  const params = useMemo(readParams, []);
  const [clientName, setClientName] = useState<string>('AI assistant');
  const [registered, setRegistered] = useState<boolean>(false);
  const [registeredRedirects, setRegisteredRedirects] = useState<string[]>([]);
  const [clientLoading, setClientLoading] = useState(true);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validParams =
    params.responseType === 'code' &&
    params.clientId.length > 0 &&
    isAllowedRedirect(params.redirectUri) &&
    /^[A-Za-z0-9_-]{43,128}$/.test(params.codeChallenge) &&
    params.codeChallengeMethod === 'S256';

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Connect your AI app · TopSAAS';
    return () => {
      document.title = prevTitle;
    };
  }, []);

  useEffect(() => {
    if (!validParams) {
      setClientLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const info = await getMcpClientInfo(params.clientId);
      if (cancelled) return;
      setClientName(info.clientName);
      setRegistered(info.registered);
      setRegisteredRedirects(info.redirectUris);
      setClientLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [params.clientId, validParams]);

  const cancelWithRedirect = () => {
    playSound('click', soundEnabled);
    if (validParams) {
      window.location.assign(buildRedirect(params.redirectUri, { error: 'access_denied', state: params.state }));
      return;
    }
    navigateTo('/mcp');
  };

  const handleApprove = async () => {
    if (!user || approving) return;
    if (registered && registeredRedirects.length > 0 && !registeredRedirects.includes(params.redirectUri)) {
      setError('The return address does not match how this app registered. Start again from your AI app.');
      return;
    }
    playSound('click', soundEnabled);
    setApproving(true);
    setError(null);
    const result = await createMcpAuthCode({
      clientId: params.clientId,
      redirectUri: params.redirectUri,
      codeChallenge: params.codeChallenge,
      scope: params.scope || 'mcp',
    });
    if ('error' in result) {
      setApproving(false);
      setError(result.error);
      return;
    }
    playSound('success', soundEnabled);
    window.location.assign(buildRedirect(params.redirectUri, { code: result.code, state: params.state }));
  };

  const shell = (children: React.ReactNode) => (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-1 flex-col justify-center px-4 py-10 font-submission">
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-2xs">
        <div className="flex items-center gap-2 border-b border-neutral-100 bg-neutral-50/70 px-5 py-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-gradient text-[11px] font-black text-white">
            T
          </span>
          <span className="text-sm font-black tracking-tight text-neutral-950">TopSAAS</span>
          <span className="ml-auto inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide text-neutral-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            MCP sign-in
          </span>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
      </div>
      <p className="mt-4 text-center text-[11.5px] font-medium text-neutral-500">
        TopSAAS asks for your approval before any AI app can use your account.
      </p>
    </main>
  );

  if (!validParams) {
    return shell(
      <>
        <h1 className="font-serif text-2xl tracking-tight text-neutral-950">This sign-in link is not valid.</h1>
        <p className="mt-2 text-[13px] font-medium leading-relaxed text-neutral-600">
          The link is missing details from your AI app, or it uses an unsupported sign-in method. Start the connection
          again from your AI app.
        </p>
        <a
          href="/mcp"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            navigateTo('/mcp');
          }}
          className="btn-primary btn-cta mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to MCP server</span>
        </a>
      </>
    );
  }

  if (!authLoaded || clientLoading) {
    return shell(
      <div className="flex items-center justify-center gap-2 py-8 text-sm font-medium text-neutral-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Loading...</span>
      </div>
    );
  }

  if (!user) {
    return shell(
      <>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10.5px] font-bold text-blue-gradient">
          <Plug className="h-3 w-3" />
          Connect an AI app
        </span>
        <h1 className="mt-3 font-serif text-2xl tracking-tight text-neutral-950">
          Connect {clientName} to TopSAAS
        </h1>
        <p className="mt-2 text-[13px] font-medium leading-relaxed text-neutral-600">
          Sign in to your TopSAAS account to continue. {clientName} will ask for your approval before it can submit
          any listing.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              onOpenSignIn();
            }}
            className="btn-primary btn-cta inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white cursor-pointer"
          >
            <span>Sign in to continue</span>
          </button>
          <button
            type="button"
            onClick={cancelWithRedirect}
            className="inline-flex items-center justify-center rounded-xl border border-neutral-200 bg-surface px-4 py-2.5 text-sm font-bold text-neutral-700 transition-colors hover:bg-neutral-50 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </>
    );
  }

  return shell(
    <>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10.5px] font-bold text-blue-gradient">
        <Plug className="h-3 w-3" />
        Connect an AI app
      </span>
      <h1 className="mt-3 font-serif text-2xl tracking-tight text-neutral-950">Connect {clientName}</h1>
      <p className="mt-2 text-[13px] font-medium leading-relaxed text-neutral-600">
        <span className="font-bold text-neutral-900">{clientName}</span> wants to connect to your TopSAAS account.
      </p>

      <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50/70 px-3.5 py-2.5">
        <p className="text-[10px] font-black uppercase tracking-wide text-neutral-400">Signed in as</p>
        <p className="mt-0.5 truncate text-[13px] font-bold text-neutral-900">{user.email || 'your account'}</p>
      </div>

      <p className="mt-4 text-[12.5px] font-bold text-neutral-900">This app will be able to:</p>
      <ul className="mt-2 space-y-2">
        {SCOPE_ITEMS.map((item) => (
          <li key={item} className="flex items-start gap-2 text-[12.5px] font-medium leading-relaxed text-neutral-700">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-gradient" />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <p className="mt-4 rounded-xl border border-neutral-200 bg-surface px-3.5 py-2.5 text-[11.5px] font-medium leading-relaxed text-neutral-500">
        After you approve, you return to <span className="font-bold text-neutral-800">{redirectTarget(params.redirectUri)}</span>.
        Launching on TopSAAS is free. You can revoke this app at any time on the MCP page.
      </p>

      {error && (
        <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-700">
          {error}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleApprove}
          disabled={approving}
          className="btn-primary btn-cta inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
        >
          {approving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-4 w-4" />}
          <span>{approving ? 'Connecting...' : 'Approve and connect'}</span>
        </button>
        <button
          type="button"
          onClick={cancelWithRedirect}
          disabled={approving}
          className="inline-flex items-center justify-center rounded-xl border border-neutral-200 bg-surface px-4 py-2.5 text-sm font-bold text-neutral-700 transition-colors hover:bg-neutral-50 cursor-pointer disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    </>
  );
};
