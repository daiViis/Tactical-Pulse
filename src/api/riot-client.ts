export interface RiotAccountSummary {
  puuid: string;
  gameName: string;
  tagLine: string;
  region: string;
}

export interface RiotCompetitiveMatchSummary {
  matchId: string;
  map: string;
  agent: string;
  queue: string;
  startedAt: string;
  result: 'win' | 'loss' | 'draw';
  score: {
    player: number;
    enemy: number;
  };
  performance: {
    kills: number;
    deaths: number;
    assists: number;
    acs?: number;
    headshotPercentage?: number;
  };
}

export interface RiotDashboardData {
  account: RiotAccountSummary;
  latestCompetitiveMatch: RiotCompetitiveMatchSummary | null;
  warning?: string;
}

export interface StartRiotLoginResponse {
  sessionId: string;
  authorizeUrl: string;
  expiresAt?: string;
}

export interface RiotLoginStatusResponse {
  status: 'pending' | 'connected' | 'failed';
  appSessionToken?: string;
  dashboard?: RiotDashboardData;
  error?: string;
}

export interface LookupByRiotIdResponse {
  appSessionToken: string;
  dashboard: RiotDashboardData;
  mode: 'api-key' | 'demo';
}

export interface SearchPlayerResponse {
  dashboard: RiotDashboardData;
  mode: 'api-key' | 'demo';
}

type JsonRecord = Record<string, unknown>;

function isJsonRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null;
}

function buildUrl(baseUrl: string, path: string): string {
  return `${normalizeRiotBackendUrl(baseUrl)}${path}`;
}

async function requestJson<T>(
  baseUrl: string,
  path: string,
  init: RequestInit = {},
  bearerToken?: string
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');

  if (bearerToken) {
    headers.set('Authorization', `Bearer ${bearerToken}`);
  }

  let response: Response;

  try {
    response = await fetch(buildUrl(baseUrl, path), {
      ...init,
      headers
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'Network request failed.';

    throw new Error(`Unable to reach Riot backend at ${normalizeRiotBackendUrl(baseUrl)}: ${message}`);
  }

  const rawText = await response.text();
  const payload = rawText ? safeParseJson(rawText) : null;

  if (!response.ok) {
    const message =
      (isJsonRecord(payload) && typeof payload.error === 'string' && payload.error) ||
      rawText ||
      `${response.status} ${response.statusText}`;

    throw new Error(message);
  }

  return payload as T;
}

function safeParseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export function normalizeRiotBackendUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export async function startRiotLogin(baseUrl: string): Promise<StartRiotLoginResponse> {
  return requestJson<StartRiotLoginResponse>(baseUrl, '/api/riot/login/start', {
    method: 'POST'
  });
}

export async function getRiotLoginStatus(
  baseUrl: string,
  sessionId: string
): Promise<RiotLoginStatusResponse> {
  const query = new URLSearchParams({ sessionId });
  return requestJson<RiotLoginStatusResponse>(baseUrl, `/api/riot/login/status?${query.toString()}`);
}

export async function getRiotDashboard(
  baseUrl: string,
  appSessionToken: string
): Promise<RiotDashboardData> {
  const response = await requestJson<RiotDashboardData | { dashboard: RiotDashboardData }>(
    baseUrl,
    '/api/riot/me',
    undefined,
    appSessionToken
  );

  if (isJsonRecord(response) && 'dashboard' in response && isJsonRecord(response.dashboard)) {
    return response.dashboard as RiotDashboardData;
  }

  return response as RiotDashboardData;
}

export async function logoutRiotSession(baseUrl: string, appSessionToken: string): Promise<void> {
  await requestJson<unknown>(
    baseUrl,
    '/api/riot/logout',
    {
      method: 'POST'
    },
    appSessionToken
  );
}

export async function lookupByRiotId(
  baseUrl: string,
  gameName: string,
  tagLine: string,
  useDemo = false
): Promise<LookupByRiotIdResponse> {
  return requestJson<LookupByRiotIdResponse>(baseUrl, '/api/riot/dev/lookup-by-riot-id', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      gameName,
      tagLine,
      useDemo
    })
  });
}

export async function searchPlayerByRiotId(
  baseUrl: string,
  gameName: string,
  tagLine: string,
  useDemo = false
): Promise<SearchPlayerResponse> {
  return requestJson<SearchPlayerResponse>(baseUrl, '/api/riot/search-player', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      gameName,
      tagLine,
      useDemo
    })
  });
}

export function openExternalUrl(url: string): void {
  if (typeof overwolf !== 'undefined' && overwolf.utils?.openUrlInDefaultBrowser) {
    overwolf.utils.openUrlInDefaultBrowser(url);
    return;
  }

  window.open(url, '_blank', 'noopener,noreferrer');
}
