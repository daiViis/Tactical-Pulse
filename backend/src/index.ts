import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

interface RiotAccountSummary {
  puuid: string;
  gameName: string;
  tagLine: string;
  region: string;
}

interface RiotCompetitiveMatchSummary {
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

interface RiotDashboardData {
  account: RiotAccountSummary;
  latestCompetitiveMatch: RiotCompetitiveMatchSummary | null;
  warning?: string;
}

interface AppSession {
  token: string;
  createdAt: number;
  dashboard: RiotDashboardData;
}

interface PendingLoginSession {
  sessionId: string;
  state: string;
  createdAt: number;
  expiresAt: number;
  status: 'pending' | 'connected' | 'failed';
  error?: string;
  appSessionToken?: string;
  dashboard?: RiotDashboardData;
}

type JsonRecord = Record<string, unknown>;

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
loadEnvFile(resolve(appRoot, '.env'));
loadEnvFile(resolve(appRoot, '.env.local'));

const config = {
  port: toPositiveInt(process.env.PORT, 8787),
  riotApiKey: process.env.RIOT_API_KEY?.trim() ?? '',
  riotClientId: process.env.RIOT_CLIENT_ID?.trim() ?? '',
  riotClientSecret: process.env.RIOT_CLIENT_SECRET?.trim() ?? '',
  riotRedirectUri:
    process.env.RIOT_REDIRECT_URI?.trim() || `http://127.0.0.1:${toPositiveInt(process.env.PORT, 8787)}/auth/riot/callback`,
  riotAuthScopes: process.env.RIOT_AUTH_SCOPES?.trim() || 'openid offline_access',
  riotAuthUrl: 'https://auth.riotgames.com/authorize',
  riotTokenUrl: 'https://auth.riotgames.com/token',
  riotAccountCluster: process.env.RIOT_ACCOUNT_CLUSTER?.trim() || 'europe',
  riotValBaseUrl: normalizeBaseUrl(process.env.RIOT_VAL_BASE_URL?.trim() || 'https://eu.api.riotgames.com')
} as const;

const pendingLogins = new Map<string, PendingLoginSession>();
const appSessions = new Map<string, AppSession>();

const DEMO_DASHBOARD: RiotDashboardData = {
  account: {
    puuid: 'demo-player-puuid',
    gameName: 'DemoPlayer',
    tagLine: 'EUW',
    region: 'eu'
  },
  latestCompetitiveMatch: {
    matchId: 'demo-match-001',
    map: 'Ascent',
    agent: 'Omen',
    queue: 'competitive',
    startedAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    result: 'win',
    score: {
      player: 13,
      enemy: 10
    },
    performance: {
      kills: 21,
      deaths: 14,
      assists: 7,
      acs: 271,
      headshotPercentage: 29
    }
  }
};

const server = createServer(async (request, response) => {
  cleanupSessions();
  setCorsHeaders(response);

  if (request.method === 'OPTIONS') {
    response.writeHead(204);
    response.end();
    return;
  }

  try {
    await routeRequest(request, response);
  } catch (error: unknown) {
    console.error('[RiotBackend] Unhandled error:', error);
    sendJson(response, 500, {
      error: error instanceof Error ? error.message : 'Internal server error.'
    });
  }
});

server.listen(config.port, '127.0.0.1', () => {
  console.log(`[RiotBackend] Listening on http://127.0.0.1:${config.port}`);
  console.log(
    `[RiotBackend] Modes: RSO=${hasRsoConfig() ? 'enabled' : 'disabled'}, API_KEY=${config.riotApiKey ? 'enabled' : 'disabled'}`
  );
});

async function routeRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? `127.0.0.1:${config.port}`}`);

  if (request.method === 'GET' && url.pathname === '/health') {
    sendJson(response, 200, {
      ok: true,
      rsoEnabled: hasRsoConfig(),
      apiKeyEnabled: Boolean(config.riotApiKey),
      accountCluster: config.riotAccountCluster,
      valorantBaseUrl: config.riotValBaseUrl
    });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/riot/login/start') {
    await handleLoginStart(request, response);
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/riot/login/status') {
    await handleLoginStatus(url, response);
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/riot/me') {
    await handleGetDashboard(request, response);
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/riot/logout') {
    await handleLogout(request, response);
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/riot/dev/lookup-by-riot-id') {
    await handleDeveloperLookup(request, response);
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/riot/search-player') {
    await handleSearchPlayer(request, response);
    return;
  }

  if (request.method === 'GET' && url.pathname === '/auth/riot/callback') {
    await handleRiotCallback(url, response);
    return;
  }

  if (request.method === 'GET' && url.pathname === '/auth/dev-login') {
    handleDeveloperLoginPage(url, response);
    return;
  }

  if (request.method === 'POST' && url.pathname === '/auth/dev-login/complete') {
    await handleDeveloperLoginComplete(request, response);
    return;
  }

  sendJson(response, 404, {
    error: `No route for ${request.method} ${url.pathname}`
  });
}

async function handleLoginStart(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const sessionId = randomUUID();
  const state = randomUUID();
  const expiresAt = Date.now() + 10 * 60 * 1000;

  pendingLogins.set(sessionId, {
    sessionId,
    state,
    createdAt: Date.now(),
    expiresAt,
    status: 'pending'
  });

  const authorizeUrl = hasRsoConfig()
    ? buildRiotAuthorizeUrl(state)
    : buildAbsoluteUrl(request, `/auth/dev-login?sessionId=${encodeURIComponent(sessionId)}`);

  sendJson(response, 200, {
    sessionId,
    authorizeUrl,
    expiresAt: new Date(expiresAt).toISOString(),
    mode: hasRsoConfig() ? 'rso' : 'developer-fallback'
  });
}

async function handleLoginStatus(url: URL, response: ServerResponse): Promise<void> {
  const sessionId = url.searchParams.get('sessionId')?.trim() ?? '';

  if (!sessionId) {
    sendJson(response, 400, { error: 'sessionId is required.' });
    return;
  }

  const session = pendingLogins.get(sessionId);

  if (!session) {
    sendJson(response, 404, { error: 'Unknown login session.' });
    return;
  }

  sendJson(response, 200, {
    status: session.status,
    error: session.error,
    appSessionToken: session.appSessionToken,
    dashboard: session.dashboard
  });
}

async function handleGetDashboard(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const token = readBearerToken(request);

  if (!token) {
    sendJson(response, 401, { error: 'Missing app session token.' });
    return;
  }

  const session = appSessions.get(token);

  if (!session) {
    sendJson(response, 401, { error: 'Invalid app session token.' });
    return;
  }

  sendJson(response, 200, session.dashboard);
}

async function handleLogout(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const token = readBearerToken(request);

  if (token) {
    appSessions.delete(token);
  }

  sendJson(response, 200, { ok: true });
}

async function handleDeveloperLookup(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const body = await readJsonBody(request);
  const gameName = asString(body.gameName);
  const tagLine = asString(body.tagLine);
  const useDemo = asBoolean(body.useDemo);

  if (!gameName || !tagLine) {
    sendJson(response, 400, {
      error: 'gameName and tagLine are required.'
    });
    return;
  }

  const dashboard = useDemo
    ? createDemoDashboard(gameName, tagLine)
    : await buildDashboardFromRiotId(gameName, tagLine);

  const token = createAppSession(dashboard);
  sendJson(response, 200, {
    appSessionToken: token,
    dashboard,
    mode: useDemo ? 'demo' : 'api-key'
  });
}

async function handleSearchPlayer(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const body = await readJsonBody(request);
  const gameName = asString(body.gameName);
  const tagLine = asString(body.tagLine);
  const useDemo = asBoolean(body.useDemo);

  if (!gameName || !tagLine) {
    sendJson(response, 400, {
      error: 'gameName and tagLine are required.'
    });
    return;
  }

  const dashboard = useDemo
    ? createDemoDashboard(gameName, tagLine)
    : await buildDashboardFromRiotId(gameName, tagLine);

  sendJson(response, 200, {
    dashboard,
    mode: useDemo ? 'demo' : 'api-key'
  });
}

async function handleRiotCallback(url: URL, response: ServerResponse): Promise<void> {
  const code = url.searchParams.get('code')?.trim() ?? '';
  const state = url.searchParams.get('state')?.trim() ?? '';
  const error = url.searchParams.get('error')?.trim();

  const session = [...pendingLogins.values()].find((entry) => entry.state === state);

  if (!session) {
    sendHtml(
      response,
      400,
      renderResultPage('Riot Sign-In Failed', 'The login session was not found or already expired.')
    );
    return;
  }

  if (error) {
    session.status = 'failed';
    session.error = error;
    sendHtml(response, 400, renderResultPage('Riot Sign-In Failed', `Riot returned: ${escapeHtml(error)}`));
    return;
  }

  if (!code) {
    session.status = 'failed';
    session.error = 'Authorization code missing from callback.';
    sendHtml(response, 400, renderResultPage('Riot Sign-In Failed', 'Authorization code missing from callback.'));
    return;
  }

  try {
    const tokenPayload = await exchangeAuthorizationCode(code);
    const account = await fetchAccountFromRsoToken(tokenPayload.access_token);
    const dashboard = await buildDashboardFromAccount(account);
    const appSessionToken = createAppSession(dashboard);

    session.status = 'connected';
    session.dashboard = dashboard;
    session.appSessionToken = appSessionToken;

    sendHtml(
      response,
      200,
      renderResultPage(
        'Riot Sign-In Complete',
        `Connected ${escapeHtml(account.gameName)}#${escapeHtml(account.tagLine)}. You can return to the overlay now.`
      )
    );
  } catch (callbackError: unknown) {
    session.status = 'failed';
    session.error = callbackError instanceof Error ? callbackError.message : 'Unknown callback error.';
    sendHtml(
      response,
      500,
      renderResultPage(
        'Riot Sign-In Failed',
        `Unable to finish Riot sign-in: ${escapeHtml(session.error)}`
      )
    );
  }
}

