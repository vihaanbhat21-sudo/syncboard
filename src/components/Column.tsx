"use client";

import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { Card, ColumnId } from "@/lib/types";
import { KanbanCard } from "./KanbanCard";

interface ColumnProps {
  id: ColumnId;
  title: string;
  cards: Card[];
  onAdd: (column: ColumnId, title: string) => void;
  onEdit: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

const ACCENT: Record<ColumnId, string> = {
  todo: "bg-slate-400",
  "in-progress": "bg-blue-400",
  done: "bg-emerald-400",
};

export function Column({
  id,
  title,
  cards,
  onAdd,
  onEdit,
  onDelete,
}: ColumnProps) {
  const [draft, setDraft] = useState("");
  const { setNodeRef, isOver } = useDroppable({ id });

  function submit() {
    const next = draft.trim();
    if (!next) return;
    onAdd(id, next);
    setDraft("");
  }

  return (
    <section
      className="flex w-full min-w-0 flex-col rounded-xl border border-white/10 bg-slate-900/60 p-3 backdrop-blur-sm"
      aria-label={title}
    >
      <header className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${ACCENT[id]}`} />
          <h2 className="text-sm font-semibold tracking-wide text-slate-200">
            {title}
          </h2>
        </div>
        <span className="rounded-full bg-white/5 px-2 py-0.5 text-xs font-medium text-slate-400">
          {cards.length}
        </span>
      </header>

      <div
        ref={setNodeRef}
        className={`scroll-slim flex min-h-[80px] flex-1 flex-col gap-2 overflow-y-auto rounded-lg p-1 transition-colors ${
          isOver ? "bg-blue-400/5 ring-1 ring-blue-400/30" : ""
        }`}
      >
        <SortableContext
          items={cards.map((c) => c.id)}
          strategy={verticalListSortingStrategy}
        >
          {cards.map((card) => (
            <KanbanCard
              key={card.id}
              card={card}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </SortableContext>

        {cards.length === 0 && (
          <p className="select-none px-2 py-6 text-center text-xs text-slate-600">
            No cards yet
          </p>
        )}
      </div>

      <div className="mt-3 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Add a card…"
          maxLength={280}
          className="min-w-0 flex-1 rounded-md border border-white/10 bg-slate-800/80 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-blue-400/50 focus:ring-2 focus:ring-blue-400/20"
        />
        <button
          onClick={submit}
          aria-label={`Add card to ${title}`}
          className="shrink-0 rounded-md bg-blue-500/90 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500 active:bg-blue-600"
        >
          Add
        </button>
      </div>
    </section>
  );
}
