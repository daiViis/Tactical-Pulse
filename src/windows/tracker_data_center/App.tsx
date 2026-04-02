import React, { useEffect, useState } from 'react';
import {
  RiotCompetitiveMatchSummary,
  RiotDashboardData,
  getRiotDashboard,
  getRiotLoginStatus,
  lookupByRiotId,
  searchPlayerByRiotId,
  logoutRiotSession,
  normalizeRiotBackendUrl,
  openExternalUrl,
  startRiotLogin
} from '../../api/riot-client';

type ConnectionState = 'idle' | 'loading' | 'pending' | 'connected' | 'error';

const STORAGE_KEYS = {
  backendUrl: 'riot.backendUrl',
  appSessionToken: 'riot.appSessionToken',
  pendingSessionId: 'riot.pendingSessionId'
} as const;

const DEFAULT_BACKEND_URL = normalizeRiotBackendUrl(
  import.meta.env.VITE_RIOT_BACKEND_URL ?? 'http://127.0.0.1:8787'
);

const styles = {
  page: {
    width: '100vw',
    minHeight: '100vh',
    margin: 0,
    padding: '28px',
    boxSizing: 'border-box',
    background:
      'radial-gradient(circle at top, rgba(255, 70, 85, 0.16), transparent 35%), linear-gradient(180deg, #091018 0%, #0f1923 52%, #081018 100%)',
    color: '#ece8e1',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  },
  shell: {
    maxWidth: '1180px',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px'
  },
  hero: {
    display: 'grid',
    gridTemplateColumns: '1.4fr 0.9fr',
    gap: '20px',
    alignItems: 'stretch'
  },
  heroCard: {
    border: '1px solid rgba(255, 70, 85, 0.22)',
    backgroundColor: 'rgba(12, 22, 31, 0.9)',
    borderRadius: '20px',
    padding: '26px 28px',
    boxShadow: '0 24px 80px rgba(0, 0, 0, 0.34)'
  },
  overline: {
    margin: 0,
    textTransform: 'uppercase',
    letterSpacing: '0.24em',
    color: '#8b978f',
    fontSize: '12px'
  },
  title: {
    margin: '12px 0 10px',
    fontSize: '40px',
    lineHeight: 1.05,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: '#ff4655'
  },
  body: {
    margin: 0,
    color: '#c7d0cb',
    fontSize: '16px',
    lineHeight: 1.7
  },
  statusPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '10px',
    borderRadius: '999px',
    padding: '10px 14px',
    fontSize: '13px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    border: '1px solid rgba(56, 232, 174, 0.18)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)'
  },
  dot: {
    width: '10px',
    height: '10px',
    borderRadius: '50%'
  },
  formCard: {
    border: '1px solid rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: '18px',
    padding: '22px'
  },
  sectionTitle: {
    margin: 0,
    fontSize: '18px',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: '#ece8e1'
  },
  smallText: {
    margin: '10px 0 0',
    color: '#9aa59f',
    fontSize: '13px',
    lineHeight: 1.6
  },
  input: {
    width: '100%',
    marginTop: '14px',
    borderRadius: '12px',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
    color: '#ece8e1',
    padding: '14px 16px',
    fontSize: '14px',
    boxSizing: 'border-box'
  },
  buttonRow: {
    display: 'flex',
    gap: '12px',
    flexWrap: 'wrap',
    marginTop: '14px'
  },
  primaryButton: {
    border: 'none',
    borderRadius: '12px',
    background: 'linear-gradient(135deg, #ff4655 0%, #f6573c 100%)',
    color: '#091018',
    padding: '13px 18px',
    fontWeight: 800,
    fontSize: '13px',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    cursor: 'pointer'
  },
  secondaryButton: {
    borderRadius: '12px',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    color: '#ece8e1',
    padding: '13px 18px',
    fontWeight: 700,
    fontSize: '13px',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    cursor: 'pointer'
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '20px'
  },
  infoCard: {
    border: '1px solid rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(9, 15, 22, 0.74)',
    borderRadius: '18px',
    padding: '22px'
  },
  statGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: '12px',
    marginTop: '18px'
  },
  statBox: {
    borderRadius: '14px',
    padding: '16px',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.07)'
  },
  statLabel: {
    margin: 0,
    fontSize: '11px',
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: '#8b978f'
  },
  statValue: {
    margin: '8px 0 0',
    fontSize: '24px',
    color: '#ece8e1'
  },
  alert: {
    borderRadius: '16px',
    border: '1px solid rgba(255, 190, 92, 0.2)',
    backgroundColor: 'rgba(255, 190, 92, 0.08)',
    padding: '16px 18px',
    color: '#ffdc9d',
    fontSize: '13px',
    lineHeight: 1.6
  },
  apiList: {
    margin: '14px 0 0',
    paddingLeft: '18px',
    color: '#9aa59f',
    fontSize: '13px',
    lineHeight: 1.8
  }
} satisfies Record<string, React.CSSProperties>;

