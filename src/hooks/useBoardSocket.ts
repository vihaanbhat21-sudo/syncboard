"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BoardState,
  ClientMessage,
  ServerMessage,
} from "@/lib/types";

export type ConnectionStatus = "connecting" | "connected" | "reconnecting";

const DEFAULT_WS_URL =
  process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:3001";

const INITIAL_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 10_000;
const APP_PING_INTERVAL_MS = 25_000;

interface UseBoardSocket {
  state: BoardState;
  status: ConnectionStatus;
  send: (message: ClientMessage) => void;
}

/**
 * Manages the WebSocket connection to the SyncBoard server:
 *  - Receives full-state snapshots and exposes them as React state.
 *  - Sends client messages (add/edit/delete/move).
 *  - Reconnects automatically with exponential backoff + jitter.
 *  - Sends a periodic application-level ping to keep the link warm.
 */
export function useBoardSocket(url: string = DEFAULT_WS_URL): UseBoardSocket {
  const [state, setState] = useState<BoardState>({ cards: {} });
  const [status, setStatus] = useState<ConnectionStatus>("connecting");

  const socketRef = useRef<WebSocket | null>(null);
  const backoffRef = useRef(INITIAL_BACKOFF_MS);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const closedByUserRef = useRef(false);

  const connect = useCallback(() => {
    // Clean up any prior socket before opening a new one.
    if (socketRef.current) {
      socketRef.current.onclose = null;
      socketRef.current.close();
    }

    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      scheduleReconnect();
      return;
    }
    socketRef.current = socket;

    socket.onopen = () => {
      backoffRef.current = INITIAL_BACKOFF_MS;
      setStatus("connected");

      pingTimerRef.current = setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: "ping" }));
        }
      }, APP_PING_INTERVAL_MS);
    };

    socket.onmessage = (event: MessageEvent) => {
      let message: ServerMessage;
      try {
        message = JSON.parse(event.data as string) as ServerMessage;
      } catch {
        return;
      }
      if (message.type === "state") {
        setState(message.state);
      }
    };

    socket.onclose = () => {
      if (pingTimerRef.current) {
        clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
      if (!closedByUserRef.current) {
        setStatus("reconnecting");
        scheduleReconnect();
      }
    };

    socket.onerror = () => {
      // Force a close so the reconnection path runs consistently.
      socket.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  const scheduleReconnect = useCallback(() => {
    if (closedByUserRef.current) return;
    const base = backoffRef.current;
    const jitter = Math.random() * base * 0.3;
    const delay = Math.min(base + jitter, MAX_BACKOFF_MS);
    backoffRef.current = Math.min(base * 2, MAX_BACKOFF_MS);

    reconnectTimerRef.current = setTimeout(() => {
      connect();
    }, delay);
  }, [connect]);

  useEffect(() => {
    closedByUserRef.current = false;
    connect();

    return () => {
      closedByUserRef.current = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (pingTimerRef.current) clearInterval(pingTimerRef.current);
      if (socketRef.current) {
        socketRef.current.onclose = null;
        socketRef.current.close();
      }
    };
  }, [connect]);

  const send = useCallback((message: ClientMessage) => {
    const socket = socketRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  }, []);

  return { state, status, send };
}
