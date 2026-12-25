import { supabase } from './supabase';

export interface McpConnection {
  id: string;
  clientName: string;
  scope: string;
  createdAt: number;
  lastUsedAt?: number;
  revokedAt?: number;
}

const mapConnection = (row: Record<string, unknown>): McpConnection => ({
  id: String(row.id),
  clientName: String(row.client_name || 'MCP client'),
  scope: String(row.scope || 'mcp'),
  createdAt: row.created_at ? new Date(String(row.created_at)).getTime() : Date.now(),
  lastUsedAt: row.last_used_at ? new Date(String(row.last_used_at)).getTime() : undefined,
  revokedAt: row.revoked_at ? new Date(String(row.revoked_at)).getTime() : undefined,
});

export async function listMcpConnections(userId: string): Promise<McpConnection[]> {
  try {
    const { data, error } = await supabase
      .from('mcp_oauth_tokens')
      .select('id, client_name, scope, created_at, last_used_at, revoked_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error || !data) return [];
    return (data as unknown as Record<string, unknown>[]).map(mapConnection);
  } catch {
    return [];
  }
}

export async function revokeMcpConnection(connectionId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('mcp_oauth_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', connectionId)
      .is('revoked_at', null);
    return !error;
  } catch {
    return false;
  }
}

export interface McpClientInfo {
  clientName: string;
  redirectUris: string[];
  registered: boolean;
}

// Look up a registered OAuth client for the consent page. Clients that use a
// Client ID Metadata Document URL (https://...) are not in the table and are
// shown by their host name.
export async function getMcpClientInfo(clientId: string): Promise<McpClientInfo> {
  try {
    const { data, error } = await supabase.rpc('get_mcp_oauth_client', { p_client_id: clientId });
    if (!error) {
      const row = Array.isArray(data) ? data[0] : data;
      if (row?.client_name) {
        return {
          clientName: String(row.client_name),
          redirectUris: Array.isArray(row.redirect_uris) ? row.redirect_uris.map(String) : [],
          registered: true,
        };
      }
    }
  } catch {
    // Fall through to the URL-based name.
  }
  try {
    const host = new URL(clientId).hostname;
    return { clientName: host, redirectUris: [], registered: false };
  } catch {
    return { clientName: 'AI assistant', redirectUris: [], registered: false };
  }
}

export async function createMcpAuthCode(params: {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scope?: string;
}): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  try {
    const { data, error } = await supabase.rpc('create_mcp_oauth_code', {
      p_client_id: params.clientId,
      p_redirect_uri: params.redirectUri,
      p_code_challenge: params.codeChallenge,
      p_scope: params.scope || 'mcp',
    });
    if (error || !data) {
      const message = error?.message || '';
      if (/not_authenticated/i.test(message)) return { ok: false, error: 'Sign in to continue.' };
      if (/invalid_redirect_uri/i.test(message)) {
        return { ok: false, error: 'The app sent a return address that does not match its registration.' };
      }
      if (/invalid_client/i.test(message)) return { ok: false, error: 'The app is not a valid MCP client.' };
      if (/does not exist|create_mcp_oauth_code/i.test(message)) {
        return { ok: false, error: 'Sign-in for the MCP server is not set up yet. Run migration 047 in Supabase.' };
      }
      return { ok: false, error: message || 'Could not approve the connection. Try again.' };
    }
    return { ok: true, code: String(data) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not approve the connection.' };
  }
}

export const MCP_SERVER_URL = 'https://www.topsaas.space/api/mcp';
