function isJsonRecord(value) {
    return typeof value === 'object' && value !== null;
}
function buildUrl(baseUrl, path) {
    return `${normalizeRiotBackendUrl(baseUrl)}${path}`;
}
async function requestJson(baseUrl, path, init = {}, bearerToken) {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (bearerToken) {
        headers.set('Authorization', `Bearer ${bearerToken}`);
    }
    let response;
    try {
        response = await fetch(buildUrl(baseUrl, path), {
            ...init,
            headers
        });
    }
    catch (error) {
        const message = error instanceof Error && error.message
            ? error.message
            : 'Network request failed.';
        throw new Error(`Unable to reach Riot backend at ${normalizeRiotBackendUrl(baseUrl)}: ${message}`);
    }
    const rawText = await response.text();
    const payload = rawText ? safeParseJson(rawText) : null;
    if (!response.ok) {
        const message = (isJsonRecord(payload) && typeof payload.error === 'string' && payload.error) ||
            rawText ||
            `${response.status} ${response.statusText}`;
        throw new Error(message);
    }
    return payload;
}
function safeParseJson(raw) {
    try {
        return JSON.parse(raw);
    }
    catch {
        return raw;
    }
}
export function normalizeRiotBackendUrl(url) {
    return url.trim().replace(/\/+$/, '');
}
export async function startRiotLogin(baseUrl) {
    return requestJson(baseUrl, '/api/riot/login/start', {
        method: 'POST'
    });
}
export async function getRiotLoginStatus(baseUrl, sessionId) {
    const query = new URLSearchParams({ sessionId });
    return requestJson(baseUrl, `/api/riot/login/status?${query.toString()}`);
}
export async function getRiotDashboard(baseUrl, appSessionToken) {
    const response = await requestJson(baseUrl, '/api/riot/me', undefined, appSessionToken);
    if (isJsonRecord(response) && 'dashboard' in response && isJsonRecord(response.dashboard)) {
        return response.dashboard;
    }
    return response;
}
export async function logoutRiotSession(baseUrl, appSessionToken) {
    await requestJson(baseUrl, '/api/riot/logout', {
        method: 'POST'
    }, appSessionToken);
}
export async function lookupByRiotId(baseUrl, gameName, tagLine, useDemo = false) {
    return requestJson(baseUrl, '/api/riot/dev/lookup-by-riot-id', {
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
export async function searchPlayerByRiotId(baseUrl, gameName, tagLine, useDemo = false) {
    return requestJson(baseUrl, '/api/riot/search-player', {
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
export function openExternalUrl(url) {
    if (typeof overwolf !== 'undefined' && overwolf.utils?.openUrlInDefaultBrowser) {
        overwolf.utils.openUrlInDefaultBrowser(url);
        return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
}
