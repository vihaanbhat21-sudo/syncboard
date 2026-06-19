/**
 * Shared domain types and the wire protocol used by both the Next.js client
 * and the WebSocket server. Keeping these in one place guarantees the client
 * and server never drift out of sync.
 */

export type ColumnId = "todo" | "in-progress" | "done";

export const COLUMN_ORDER: ColumnId[] = ["todo", "in-progress", "done"];

export const COLUMN_TITLES: Record<ColumnId, string> = {
  todo: "To Do",
  "in-progress": "In Progress",
  done: "Done",
};

export interface Card {
  id: string;
  title: string;
  column: ColumnId;
  /** Monotonic-ish ordering hint within a column (lower = higher in list). */
  order: number;
  createdAt: number;
  updatedAt: number;
}

/** The full board state. The server is the single source of truth. */
export interface BoardState {
  cards: Record<string, Card>;
}

/* ------------------------------------------------------------------ */
/* Client -> Server messages                                          */
/* ------------------------------------------------------------------ */

export interface AddCardMessage {
  type: "add";
  column: ColumnId;
  title: string;
}

export interface EditCardMessage {
  type: "edit";
  id: string;
  title: string;
}

export interface DeleteCardMessage {
  type: "delete";
  id: string;
}

export interface MoveCardMessage {
  type: "move";
  id: string;
  column: ColumnId;
  /** Index the card should occupy within the target column. */
  index: number;
}

export type ClientMessage =
  | AddCardMessage
  | EditCardMessage
  | DeleteCardMessage
  | MoveCardMessage;

/* ------------------------------------------------------------------ */
/* Server -> Client messages                                          */
/* ------------------------------------------------------------------ */

export interface StateMessage {
  type: "state";
  state: BoardState;
}

export interface PongMessage {
  type: "pong";
}

export type ServerMessage = StateMessage | PongMessage;