function handleDeveloperLoginPage(url: URL, response: ServerResponse): void {
  const sessionId = url.searchParams.get('sessionId')?.trim() ?? '';
  const session = pendingLogins.get(sessionId);

  if (!session) {
    sendHtml(
      response,
      404,
      renderResultPage('Developer Login Missing', 'The development login session was not found or expired.')
    );
    return;
  }

  sendHtml(
    response,
    200,
    `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Valorant Tracker Developer Login</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        background: linear-gradient(180deg, #091018 0%, #0f1923 100%);
        color: #ece8e1;
        font-family: system-ui, sans-serif;
      }
      main {
        width: min(720px, calc(100vw - 32px));
        padding: 28px;
        border-radius: 20px;
        background: rgba(9, 15, 22, 0.92);
        border: 1px solid rgba(255, 70, 85, 0.22);
        box-shadow: 0 30px 100px rgba(0, 0, 0, 0.35);
      }
      h1 {
        margin: 0 0 12px;
        text-transform: uppercase;
        letter-spacing: .06em;
        color: #ff4655;
      }
      p {
        color: #c7d0cb;
        line-height: 1.6;
      }
      form {
        display: grid;
        gap: 12px;
        margin-top: 20px;
      }
      .row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }
      input, button {
        font: inherit;
        border-radius: 12px;
        border: 1px solid rgba(255,255,255,.12);
        padding: 14px 16px;
      }
      input {
        background: rgba(255,255,255,.03);
        color: #ece8e1;
      }
      button {
        cursor: pointer;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: .08em;
      }
      .primary {
        background: linear-gradient(135deg, #ff4655 0%, #f6573c 100%);
        color: #091018;
        border: none;
      }
      .secondary {
        background: rgba(255,255,255,.03);
        color: #ece8e1;
      }
      .note {
        margin-top: 18px;
        padding: 14px 16px;
        border-radius: 14px;
        background: rgba(255, 190, 92, 0.08);
        border: 1px solid rgba(255, 190, 92, 0.18);
        color: #ffdc9d;
        font-size: 13px;
      }
    </style>
  </head>
  <body>
    <main>
      <h1>Developer Login</h1>
      <p>This fallback is for local development only. It is not Riot Sign On. If <code>RIOT_API_KEY</code> is configured, it can fetch the player's latest match using Riot ID. Otherwise you can continue with demo data to test the overlay flow.</p>
      <form method="post" action="/auth/dev-login/complete">
        <input type="hidden" name="sessionId" value="${escapeHtml(sessionId)}" />
        <div class="row">
          <input name="gameName" placeholder="Riot game name" />
          <input name="tagLine" placeholder="Riot tagline" />
        </div>
        <button class="primary" type="submit">Lookup With API Key</button>
      </form>
      <form method="post" action="/auth/dev-login/complete">
        <input type="hidden" name="sessionId" value="${escapeHtml(sessionId)}" />
        <input type="hidden" name="useDemo" value="true" />
        <button class="secondary" type="submit">Continue With Demo Data</button>
      </form>
      <div class="note">For real Riot login, set <code>RIOT_CLIENT_ID</code>, <code>RIOT_CLIENT_SECRET</code>, and a valid <code>RIOT_REDIRECT_URI</code>, then use the normal Connect Riot Account button in the overlay.</div>
    </main>
  </body>
</html>`
  );
}

