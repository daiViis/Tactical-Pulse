import { RpcPayload } from 'shared-types';

let socket: WebSocket | null = null;

export function connectToBridge() {
  if (socket) return;
  
  socket = new WebSocket('ws://127.0.0.1:8080');
  
  socket.onopen = () => {
    console.log('[BridgeClient] Connected to Discord RPC Bridge');
  };
  
  socket.onerror = (error) => {
    console.error('[BridgeClient] Connection error:', error);
  };
  
  socket.onclose = () => {
    console.log('[BridgeClient] Disconnected. Reconnecting in 5s...');
    socket = null;
    setTimeout(connectToBridge, 5000);
  };
}

export function sendPresenceUpdate(payload: RpcPayload) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  } else {
    console.warn('[BridgeClient] Socket not connected, dropping update.');
  }
}
