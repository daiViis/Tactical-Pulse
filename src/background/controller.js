import { connectToBridge, sendPresenceUpdate } from '../api/bridge-client';
console.log('[Background] Initializing Valorant Tracker Controller...');
// Window Names from manifest.json
var Windows;
(function (Windows) {
    Windows["BACKGROUND"] = "background";
    Windows["DESKTOP"] = "desktop";
    Windows["TRACKER_DATA_CENTER"] = "tracker_data_center";
    Windows["POST_MATCH"] = "post_match";
})(Windows || (Windows = {}));
function openWindow(name) {
    return new Promise((resolve, reject) => {
        overwolf.windows.obtainDeclaredWindow(name, (res) => {
            if (res.success) {
                overwolf.windows.restore(res.window.id, (result) => {
                    if (result.success) {
                        resolve(res.window);
                    }
                    else {
                        reject(result.error);
                    }
                });
            }
            else {
                reject(res.error);
            }
        });
    });
}
// Open Tactical Brief (Tracker Data Center) on startup or extension launch
function initApp() {
    console.log('[Background] Initializing application windows...');
    openWindow(Windows.TRACKER_DATA_CENTER)
        .then(() => console.log('[Background] Tactical Brief window triggered successfully'))
        .catch((err) => {
        console.error('[Background] Critical error opening Tactical Brief:', err);
        // Fallback: try one more time after a short delay
        setTimeout(() => {
            openWindow(Windows.TRACKER_DATA_CENTER)
                .catch(e => console.error('[Background] Final attempt to open window failed:', e));
        }, 2000);
    });
}
// Ensure init runs even if launched via hotkey or tray
overwolf.extensions.onAppLaunchTriggered.addListener(initApp);
initApp(); // Run immediately for initial launch
connectToBridge();
const REQUIRED_FEATURES = ['gep_internal', 'match_info', 'kill', 'death', 'match_outcome'];
const RETRY_INTERVAL_MS = 10000; // 10 seconds timeout for recovery
const VALORANT_CLASS_ID = 21640;
let currentState = {
    phase: 'LOBBY',
    map: '',
    agent: '',
    score: { player: 0, enemy: 0 },
    stats: { kills: 0, deaths: 0, assists: 0 },
    matchId: '',
    isClutching: false
};
// Retry & Recovery logiky pro registraci eventů
function registerEvents() {
    overwolf.games.events.setRequiredFeatures(REQUIRED_FEATURES, (info) => {
        if (info.success) {
            console.log('[Background] Successfully set required features:', info);
            // Prevence duplicitních listenerů
            overwolf.games.events.onNewEvents.removeListener(handleNewEvents);
            overwolf.games.events.onInfoUpdates2.removeListener(handleInfoUpdate);
            overwolf.games.events.onNewEvents.addListener(handleNewEvents);
            overwolf.games.events.onInfoUpdates2.addListener(handleInfoUpdate);
        }
        else {
            console.warn(`[Background] Failed to set required features, retrying in ${RETRY_INTERVAL_MS / 1000}s...`, info);
            setTimeout(registerEvents, RETRY_INTERVAL_MS);
        }
    });
}
function handleNewEvents(e) {
    let changed = false;
    e.events.forEach(event => {
        if (event.name === 'match_start') {
            currentState.phase = 'INGAME';
            changed = true;
        }
        if (event.name === 'match_end') {
            currentState.phase = 'POSTGAME';
            changed = true;
        }
        if (event.name === 'kill') {
            currentState.stats.kills++;
            changed = true;
        }
        if (event.name === 'death') {
            currentState.stats.deaths++;
            changed = true;
        }
        // Další mapování specifik jako je isClutching...
    });
    if (changed)
        updateDiscord(currentState);
}
function handleInfoUpdate(e) {
    let changed = false;
    const info = e.info;
    if (info.match_info) {
        if (info.match_info.map) {
            currentState.map = info.match_info.map;
            changed = true;
        }
        if (info.match_info.pseudo_match_id) {
            currentState.matchId = info.match_info.pseudo_match_id;
            changed = true;
        }
    }
    if (changed)
        updateDiscord(currentState);
}
function updateDiscord(state) {
    sendPresenceUpdate({
        type: 'UPDATE_PRESENCE',
        data: state
    });
}
// Inicializace pouze pokud je spuštěn Valorant
overwolf.games.onGameInfoUpdated.addListener((res) => {
    if (res && res.gameInfo && res.gameInfo.isRunning && res.gameInfo.classId === VALORANT_CLASS_ID) {
        registerEvents();
    }
});
overwolf.games.getRunningGameInfo((res) => {
    if (res && res.isRunning && res.classId === VALORANT_CLASS_ID) {
        registerEvents();
    }
});
