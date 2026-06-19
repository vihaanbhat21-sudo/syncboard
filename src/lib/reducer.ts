/**
 * Pure board reducer. Given the current board state and a client message,
 * it returns the next state without mutating the input. The WebSocket server
 * uses this as its single source of truth; keeping it pure makes the logic
 * trivial to test and reason about.
 */

import {
  BoardState,
  Card,
  ClientMessage,
  ColumnId,
  COLUMN_ORDER,
} from "./types";

const MAX_TITLE_LENGTH = 280;

/** Maximum number of cards we keep in memory to avoid unbounded growth. */
const MAX_CARDS = 500;

function isValidColumn(value: unknown): value is ColumnId {
  return typeof value === "string" && COLUMN_ORDER.includes(value as ColumnId);
}

function sanitizeTitle(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().slice(0, MAX_TITLE_LENGTH);
}

function cardsInColumn(state: BoardState, column: ColumnId): Card[] {
  return Object.values(state.cards)
    .filter((c) => c.column === column)
    .sort((a, b) => a.order - b.order);
}

/**
 * Re-numbers a column's cards so their `order` values are sequential.
 * Returns a fresh map of just the updated cards.
 */
function renumber(cards: Card[], now: number): Record<string, Card> {
  const updated: Record<string, Card> = {};
  cards.forEach((card, index) => {
    if (card.order !== index) {
      updated[card.id] = { ...card, order: index, updatedAt: now };
    } else {
      updated[card.id] = card;
    }
  });
  return updated;
}

function makeId(): string {
  // crypto.randomUUID is available in Node 18+ and modern browsers.
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `card_${Math.random().toString(36).slice(2)}_${Date.now()}`;
}

export function boardReducer(
  state: BoardState,
  message: ClientMessage,
): BoardState {
  const now = Date.now();

  switch (message.type) {
    case "add": {
      const title = sanitizeTitle(message.title);
      if (!title) return state;
      if (!isValidColumn(message.column)) return state;
      if (Object.keys(state.cards).length >= MAX_CARDS) return state;

      const id = makeId();
      const order = cardsInColumn(state, message.column).length;
      const card: Card = {
        id,
        title,
        column: message.column,
        order,
        createdAt: now,
        updatedAt: now,
      };
      return { cards: { ...state.cards, [id]: card } };
    }

    case "edit": {
      const existing = state.cards[message.id];
      if (!existing) return state;
      const title = sanitizeTitle(message.title);
      if (!title) return state;
      return {
        cards: {
          ...state.cards,
          [message.id]: { ...existing, title, updatedAt: now },
        },
      };
    }

    case "delete": {
      const existing = state.cards[message.id];
      if (!existing) return state;

      const cards = { ...state.cards };
      delete cards[message.id];

      // Compact the column the card was removed from.
      const remaining = cardsInColumn({ cards }, existing.column);
      return { cards: { ...cards, ...renumber(remaining, now) } };
    }

    case "move": {
      const existing = state.cards[message.id];
      if (!existing) return state;
      if (!isValidColumn(message.column)) return state;

      const targetColumn = message.column;
      const fromColumn = existing.column;

      // Build the target column list without the moving card, then splice
      // the card into the requested index.
      const target = cardsInColumn(state, targetColumn).filter(
        (c) => c.id !== message.id,
      );
      const clampedIndex = Math.max(
        0,
        Math.min(Math.trunc(message.index ?? target.length), target.length),
      );
      const moved: Card = {
        ...existing,
        column: targetColumn,
        updatedAt: now,
      };
      target.splice(clampedIndex, 0, moved);

      let nextCards = { ...state.cards, ...renumber(target, now) };

      // If the card changed columns, compact the source column too.
      if (fromColumn !== targetColumn) {
        const source = cardsInColumn({ cards: nextCards }, fromColumn).filter(
          (c) => c.id !== message.id,
        );
        nextCards = { ...nextCards, ...renumber(source, now) };
      }

      return { cards: nextCards };
    }

    default:
      return state;
  }
}

/** Initial seed data so the board is never empty on first run. */
export function createSeedState(): BoardState {
  const now = Date.now();
  const seed: Array<[string, ColumnId]> = [
    ["Set up project repository", "done"],
    ["Design the database schema", "done"],
    ["Build the WebSocket server", "in-progress"],
    ["Implement drag-and-drop board", "in-progress"],
    ["Write the README", "todo"],
    ["Add reconnection with backoff", "todo"],
    ["Polish the UI", "todo"],
  ];

  const cards: Record<string, Card> = {};
  const perColumn: Record<string, number> = {};

  for (const [title, column] of seed) {
    const id = makeId();
    const order = perColumn[column] ?? 0;
    perColumn[column] = order + 1;
    cards[id] = {
      id,
      title,
      column,
      order,
      createdAt: now,
      updatedAt: now,
    };
  }

  return { cards };
}

/** Type guard used by the server to validate untrusted inbound messages. */
export function isClientMessage(value: unknown): value is ClientMessage {
  if (typeof value !== "object" || value === null) return false;
  const msg = value as Record<string, unknown>;
  switch (msg.type) {
    case "add":
      return typeof msg.title === "string" && typeof msg.column === "string";
    case "edit":
      return typeof msg.id === "string" && typeof msg.title === "string";
    case "delete":
      return typeof msg.id === "string";
    case "move":
      return (
        typeof msg.id === "string" &&
        typeof msg.column === "string" &&
        typeof msg.index === "number"
      );
    default:
      return false;
  }
}