async function handleDeveloperLoginComplete(
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  const form = await readFormBody(request);
  const sessionId = form.get('sessionId')?.trim() ?? '';
  const session = pendingLogins.get(sessionId);

  if (!session) {
    sendHtml(
      response,
      404,
      renderResultPage('Developer Login Missing', 'The development login session was not found or expired.')
    );
    return;
  }

  try {
    const useDemo = form.get('useDemo') === 'true';
    const gameName = form.get('gameName')?.trim() ?? 'DemoPlayer';
    const tagLine = form.get('tagLine')?.trim() ?? 'EUW';
    const dashboard = useDemo
      ? createDemoDashboard(gameName, tagLine)
      : await buildDashboardFromRiotId(gameName, tagLine);
    const appSessionToken = createAppSession(dashboard);

    session.status = 'connected';
    session.dashboard = dashboard;
    session.appSessionToken = appSessionToken;

    sendHtml(
      response,
      200,
      renderResultPage(
        'Developer Login Complete',
        `Connected ${escapeHtml(dashboard.account.gameName)}#${escapeHtml(dashboard.account.tagLine)}. Return to the overlay now.`
      )
    );
  } catch (developerError: unknown) {
    session.status = 'failed';
    session.error = developerError instanceof Error ? developerError.message : 'Developer login failed.';
    sendHtml(
      response,
      500,
      renderResultPage(
        'Developer Login Failed',
        `Unable to complete developer login: ${escapeHtml(session.error)}`
      )
    );
  }
}

