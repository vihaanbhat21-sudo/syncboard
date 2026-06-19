"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useBoardSocket } from "@/hooks/useBoardSocket";
import {
  COLUMN_ORDER,
  COLUMN_TITLES,
  type Card,
  type ColumnId,
} from "@/lib/types";
import { Column } from "./Column";
import { ConnectionStatus } from "./ConnectionStatus";

function isColumnId(value: string | undefined): value is ColumnId {
  return !!value && (COLUMN_ORDER as string[]).includes(value);
}

export function Board() {
  const { state, status, send } = useBoardSocket();
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 6 },
    }),
  );

  // Group cards by column, sorted by their order field.
  const columns = useMemo(() => {
    const grouped: Record<ColumnId, Card[]> = {
      todo: [],
      "in-progress": [],
      done: [],
    };
    for (const card of Object.values(state.cards)) {
      grouped[card.column]?.push(card);
    }
    for (const col of COLUMN_ORDER) {
      grouped[col].sort((a, b) => a.order - b.order);
    }
    return grouped;
  }, [state.cards]);

  const activeCard = activeId ? state.cards[activeId] : null;

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const activeCard = state.cards[String(active.id)];
    if (!activeCard) return;

    const overId = String(over.id);

    // Dropping onto a column container directly -> append to that column.
    if (isColumnId(overId)) {
      const targetCount = columns[overId].length;
      const sameColumnAtEnd =
        activeCard.column === overId &&
        columns[overId][targetCount - 1]?.id === activeCard.id;
      if (sameColumnAtEnd) return;
      send({
        type: "move",
        id: activeCard.id,
        column: overId,
        index: targetCount,
      });
      return;
    }

    // Dropping onto another card -> take that card's column + index.
    const overCard = state.cards[overId];
    if (!overCard) return;
    if (overCard.id === activeCard.id) return;

    const targetColumn = overCard.column;
    const targetList = columns[targetColumn];
    let index = targetList.findIndex((c) => c.id === overCard.id);
    if (index < 0) index = targetList.length;

    // Within the same column, account for the card being removed first.
    if (activeCard.column === targetColumn) {
      const from = targetList.findIndex((c) => c.id === activeCard.id);
      if (from === index) return;
      if (from < index) {
        // No adjustment needed: server removes then splices at index, which
        // already lands after the over-card visually.
      }
    }

    send({
      type: "move",
      id: activeCard.id,
      column: targetColumn,
      index,
    });
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-8 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Sync<span className="text-blue-400">Board</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Real-time collaborative Kanban. Open another tab to watch changes
            sync live.
          </p>
        </div>
        <ConnectionStatus status={status} />
      </header>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-3">
          {COLUMN_ORDER.map((col) => (
            <Column
              key={col}
              id={col}
              title={COLUMN_TITLES[col]}
              cards={columns[col]}
              onAdd={(column, title) => send({ type: "add", column, title })}
              onEdit={(id, title) => send({ type: "edit", id, title })}
              onDelete={(id) => send({ type: "delete", id })}
            />
          ))}
        </div>

        <DragOverlay dropAnimation={{ duration: 180, easing: "ease" }}>
          {activeCard ? (
            <div className="rounded-lg border border-blue-400/50 bg-slate-800 p-3 text-sm text-slate-100 shadow-xl">
              {activeCard.title}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <footer className="mt-10 text-center text-xs text-slate-600">
        State lives in memory on the WebSocket server and is broadcast to every
        connected client.
      </footer>
    </div>
  );
}
