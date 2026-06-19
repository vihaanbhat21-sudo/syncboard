/**
 * SyncBoard real-time WebSocket server.
 *
 * Responsibilities:
 *  - Hold the authoritative board state in memory.
 *  - Accept add/edit/delete/move messages from clients, validate them, and
 *    apply them through the pure `boardReducer`.
 *  - Broadcast the full board state to every connected client after each
 *    successful mutation (and once on connect).
 *  - Keep connections healthy with a ping/pong heartbeat.
 *
 * Run with: `tsx server/ws-server.ts` (see package.json scripts).
 */

import { WebSocketServer, WebSocket, RawData } from "ws";
import {
  boardReducer,
  createSeedState,
  isClientMessage,
} from "../src/lib/reducer";
import { BoardState, ServerMessage } from "../src/lib/types";

const PORT = Number(process.env.WS_PORT ?? 3001);
const HEARTBEAT_INTERVAL_MS = 30_000;
const MAX_MESSAGE_BYTES = 16 * 1024; // Reject absurdly large frames.

/** The single in-memory source of truth. */
let board: BoardState = createSeedState();

const wss = new WebSocketServer({ port: PORT, maxPayload: MAX_MESSAGE_BYTES });

/** Tracks liveness per socket for the heartbeat sweep. */
const alive = new WeakMap<WebSocket, boolean>();

function send(socket: WebSocket, message: ServerMessage): void {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

function broadcastState(): void {
  const payload = JSON.stringify({ type: "state", state: board } satisfies ServerMessage);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

wss.on("connection", (socket: WebSocket) => {
  alive.set(socket, true);

  // Send the current full state immediately so the client can render.
  send(socket, { type: "state", state: board });

  socket.on("pong", () => alive.set(socket, true));

  socket.on("message", (data: RawData) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(data.toString());
    } catch {
      return; // Ignore non-JSON frames.
    }

    // Allow a lightweight application-level ping for clients that prefer it.
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      (parsed as { type?: unknown }).type === "ping"
    ) {
      send(socket, { type: "pong" });
      return;
    }

    if (!isClientMessage(parsed)) {
      return; // Drop malformed/untrusted messages.
    }

    const next = boardReducer(board, parsed);
    if (next !== board) {
      board = next;
      broadcastState();
    }
  });

  socket.on("error", () => {
    // Swallow socket errors; the close handler performs cleanup.
  });
});

// Heartbeat sweep: terminate sockets that did not respond to the last ping.
const heartbeat = setInterval(() => {
  for (const client of wss.clients) {
    if (alive.get(client) === false) {
      client.terminate();
      continue;
    }
    alive.set(client, false);
    client.ping();
  }
}, HEARTBEAT_INTERVAL_MS);

wss.on("close", () => clearInterval(heartbeat));

wss.on("listening", () => {
  // eslint-disable-next-line no-console
  console.log(`[syncboard] WebSocket server listening on ws://localhost:${PORT}`);
});

function shutdown(): void {
  clearInterval(heartbeat);
  for (const client of wss.clients) client.close();
  wss.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