async function buildDashboardFromRiotId(gameName: string, tagLine: string): Promise<RiotDashboardData> {
  if (!config.riotApiKey) {
    throw new Error('RIOT_API_KEY is not configured.');
  }

  const encodedGameName = encodeURIComponent(gameName);
  const encodedTagLine = encodeURIComponent(tagLine);
  const account = await riotApiFetch<RiotAccountSummary>(
    `${buildAccountBaseUrl()}/riot/account/v1/accounts/by-riot-id/${encodedGameName}/${encodedTagLine}`
  );

  return buildDashboardFromAccount({
    puuid: account.puuid,
    gameName: account.gameName,
    tagLine: account.tagLine,
    region: inferRegionLabel(config.riotValBaseUrl)
  });
}

async function buildDashboardFromAccount(account: RiotAccountSummary): Promise<RiotDashboardData> {
  let latestCompetitiveMatch: RiotCompetitiveMatchSummary | null = null;
  let warning: string | undefined;

  if (config.riotApiKey) {
    try {
      latestCompetitiveMatch = await fetchLatestCompetitiveMatch(account.puuid);
    } catch (error: unknown) {
      warning =
        error instanceof Error
          ? error.message
          : 'Unable to fetch VALORANT match history for this account with the current Riot key.';
    }
  }

  return {
    account,
    latestCompetitiveMatch,
    warning
  };
}

async function fetchLatestCompetitiveMatch(puuid: string): Promise<RiotCompetitiveMatchSummary | null> {
  const matchListPayload = await riotApiFetch<unknown>(
    `${config.riotValBaseUrl}/val/match/v1/matchlists/by-puuid/${encodeURIComponent(puuid)}`
  );

  const entries = extractHistoryEntries(matchListPayload);
  let fallbackSummary: RiotCompetitiveMatchSummary | null = null;

  for (const entry of entries.slice(0, 10)) {
    const matchId = extractMatchId(entry);

    if (!matchId) {
      continue;
    }

    const detail = await riotApiFetch<unknown>(
      `${config.riotValBaseUrl}/val/match/v1/matches/${encodeURIComponent(matchId)}`
    );

    const summary = buildCompetitiveMatchSummary(detail, puuid, matchId);

    if (!summary) {
      continue;
    }

    if (!fallbackSummary) {
      fallbackSummary = summary;
    }

    if (summary.queue.toLowerCase().includes('competitive')) {
      return summary;
    }
  }

  return fallbackSummary;
}