function readStorage(key: string): string {
  if (typeof window === 'undefined') {
    return '';
  }

  return window.localStorage.getItem(key) ?? '';
}

function writeStorage(key: string, value: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  if (value) {
    window.localStorage.setItem(key, value);
    return;
  }

  window.localStorage.removeItem(key);
}

function getStatusColor(state: ConnectionState): string {
  switch (state) {
    case 'connected':
      return '#38e8ae';
    case 'pending':
      return '#ffbe5c';
    case 'error':
      return '#ff7c7c';
    case 'loading':
      return '#7cbcff';
    default:
      return '#8b978f';
  }
}

function formatRiotId(dashboard: RiotDashboardData | null): string {
  if (!dashboard) {
    return 'No Riot account connected';
  }

  return `${dashboard.account.gameName}#${dashboard.account.tagLine}`;
}

function formatMatchDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

function formatResult(result: RiotCompetitiveMatchSummary['result']): string {
  switch (result) {
    case 'win':
      return 'Victory';
    case 'loss':
      return 'Defeat';
    default:
      return 'Draw';
  }
}

export default function App() {
  const initialBackendUrl = readStorage(STORAGE_KEYS.backendUrl) || DEFAULT_BACKEND_URL;
  const initialPendingSessionId = readStorage(STORAGE_KEYS.pendingSessionId);
  const initialSessionToken = readStorage(STORAGE_KEYS.appSessionToken);

  const [backendUrl, setBackendUrl] = useState(initialBackendUrl);
  const [backendUrlDraft, setBackendUrlDraft] = useState(initialBackendUrl);
  const [pendingSessionId, setPendingSessionId] = useState(initialPendingSessionId);
  const [appSessionToken, setAppSessionToken] = useState(initialSessionToken);
  const [dashboard, setDashboard] = useState<RiotDashboardData | null>(null);
  const [lookupGameName, setLookupGameName] = useState('');
  const [lookupTagLine, setLookupTagLine] = useState('');
  const [searchGameName, setSearchGameName] = useState('');
  const [searchTagLine, setSearchTagLine] = useState('');
  const [searchedDashboard, setSearchedDashboard] = useState<RiotDashboardData | null>(null);
  const [searchMessage, setSearchMessage] = useState(
    'Search a Riot ID to inspect the latest match returned by the backend.'
  );
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    initialPendingSessionId ? 'pending' : initialSessionToken ? 'loading' : 'idle'
  );
  const [statusMessage, setStatusMessage] = useState(
    initialPendingSessionId
      ? 'Waiting for Riot sign-in to finish in your browser.'
      : initialSessionToken
        ? 'Loading saved Riot session...'
        : 'Connect a Riot backend to enable VALORANT account sign-in.'
  );
  const [loginExpiresAt, setLoginExpiresAt] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!backendUrl || pendingSessionId || !appSessionToken) {
      return;
    }

    let cancelled = false;
    setConnectionState('loading');
    setStatusMessage('Loading Riot account and latest competitive match...');

    getRiotDashboard(backendUrl, appSessionToken)
      .then((nextDashboard) => {
        if (cancelled) {
          return;
        }

        setDashboard(nextDashboard);
        setConnectionState('connected');
        setStatusMessage(
          nextDashboard.warning
            ? nextDashboard.warning
            : nextDashboard.latestCompetitiveMatch
            ? 'Riot account connected. Latest competitive match loaded.'
            : 'Riot account connected. No competitive match found yet.'
        );
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        writeStorage(STORAGE_KEYS.appSessionToken, '');
        setAppSessionToken('');
        setDashboard(null);
        setConnectionState('error');
        setStatusMessage(error instanceof Error ? error.message : 'Unable to load Riot session.');
      });

    return () => {
      cancelled = true;
    };
  }, [appSessionToken, backendUrl, pendingSessionId]);

  useEffect(() => {
    if (!backendUrl || !pendingSessionId) {
      return;
    }

    let cancelled = false;
    let timeoutId: number | undefined;

    const pollLoginStatus = async () => {
      try {
        const response = await getRiotLoginStatus(backendUrl, pendingSessionId);

        if (cancelled) {
          return;
        }

        if (response.status === 'connected' && response.appSessionToken) {
          writeStorage(STORAGE_KEYS.pendingSessionId, '');
          writeStorage(STORAGE_KEYS.appSessionToken, response.appSessionToken);
          setPendingSessionId('');
          setAppSessionToken(response.appSessionToken);
          setDashboard(response.dashboard ?? null);
          setConnectionState('connected');
          setStatusMessage(
            response.dashboard?.warning
              ? response.dashboard.warning
              : response.dashboard?.latestCompetitiveMatch
              ? 'Riot sign-in complete. Latest competitive match loaded.'
              : 'Riot sign-in complete. No competitive match found yet.'
          );
          return;
        }

        if (response.status === 'failed') {
          writeStorage(STORAGE_KEYS.pendingSessionId, '');
          setPendingSessionId('');
          setConnectionState('error');
          setStatusMessage(response.error ?? 'Riot sign-in failed.');
          return;
        }

        setConnectionState('pending');
        setStatusMessage('Complete Riot sign-in in your browser, then return to this overlay.');
        timeoutId = window.setTimeout(pollLoginStatus, 2000);
      } catch (error: unknown) {
        if (cancelled) {
          return;
        }

        setConnectionState('pending');
        setStatusMessage(
          error instanceof Error
            ? `${error.message} Retrying sign-in status check...`
            : 'Waiting for Riot backend to confirm sign-in...'
        );
        timeoutId = window.setTimeout(pollLoginStatus, 4000);
      }
    };

    setConnectionState('pending');
    setStatusMessage('Waiting for Riot sign-in to finish in your browser.');
    pollLoginStatus();

    return () => {
      cancelled = true;

      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [backendUrl, pendingSessionId]);

  async function handleSaveBackendUrl(): Promise<void> {
    const nextBackendUrl = normalizeRiotBackendUrl(backendUrlDraft);
    setBackendUrlDraft(nextBackendUrl);
    setBackendUrl(nextBackendUrl);
    writeStorage(STORAGE_KEYS.backendUrl, nextBackendUrl);

    if (nextBackendUrl !== backendUrl) {
      writeStorage(STORAGE_KEYS.pendingSessionId, '');
      writeStorage(STORAGE_KEYS.appSessionToken, '');
      setPendingSessionId('');
      setAppSessionToken('');
      setDashboard(null);
    }

    setConnectionState(nextBackendUrl ? 'idle' : 'error');
    setStatusMessage(
      nextBackendUrl
        ? 'Backend URL saved. Start Riot sign-in when your RSO backend is ready.'
        : 'Set your Riot backend URL first.'
    );
  }

  async function handleStartLogin(): Promise<void> {
    const nextBackendUrl = normalizeRiotBackendUrl(backendUrlDraft || backendUrl);

    if (!nextBackendUrl) {
      setConnectionState('error');
      setStatusMessage('Set the Riot backend URL before starting sign-in.');
      return;
    }

    setIsSubmitting(true);
    setBackendUrl(nextBackendUrl);
    setBackendUrlDraft(nextBackendUrl);
    writeStorage(STORAGE_KEYS.backendUrl, nextBackendUrl);
    writeStorage(STORAGE_KEYS.pendingSessionId, '');
    writeStorage(STORAGE_KEYS.appSessionToken, '');
    setPendingSessionId('');
    setAppSessionToken('');
    setDashboard(null);
    setConnectionState('loading');
    setStatusMessage('Requesting Riot sign-in from your backend...');

    try {
      const response = await startRiotLogin(nextBackendUrl);
      writeStorage(STORAGE_KEYS.pendingSessionId, response.sessionId);
      setPendingSessionId(response.sessionId);
      setLoginExpiresAt(response.expiresAt ?? '');
      setConnectionState('pending');
      setStatusMessage('Riot sign-in opened in your browser. Finish login there to load your stats.');
      openExternalUrl(response.authorizeUrl);
    } catch (error: unknown) {
      setConnectionState('error');
      setStatusMessage(
        error instanceof Error ? error.message : 'Unable to start Riot sign-in from backend.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRefresh(): Promise<void> {
    if (!backendUrl || !appSessionToken) {
      setConnectionState('error');
      setStatusMessage('Sign in first before refreshing match data.');
      return;
    }

    setIsSubmitting(true);
    setConnectionState('loading');
    setStatusMessage('Refreshing latest competitive match...');

    try {
      const nextDashboard = await getRiotDashboard(backendUrl, appSessionToken);
      setDashboard(nextDashboard);
      setConnectionState('connected');
      setStatusMessage(
        nextDashboard.warning
          ? nextDashboard.warning
          : nextDashboard.latestCompetitiveMatch
          ? 'Latest competitive match refreshed.'
          : 'Connected. No competitive match found yet.'
      );
    } catch (error: unknown) {
      setConnectionState('error');
      setStatusMessage(
        error instanceof Error ? error.message : 'Unable to refresh latest competitive match.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleLookupByRiotId(useDemo = false): Promise<void> {
    const nextBackendUrl = normalizeRiotBackendUrl(backendUrlDraft || backendUrl);

    if (!nextBackendUrl) {
      setConnectionState('error');
      setStatusMessage('Set the Riot backend URL before using Riot ID lookup.');
      return;
    }

    if (!useDemo && (!lookupGameName.trim() || !lookupTagLine.trim())) {
      setConnectionState('error');
      setStatusMessage('Enter both Riot game name and tag line.');
      return;
    }

    setIsSubmitting(true);
    setBackendUrl(nextBackendUrl);
    setBackendUrlDraft(nextBackendUrl);
    writeStorage(STORAGE_KEYS.backendUrl, nextBackendUrl);
    setConnectionState('loading');
    setStatusMessage(
      useDemo ? 'Loading demo Riot profile...' : 'Looking up latest competitive match by Riot ID...'
    );

    try {
      const response = await lookupByRiotId(
        nextBackendUrl,
        lookupGameName.trim() || 'DemoPlayer',
        lookupTagLine.trim() || 'EUW',
        useDemo
      );

      writeStorage(STORAGE_KEYS.pendingSessionId, '');
      writeStorage(STORAGE_KEYS.appSessionToken, response.appSessionToken);
      setPendingSessionId('');
      setAppSessionToken(response.appSessionToken);
      setDashboard(response.dashboard);
      setConnectionState('connected');
      setStatusMessage(
        response.dashboard.warning
          ? response.dashboard.warning
          : response.mode === 'demo'
          ? 'Demo profile loaded. Backend wiring is working.'
          : 'Latest competitive match loaded through Riot API key lookup.'
      );
    } catch (error: unknown) {
      setConnectionState('error');
      setStatusMessage(
        error instanceof Error ? error.message : 'Unable to lookup Riot account by Riot ID.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSearchPlayer(useDemo = false): Promise<void> {
    const nextBackendUrl = normalizeRiotBackendUrl(backendUrlDraft || backendUrl);

    if (!nextBackendUrl) {
      setSearchMessage('Set the Riot backend URL before searching players.');
      return;
    }

    if (!useDemo && (!searchGameName.trim() || !searchTagLine.trim())) {
      setSearchMessage('Enter both game name and tag line to search a player.');
      return;
    }

    setIsSubmitting(true);
    setBackendUrl(nextBackendUrl);
    setBackendUrlDraft(nextBackendUrl);
    writeStorage(STORAGE_KEYS.backendUrl, nextBackendUrl);
    setSearchMessage(useDemo ? 'Loading demo player search...' : 'Searching player by Riot ID...');

    try {
      const response = await searchPlayerByRiotId(
        nextBackendUrl,
        searchGameName.trim() || 'DemoPlayer',
        searchTagLine.trim() || 'EUW',
        useDemo
      );

      setSearchedDashboard(response.dashboard);
      setSearchMessage(
        response.dashboard.warning
          ? response.dashboard.warning
          : response.mode === 'demo'
          ? 'Demo player search loaded.'
          : 'Player search loaded through Riot API key lookup.'
      );
    } catch (error: unknown) {
      setSearchMessage(
        error instanceof Error ? error.message : 'Unable to search player by Riot ID.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleLogout(): Promise<void> {
    if (!backendUrl || !appSessionToken) {
      writeStorage(STORAGE_KEYS.pendingSessionId, '');
      writeStorage(STORAGE_KEYS.appSessionToken, '');
      setPendingSessionId('');
      setAppSessionToken('');
      setDashboard(null);
      setConnectionState('idle');
      setStatusMessage('Riot session cleared from overlay.');
      return;
    }

    setIsSubmitting(true);

    try {
      await logoutRiotSession(backendUrl, appSessionToken);
    } catch {
      // Local cleanup still matters even if backend logout is unavailable.
    } finally {
      writeStorage(STORAGE_KEYS.pendingSessionId, '');
      writeStorage(STORAGE_KEYS.appSessionToken, '');
      setPendingSessionId('');
      setAppSessionToken('');
      setDashboard(null);
      setLoginExpiresAt('');
      setConnectionState('idle');
      setStatusMessage('Riot session disconnected.');
      setIsSubmitting(false);
    }
  }

  const latestMatch = dashboard?.latestCompetitiveMatch ?? null;

  return (
    <div style={styles.page}>
      <div style={styles.shell}>
        <section style={styles.hero}>
          <div style={styles.heroCard}>
            <p style={styles.overline}>Tracker Data Center</p>
            <h1 style={styles.title}>Riot Account Sync</h1>
            <p style={styles.body}>
              Connect your Riot account through a backend that owns Riot RSO. Once connected, this
              overlay can load the player identity and the most recent competitive VALORANT match.
            </p>
          </div>

          <div style={{ ...styles.heroCard, display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={styles.statusPill}>
              <span style={{ ...styles.dot, backgroundColor: getStatusColor(connectionState) }} />
              {connectionState}
            </div>
            <div>
              <p style={styles.overline}>Connected Player</p>
              <h2 style={{ margin: '10px 0 0', fontSize: '28px', color: '#ece8e1' }}>
                {formatRiotId(dashboard)}
              </h2>
            </div>
            <p style={{ ...styles.smallText, marginTop: 0 }}>{statusMessage}</p>
          </div>
        </section>

        <section style={styles.grid}>
          <div style={styles.infoCard}>
            <h2 style={styles.sectionTitle}>Backend Connection</h2>
            <p style={styles.smallText}>
              This frontend expects a backend that handles Riot RSO, protects the Riot client
              secret, exchanges auth codes, and returns sanitized player data.
            </p>
            <input
              style={styles.input}
              type="text"
              value={backendUrlDraft}
              onChange={(event) => setBackendUrlDraft(event.target.value)}
              placeholder="https://your-riot-backend.example.com"
            />
            <div style={styles.buttonRow}>
              <button
                type="button"
                style={styles.secondaryButton}
                onClick={() => {
                  setBackendUrlDraft(DEFAULT_BACKEND_URL);
                  setLoginExpiresAt('');
                }}
              >
                Use Default
              </button>
              <button type="button" style={styles.primaryButton} onClick={handleSaveBackendUrl}>
                Save Backend URL
              </button>
              <button
                type="button"
                style={styles.primaryButton}
                onClick={handleStartLogin}
                disabled={isSubmitting}
              >
                Connect Riot Account
              </button>
            </div>
            {loginExpiresAt ? (
              <p style={styles.smallText}>Current login request expires at {formatMatchDate(loginExpiresAt)}.</p>
            ) : null}
            <div style={styles.alert}>
              VALORANT sign-in is not available with a personal Riot API key. Riot RSO requires an
              approved production application, player opt-in, and a backend-owned auth flow.
            </div>
            <div
              style={{
                marginTop: '18px',
                paddingTop: '18px',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)'
              }}
            >
              <h3 style={{ ...styles.sectionTitle, fontSize: '15px' }}>Developer Key Fallback</h3>
              <p style={styles.smallText}>
                For local testing with a personal or development Riot API key, you can lookup your
                own latest match by Riot ID. This is not Riot Sign On.
              </p>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: '12px',
                  marginTop: '12px'
                }}
              >
                <input
                  style={{ ...styles.input, marginTop: 0 }}
                  type="text"
                  value={lookupGameName}
                  onChange={(event) => setLookupGameName(event.target.value)}
                  placeholder="Game name"
                />
                <input
                  style={{ ...styles.input, marginTop: 0 }}
                  type="text"
                  value={lookupTagLine}
                  onChange={(event) => setLookupTagLine(event.target.value)}
                  placeholder="Tag line"
                />
              </div>
              <div style={styles.buttonRow}>
                <button
                  type="button"
                  style={styles.secondaryButton}
                  onClick={() => handleLookupByRiotId(false)}
                  disabled={isSubmitting}
                >
                  Lookup My Stats
                </button>
                <button
                  type="button"
                  style={styles.secondaryButton}
                  onClick={() => handleLookupByRiotId(true)}
                  disabled={isSubmitting}
                >
                  Load Demo Profile
                </button>
              </div>
            </div>
          </div>

          <div style={styles.infoCard}>
            <h2 style={styles.sectionTitle}>Manual Player Search</h2>
            <p style={styles.smallText}>
              Search by Riot ID to inspect a player's latest match returned by the backend. Riot's
              VALORANT policy treats manual player lookup as sensitive; do not use this for
              pre-match scouting, and do not rely on it for production without explicit player
              opt-in through RSO.
            </p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: '12px',
                marginTop: '12px'
              }}
            >
              <input
                style={{ ...styles.input, marginTop: 0 }}
                type="text"
                value={searchGameName}
                onChange={(event) => setSearchGameName(event.target.value)}
                placeholder="Player game name"
              />
              <input
                style={{ ...styles.input, marginTop: 0 }}
                type="text"
                value={searchTagLine}
                onChange={(event) => setSearchTagLine(event.target.value)}
                placeholder="Player tag line"
              />
            </div>
            <div style={styles.buttonRow}>
              <button
                type="button"
                style={styles.secondaryButton}
                onClick={() => handleSearchPlayer(false)}
                disabled={isSubmitting}
              >
                Search Player
              </button>
              <button
                type="button"
                style={styles.secondaryButton}
                onClick={() => handleSearchPlayer(true)}
                disabled={isSubmitting}
              >
                Demo Search
              </button>
            </div>
            <p style={styles.smallText}>{searchMessage}</p>
            <ul style={styles.apiList}>
              <li>
                The backend uses <code>/riot/account/v1/accounts/by-riot-id/{'{gameName}'}/{'{tagLine}'}</code>{' '}
                to resolve the player to a PUUID.
              </li>
              <li>
                It then checks <code>/val/match/v1/matchlists/by-puuid/{'{puuid}'}</code> and
                fetches recent match details to build the summary shown here.
              </li>
            </ul>
            <div style={{ ...styles.buttonRow, marginTop: '6px' }}>
              <button
                type="button"
                style={styles.secondaryButton}
                onClick={handleRefresh}
                disabled={!appSessionToken || isSubmitting}
              >
                Refresh Connected Account
              </button>
              <button
                type="button"
                style={styles.secondaryButton}
                onClick={handleLogout}
                disabled={isSubmitting}
              >
                Disconnect
              </button>
            </div>
          </div>
        </section>

        <section style={styles.infoCard}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '18px',
              alignItems: 'flex-start',
              flexWrap: 'wrap'
            }}
          >
            <div>
              <p style={styles.overline}>Latest Competitive Match</p>
              <h2 style={{ margin: '10px 0 0', fontSize: '30px', color: '#ece8e1' }}>
                {latestMatch ? latestMatch.map : 'No match loaded'}
              </h2>
            </div>
            {latestMatch ? (
              <div
                style={{
                  ...styles.statusPill,
                  borderColor:
                    latestMatch.result === 'win'
                      ? 'rgba(56, 232, 174, 0.2)'
                      : 'rgba(255, 124, 124, 0.2)'
                }}
              >
                <span
                  style={{
                    ...styles.dot,
                    backgroundColor: latestMatch.result === 'win' ? '#38e8ae' : '#ff7c7c'
                  }}
                />
                {formatResult(latestMatch.result)}
              </div>
            ) : null}
          </div>

          {latestMatch ? (
            <>
              <p style={{ ...styles.body, marginTop: '14px' }}>
                {formatMatchDate(latestMatch.startedAt)} on {latestMatch.map} with {latestMatch.agent}.
              </p>
              <div style={styles.statGrid}>
                <div style={styles.statBox}>
                  <p style={styles.statLabel}>Score</p>
                  <p style={styles.statValue}>
                    {latestMatch.score.player} - {latestMatch.score.enemy}
                  </p>
                </div>
                <div style={styles.statBox}>
                  <p style={styles.statLabel}>K / D / A</p>
                  <p style={styles.statValue}>
                    {latestMatch.performance.kills}/{latestMatch.performance.deaths}/
                    {latestMatch.performance.assists}
                  </p>
                </div>
                <div style={styles.statBox}>
                  <p style={styles.statLabel}>ACS</p>
                  <p style={styles.statValue}>{latestMatch.performance.acs ?? 'N/A'}</p>
                </div>
                <div style={styles.statBox}>
                  <p style={styles.statLabel}>Headshots</p>
                  <p style={styles.statValue}>
                    {latestMatch.performance.headshotPercentage !== undefined
                      ? `${latestMatch.performance.headshotPercentage}%`
                      : 'N/A'}
                  </p>
                </div>
              </div>
              <div style={{ ...styles.buttonRow, marginTop: '18px' }}>
                <span style={styles.statusPill}>{latestMatch.queue}</span>
                <span style={styles.statusPill}>Match ID {latestMatch.matchId}</span>
              </div>
            </>
          ) : (
            <div style={{ ...styles.alert, marginTop: '18px' }}>
              No competitive match is available yet. Either the player has not signed in, the
              backend is not implemented, or the backend did not find a recent competitive result.
            </div>
          )}

          {dashboard?.warning ? (
            <div style={{ ...styles.alert, marginTop: '18px' }}>{dashboard.warning}</div>
          ) : null}
        </section>

        {searchedDashboard ? (
          <section style={styles.infoCard}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: '18px',
                alignItems: 'flex-start',
                flexWrap: 'wrap'
              }}
            >
              <div>
                <p style={styles.overline}>Manual Search Result</p>
                <h2 style={{ margin: '10px 0 0', fontSize: '30px', color: '#ece8e1' }}>
                  {searchedDashboard.account.gameName}#{searchedDashboard.account.tagLine}
                </h2>
              </div>
              <span style={styles.statusPill}>{searchedDashboard.account.region}</span>
            </div>

            {searchedDashboard.latestCompetitiveMatch ? (
              <>
                <p style={{ ...styles.body, marginTop: '14px' }}>
                  Latest match on {searchedDashboard.latestCompetitiveMatch.map} with{' '}
                  {searchedDashboard.latestCompetitiveMatch.agent}.
                </p>
                <div style={styles.statGrid}>
                  <div style={styles.statBox}>
                    <p style={styles.statLabel}>Result</p>
                    <p style={styles.statValue}>
                      {formatResult(searchedDashboard.latestCompetitiveMatch.result)}
                    </p>
                  </div>
                  <div style={styles.statBox}>
                    <p style={styles.statLabel}>Score</p>
                    <p style={styles.statValue}>
                      {searchedDashboard.latestCompetitiveMatch.score.player} -{' '}
                      {searchedDashboard.latestCompetitiveMatch.score.enemy}
                    </p>
                  </div>
                  <div style={styles.statBox}>
                    <p style={styles.statLabel}>K / D / A</p>
                    <p style={styles.statValue}>
                      {searchedDashboard.latestCompetitiveMatch.performance.kills}/
                      {searchedDashboard.latestCompetitiveMatch.performance.deaths}/
                      {searchedDashboard.latestCompetitiveMatch.performance.assists}
                    </p>
                  </div>
                  <div style={styles.statBox}>
                    <p style={styles.statLabel}>Headshots</p>
                    <p style={styles.statValue}>
                      {searchedDashboard.latestCompetitiveMatch.performance.headshotPercentage !==
                      undefined
                        ? `${searchedDashboard.latestCompetitiveMatch.performance.headshotPercentage}%`
                        : 'N/A'}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <div style={{ ...styles.alert, marginTop: '18px' }}>
                {searchedDashboard.warning ||
                  'No recent competitive match was returned for this player search.'}
              </div>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}
