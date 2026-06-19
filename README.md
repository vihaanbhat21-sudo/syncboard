# SyncBoard

> A real-time collaborative Kanban board. Open it in two tabs, drag a card, and watch it move in the other tab instantly — every change is broadcast live over WebSockets.

![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![WebSocket](https://img.shields.io/badge/WebSocket-ws-010101?logo=socketdotio&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white)

---

## Demo

![SyncBoard demo](./docs/demo.gif)

> _Screenshot / GIF placeholder — drop a recording of two synced tabs here._

---

## Features

- **Three-column Kanban** — To Do / In Progress / Done.
- **Live multi-client sync** — add, edit, delete, and move cards; every connected tab updates in real time.
- **Smooth drag-and-drop** — reorder within a column or move between columns, powered by [`@dnd-kit`](https://dndkit.com/).
- **Inline editing** — click the pencil to rename a card; `Enter` to save, `Esc` to cancel.
- **Connection-status indicator** — clear *Connected* / *Reconnecting* feedback.
- **Resilient connection** — automatic reconnection with exponential backoff and jitter, plus a ping/pong heartbeat on both ends.
- **Runs out of the box** — in-memory server state seeded with starter cards. No database, no setup.
- **Polished, responsive UI** — built with Tailwind CSS; collapses to a single column on small screens.

---

## Architecture

```
┌──────────────────────────┐         WebSocket          ┌───────────────────────────┐
│   Next.js client (3000)  │  ◄────── ws://:3001 ──────► │   ws server (Node, 3001)  │
│                          │                            │                           │
│  useBoardSocket hook     │ ── add / edit / delete ──► │  boardReducer (pure)      │
│  DnD board + components  │      / move messages       │  in-memory BoardState     │
│  renders BoardState      │ ◄──── full-state ───────── │  broadcast to all clients │
│                          │       snapshots            │  heartbeat sweep          │
└──────────────────────────┘                            └───────────────────────────┘
```

- **Server is the single source of truth.** Clients never mutate state locally; they send intent messages and render whatever snapshot the server broadcasts back.
- **In-memory state.** The board lives in a single `BoardState` object on the server (`server/ws-server.ts`). There is no external database, so the app runs immediately — state resets when the server restarts.
- **Pure reducer.** All mutations flow through `boardReducer` in `src/lib/reducer.ts`, a pure function shared by the server. It validates and sanitizes input, clamps indices, and keeps each column's `order` values compact.
- **Broadcast model.** After any state-changing message, the server serializes the full `BoardState` once and pushes it to every open client. Full-snapshot broadcasting keeps clients trivially consistent — no diff/merge logic, no conflict resolution.
- **Reconnection.** The `useBoardSocket` hook reconnects with exponential backoff (500 ms → 10 s, with jitter) whenever the socket drops, and surfaces a `connecting` / `connected` / `reconnecting` status to the UI. On every (re)connect the server sends the current full state, so the client re-syncs automatically.

---

## Tech Stack

| Layer        | Technology                                            |
| ------------ | ----------------------------------------------------- |
| Framework    | Next.js 15 (App Router) + React 19                    |
| Language     | TypeScript                                            |
| Styling      | Tailwind CSS v4                                        |
| Drag & drop  | `@dnd-kit/core`, `@dnd-kit/sortable`                  |
| Real-time    | Custom Node WebSocket server using `ws`               |
| Tooling      | `tsx` (run the server), `concurrently` (run both)     |

---

## Getting Started

### Prerequisites

- Node.js 18.17+ (Node 20+ recommended)

### Install & run

```bash
npm install

# copy env defaults (optional — sensible defaults are baked in)
cp .env.example .env.local

# starts BOTH the Next.js app and the WebSocket server together
npm run dev
```

> A single `npm run dev` launches **both** servers via `concurrently`:
> the Next.js app on **http://localhost:3000** and the WebSocket server on **ws://localhost:3001**.

Open http://localhost:3000 in two browser tabs and start moving cards — changes appear in both instantly.

### Run the servers individually

```bash
npm run dev:web   # Next.js only (port 3000)
npm run dev:ws    # WebSocket server only (port 3001)
```

### Production

```bash
npm run build     # builds the Next.js app
npm run start     # runs `next start` + the ws server together
```

### Environment variables

| Variable             | Default                 | Description                                  |
| -------------------- | ----------------------- | -------------------------------------------- |
| `NEXT_PUBLIC_WS_URL` | `ws://localhost:3001`   | URL the browser uses to reach the ws server. |
| `WS_PORT`            | `3001`                  | Port the WebSocket server listens on.        |

---

## How real-time sync works

1. **Connect.** The browser mounts the board, and `useBoardSocket` opens a WebSocket to `NEXT_PUBLIC_WS_URL`. The server immediately replies with a `{ type: "state", state }` snapshot, so the board renders the live state right away.
2. **Act.** When you add/edit/delete/drag a card, the client sends a small intent message — e.g. `{ type: "move", id, column, index }`. The client does **not** optimistically mutate its own copy.
3. **Reduce.** The server validates the message (`isClientMessage`), then runs it through the pure `boardReducer`, producing a new immutable `BoardState`.
4. **Broadcast.** If the state changed, the server serializes it once and sends the full snapshot to **every** connected client.
5. **Render.** Each client receives the snapshot and re-renders. Because everyone renders the same authoritative state, all tabs stay perfectly consistent with no client-side merge logic.
6. **Stay alive.** A 30 s server-side ping/pong sweep terminates dead sockets, and the client sends a lightweight app-level ping. If the socket drops, the client flips to *Reconnecting* and retries with exponential backoff until it re-syncs.

---

## Project structure

```
syncboard/
├── server/
│   └── ws-server.ts          # In-memory state, message handling, broadcast, heartbeat
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── Board.tsx         # DnD context + wiring to the socket
│   │   ├── Column.tsx        # Droppable column + add-card input
│   │   ├── KanbanCard.tsx    # Draggable card with inline edit/delete
│   │   └── ConnectionStatus.tsx
│   ├── hooks/
│   │   └── useBoardSocket.ts # Connection, reconnection, send/receive
│   └── lib/
│       ├── types.ts          # Shared domain types + wire protocol
│       └── reducer.ts        # Pure board reducer (shared with the server)
├── .env.example
└── package.json
```

---

## License

MIT — free to use for your own portfolio and learning.