function buildCompetitiveMatchSummary(
  payload: unknown,
  puuid: string,
  fallbackMatchId: string
): RiotCompetitiveMatchSummary | null {
  const record = asRecord(payload);
  const players = extractPlayerEntries(record);
  const player = players.find((entry) => {
    const subject = asString(asRecord(entry).puuid) || asString(asRecord(entry).subject);
    return subject === puuid;
  });

  if (!player) {
    return null;
  }

  const playerRecord = asRecord(player);
  const statsRecord = asRecord(playerRecord.stats);
  const playerTeamId = asString(playerRecord.teamId) || asString(playerRecord.team) || 'Blue';
  const teams = extractTeamEntries(record);
  const playerTeam = teams.find((entry) => normalizeLabel(asString(asRecord(entry).teamId)) === normalizeLabel(playerTeamId));
  const enemyTeam = teams.find((entry) => normalizeLabel(asString(asRecord(entry).teamId)) !== normalizeLabel(playerTeamId));

  const playerScore = toNumber(asRecord(playerTeam ?? {}).roundsWon) ?? toNumber(asRecord(playerTeam ?? {}).wonRounds) ?? 0;
  const enemyScore = toNumber(asRecord(enemyTeam ?? {}).roundsWon) ?? toNumber(asRecord(enemyTeam ?? {}).wonRounds) ?? 0;

  const headshots =
    toNumber(statsRecord.headshots) ??
    toNumber(statsRecord.headShots) ??
    toNumber(asRecord(statsRecord.scoreDetails).headshots) ??
    0;
  const kills = toNumber(statsRecord.kills) ?? 0;
  const deaths = toNumber(statsRecord.deaths) ?? 0;
  const assists = toNumber(statsRecord.assists) ?? 0;
  const combatScore = toNumber(statsRecord.score) ?? toNumber(statsRecord.combatScore) ?? undefined;
  const headshotPercentage = kills > 0 ? Math.round((headshots / kills) * 100) : undefined;
  const queue = extractQueueLabel(record) || 'unknown';

  return {
    matchId: extractMatchId(record) || fallbackMatchId,
    map: humanizeGameAsset(extractMapLabel(record) || 'Unknown Map'),
    agent: humanizeGameAsset(asString(playerRecord.characterId) || asString(playerRecord.character) || 'Unknown Agent'),
    queue,
    startedAt: new Date(extractGameStartTime(record) ?? Date.now()).toISOString(),
    result: playerScore === enemyScore ? 'draw' : playerScore > enemyScore ? 'win' : 'loss',
    score: {
      player: playerScore,
      enemy: enemyScore
    },
    performance: {
      kills,
      deaths,
      assists,
      acs: combatScore,
      headshotPercentage
    }
  };
}

async function exchangeAuthorizationCode(code: string): Promise<{ access_token: string }> {
  if (!hasRsoConfig()) {
    throw new Error('RIOT_CLIENT_ID and RIOT_CLIENT_SECRET must be configured for RSO.');
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.riotRedirectUri
  });

  const credentials = Buffer.from(`${config.riotClientId}:${config.riotClientSecret}`).toString('base64');

  return fetchJson<{ access_token: string }>(config.riotTokenUrl, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json'
    },
    body: body.toString()
  });
}

async function fetchAccountFromRsoToken(accessToken: string): Promise<RiotAccountSummary> {
  const accountPayload = await fetchJson<unknown>(`${buildAccountBaseUrl()}/riot/account/v1/accounts/me`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json'
    }
  });

  const record = asRecord(accountPayload);

  return {
    puuid: asString(record.puuid),
    gameName: asString(record.gameName),
    tagLine: asString(record.tagLine),
    region: inferRegionLabel(config.riotValBaseUrl)
  };
}

async function riotApiFetch<T>(url: string): Promise<T> {
  if (!config.riotApiKey) {
    throw new Error('RIOT_API_KEY is not configured.');
  }

  return fetchJson<T>(url, {
    method: 'GET',
    headers: {
      'X-Riot-Token': config.riotApiKey,
      Accept: 'application/json'
    }
  });
}

async function fetchJson<T>(url: string, init: RequestInit): Promise<T> {
  const result = await fetch(url, init);
  const rawText = await result.text();
  const parsed = rawText ? safeParseJson(rawText) : null;

  if (!result.ok) {
    const message = buildFetchErrorMessage(result.status, result.statusText, parsed, rawText);

    throw new Error(message);
  }

  return parsed as T;
}

