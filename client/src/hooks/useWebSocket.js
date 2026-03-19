/**
 * WebSocket hook for real-time communication with the backend.
 * Auto-reconnects on disconnect. Provides send/subscribe interface.
 */

import { useEffect, useRef, useCallback, useState } from 'react';

export function useWebSocket() {
  const wsRef = useRef(null);
  const listenersRef = useRef(new Map());
  const reconnectTimerRef = useRef(null);
  const [connected, setConnected] = useState(false);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

    ws.onopen = () => {
      console.log('[WS] Connected');
      setConnected(true);
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        const handlers = listenersRef.current.get(message.type) || [];
        handlers.forEach((handler) => handler(message));

        // Also notify wildcard listeners
        const wildcardHandlers = listenersRef.current.get('*') || [];
        wildcardHandlers.forEach((handler) => handler(message));
      } catch (err) {
        console.error('[WS] Failed to parse message:', err);
      }
    };

    ws.onclose = () => {
      console.log('[WS] Disconnected, reconnecting in 3s...');
      setConnected(false);
      reconnectTimerRef.current = setTimeout(connect, 3000);
    };

    ws.onerror = (err) => {
      console.error('[WS] Error:', err);
      ws.close();
    };

    wsRef.current = ws;
  }, []);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((type, payload = {}) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, ...payload }));
    }
  }, []);

  const subscribe = useCallback((type, handler) => {
    if (!listenersRef.current.has(type)) {
      listenersRef.current.set(type, []);
    }
    listenersRef.current.get(type).push(handler);

    // Return unsubscribe function
    return () => {
      const handlers = listenersRef.current.get(type) || [];
      listenersRef.current.set(
        type,
        handlers.filter((h) => h !== handler)
      );
    };
  }, []);

  return { connected, send, subscribe };
}