function createAppSession(dashboard: RiotDashboardData): string {
  const token = randomUUID();
  appSessions.set(token, {
    token,
    createdAt: Date.now(),
    dashboard
  });
  return token;
}

function buildRiotAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: config.riotClientId,
    redirect_uri: config.riotRedirectUri,
    response_type: 'code',
    scope: config.riotAuthScopes,
    state
  });

  return `${config.riotAuthUrl}?${params.toString()}`;
}

function renderResultPage(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        background: linear-gradient(180deg, #091018 0%, #0f1923 100%);
        color: #ece8e1;
        font-family: system-ui, sans-serif;
      }
      main {
        width: min(640px, calc(100vw - 32px));
        padding: 28px;
        border-radius: 20px;
        background: rgba(9, 15, 22, 0.92);
        border: 1px solid rgba(255, 70, 85, 0.22);
        box-shadow: 0 30px 100px rgba(0, 0, 0, 0.35);
      }
      h1 {
        margin: 0 0 12px;
        text-transform: uppercase;
        letter-spacing: .06em;
        color: #ff4655;
      }
      p {
        color: #c7d0cb;
        line-height: 1.6;
      }
    </style>
  </head>
  <body>
    <main>
      <h1>${escapeHtml(title)}</h1>
      <p>${body}</p>
    </main>
  </body>
</html>`;
}

function createDemoDashboard(gameName: string, tagLine: string): RiotDashboardData {
  return {
    account: {
      ...DEMO_DASHBOARD.account,
      gameName,
      tagLine
    },
    latestCompetitiveMatch: DEMO_DASHBOARD.latestCompetitiveMatch
  };
}

function cleanupSessions(): void {
  const now = Date.now();

  for (const [sessionId, session] of pendingLogins.entries()) {
    if (session.expiresAt < now) {
      pendingLogins.delete(sessionId);
    }
  }

  for (const [token, session] of appSessions.entries()) {
    if (session.createdAt < now - 1000 * 60 * 60 * 24 * 7) {
      appSessions.delete(token);
    }
  }
}

function setCorsHeaders(response: ServerResponse): void {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
}

function sendJson(response: ServerResponse, statusCode: number, payload: unknown): void {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8'
  });
  response.end(JSON.stringify(payload));
}

function sendHtml(response: ServerResponse, statusCode: number, html: string): void {
  response.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8'
  });
  response.end(html);
}

async function readJsonBody(request: IncomingMessage): Promise<JsonRecord> {
  const raw = await readRawBody(request);

  if (!raw) {
    return {};
  }

  const parsed = safeParseJson(raw);
  return asRecord(parsed);
}

async function readFormBody(request: IncomingMessage): Promise<URLSearchParams> {
  const raw = await readRawBody(request);
  return new URLSearchParams(raw);
}

async function readRawBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];

  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return Buffer.concat(chunks).toString('utf8');
}

function readBearerToken(request: IncomingMessage): string {
  const header = request.headers.authorization ?? '';
  return header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
}

function extractHistoryEntries(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }

  const record = asRecord(payload);
  const history = record.history;
  const matches = record.matches;

  if (Array.isArray(history)) {
    return history;
  }

  if (Array.isArray(matches)) {
    return matches;
  }

  return [];
}

function extractPlayerEntries(payload: JsonRecord): unknown[] {
  if (Array.isArray(payload.players)) {
    return payload.players;
  }

  const playersRecord = asRecord(payload.players);

  if (Array.isArray(playersRecord.allPlayers)) {
    return playersRecord.allPlayers;
  }

  return [];
}

function extractTeamEntries(payload: JsonRecord): unknown[] {
  if (Array.isArray(payload.teams)) {
    return payload.teams;
  }

  const teamsRecord = asRecord(payload.teams);

  if (teamsRecord.red || teamsRecord.blue) {
    return [
      { teamId: 'Red', ...asRecord(teamsRecord.red) },
      { teamId: 'Blue', ...asRecord(teamsRecord.blue) }
    ];
  }

  return [];
}

function extractMatchId(payload: unknown): string {
  const record = asRecord(payload);

  return (
    asString(record.matchId) ||
    asString(asRecord(record.metadata).matchid) ||
    asString(asRecord(record.metadata).matchId) ||
    asString(asRecord(record.matchInfo).matchId)
  );
}

function extractQueueLabel(payload: JsonRecord): string {
  const candidates = [
    payload.queue,
    payload.queueId,
    asRecord(payload.matchInfo).queueId,
    asRecord(payload.metadata).queueId,
    asRecord(payload.metadata).modeName,
    asRecord(payload.metadata).gameMode
  ];

  for (const candidate of candidates) {
    const value = asString(candidate);
    if (value) {
      return humanizeGameAsset(value);
    }
  }

  return '';
}

function extractMapLabel(payload: JsonRecord): string {
  return (
    asString(payload.map) ||
    asString(asRecord(payload.metadata).map) ||
    asString(asRecord(payload.matchInfo).mapId) ||
    asString(asRecord(payload.matchInfo).map)
  );
}

function extractGameStartTime(payload: JsonRecord): number | undefined {
  return (
    toNumber(payload.gameStartMillis) ??
    toNumber(payload.gameStartTimeMillis) ??
    toNumber(asRecord(payload.matchInfo).gameStartMillis) ??
    toNumber(asRecord(payload.matchInfo).gameStartTimeMillis) ??
    toNumber(asRecord(payload.metadata).gameStartMillis) ??
    toNumber(asRecord(payload.metadata).startedAt)
  );
}

function buildAccountBaseUrl(): string {
  return `https://${config.riotAccountCluster}.api.riotgames.com`;
}

function buildAbsoluteUrl(request: IncomingMessage, path: string): string {
  const host = request.headers.host ?? `127.0.0.1:${config.port}`;
  return `http://${host}${path}`;
}

function hasRsoConfig(): boolean {
  return Boolean(config.riotClientId && config.riotClientSecret);
}

function normalizeBaseUrl(value: string): string {
  return value.replace(/\/+$/, '');
}

function inferRegionLabel(baseUrl: string): string {
  return new URL(baseUrl).hostname.split('.')[0] ?? 'unknown';
}

function humanizeGameAsset(value: string): string {
  const segment = value.split('/').filter(Boolean).pop() ?? value;
  return segment
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
}

function safeParseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function asRecord(value: unknown): JsonRecord {
  return typeof value === 'object' && value !== null ? (value as JsonRecord) : {};
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asBoolean(value: unknown): boolean {
  return value === true || value === 'true';
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
}

function normalizeLabel(value: string): string {
  return value.trim().toLowerCase();
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function loadEnvFile(filePath: string): void {
  if (!existsSync(filePath)) {
    return;
  }

  const contents = readFileSync(filePath, 'utf8');

  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();

    if (!line || line.startsWith('#')) {
      continue;
    }

    const separator = line.indexOf('=');

    if (separator < 0) {
      continue;
    }

    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();

    if (!(key in process.env)) {
      process.env[key] = stripWrappingQuotes(value);
    }
  }
}

function stripWrappingQuotes(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }

  return value;
}

function toPositiveInt(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function buildFetchErrorMessage(
  statusCode: number,
  statusText: string,
  parsed: unknown,
  rawText: string
): string {
  const record = asRecord(parsed);
  const statusRecord = asRecord(record.status);
  const riotMessage =
    asString(statusRecord.message) ||
    asString(record.message) ||
    asString(record.error) ||
    rawText;

  if (statusCode === 401) {
    return riotMessage
      ? `Riot API returned 401 Unauthorized: ${riotMessage}. The configured RIOT_API_KEY is missing, expired, or invalid.`
      : 'Riot API returned 401 Unauthorized. The configured RIOT_API_KEY is missing, expired, or invalid.';
  }

  if (statusCode === 403) {
    return riotMessage
      ? `Riot API returned 403 Forbidden: ${riotMessage}. Check whether this key is allowed for the requested product and route.`
      : 'Riot API returned 403 Forbidden. Check whether this key is allowed for the requested product and route.';
  }

  if (statusCode === 404) {
    return riotMessage
      ? `Riot API returned 404 Not Found: ${riotMessage}. The Riot ID may be wrong, or the player data is unavailable on this route.`
      : 'Riot API returned 404 Not Found. The Riot ID may be wrong, or the player data is unavailable on this route.';
  }

  return riotMessage || `${statusCode} ${statusText}`;
}
